"""Build compact prefix-compressed direct paper URL index (eda/links.json).

Reads eda/summary.json and eda/titles.json, fetches each venue's source JSON,
extracts the best direct paper URL (arXiv -> OpenReview -> DOI -> venue page),
filters generic homepage URLs shared by >25 distinct titles, and writes
eda/links.json indexed identically to eda/titles.json.
"""

from __future__ import annotations

import gzip
import json
import re
import unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HUB = "https://gisbi-kim.github.io/conference-explorers/"

# Strict priority order for choosing the best direct paper URL
URL_PRIORITY = [
    "arxiv",
    "arxiv_url",
    "openreview",
    "openreview_url",
    "doi",
    "official",
    "virtual_url",
    "paper_url",
    "href",
    "url",
    "pdf",
    "pdf_url",
    "source",
]

MAX_SHARED_TITLES_PER_URL = 25
MIN_PREFIX_COUNT = 10


def clean(value: str) -> str:
    return " ".join(unicodedata.normalize("NFC", value).split())


def normalize_url(key: str, raw: object, base_url: str) -> str:
    if not isinstance(raw, str):
        return ""
    val = raw.strip()
    if not val:
        return ""
    if key == "doi":
        if val.startswith(("http://", "https://")):
            return val
        val = re.sub(r"^doi:\s*", "", val, flags=re.I)
        if val.startswith("10."):
            return "https://doi.org/" + val
        return ""
    if val.startswith(("http://", "https://")):
        return val
    if val.startswith("/") and base_url.startswith(("http://", "https://")):
        return urljoin(base_url, val)
    return ""


def pick_url(row: dict, base_url: str) -> str:
    for key in URL_PRIORITY:
        if key not in row:
            continue
        url = normalize_url(key, row[key], base_url)
        if url:
            return url
    return ""


def load_source(url: str):
    if url.startswith(HUB):
        raw = (ROOT / url[len(HUB) :]).read_bytes()
    else:
        r = requests.get(url, timeout=60)
        r.raise_for_status()
        raw = r.content
    if "#" in url:
        soup = BeautifulSoup(raw.decode("utf-8"), "html.parser")
        return json.loads(soup.find(id=url.split("#")[1]).string)
    return json.loads(gzip.decompress(raw) if raw.startswith(b"\x1f\x8b") else raw)


def extract_venue_links(args: tuple[dict, list[str]]) -> tuple[str, list[str], str]:
    v, expected_titles = args
    vid = v["id"]
    source = v["source"]
    explorer = v["explorer"]
    try:
        data = load_source(source)
    except Exception as exc:
        return vid, [""] * len(expected_titles), f"ERR: {exc}"

    title_to_url: dict[str, str] = {}
    if vid == "ICROS":
        # ICROS is grouped by author; keep empty if no paper URLs exist
        for person in data:
            for item in person.get("papers", []):
                key = clean(item.get("title", "")).casefold()
                if key and key not in title_to_url:
                    title_to_url[key] = pick_url(item, explorer)
    else:
        rows = data if isinstance(data, list) else data.get("papers", data.get("talks", []))
        for row in rows:
            if not isinstance(row, dict):
                continue
            if vid == "NeurIPS" and row.get("coverage") != "Current official listing":
                continue
            raw_title = row.get("title", "")
            if not raw_title:
                continue
            key = clean(raw_title).casefold()
            if key not in title_to_url or not title_to_url[key]:
                title_to_url[key] = pick_url(row, explorer)

    # Filter generic URLs shared by > MAX_SHARED_TITLES_PER_URL distinct titles
    url_counts = Counter(u for u in title_to_url.values() if u)
    generic_urls = {u for u, c in url_counts.items() if c > MAX_SHARED_TITLES_PER_URL}

    # Also filter bare root homepages with no path/query/hash (e.g. https://www.robio2026.org/)
    aligned: list[str] = []
    for title in expected_titles:
        key = clean(title).casefold()
        u = title_to_url.get(key, "")
        if u in generic_urls:
            u = ""
        # Strip bare site root with no specific paper info
        if u and re.match(r"^https?://[^/]+/?$", u):
            u = ""
        aligned.append(u)

    note = ""
    if generic_urls:
        note = f"filtered {len(generic_urls)} generic URL(s)"
    return vid, aligned, note


def split_prefix(url: str) -> tuple[str, str]:
    # Split at the last '/' or '=' so suffixes stay short
    idx = max(url.rfind("/"), url.rfind("="))
    if idx <= 8:
        return "", url
    return url[: idx + 1], url[idx + 1 :]


def main():
    summary = json.loads((HERE / "summary.json").read_text("utf-8"))
    titles_by_venue = json.loads((HERE / "titles.json").read_text("utf-8"))

    tasks = [(v, titles_by_venue[v["id"]]) for v in summary["venues"]]
    with ThreadPoolExecutor(6) as pool:
        results = list(pool.map(extract_venue_links, tasks))

    raw_venues: dict[str, list[str]] = {}
    prefix_counts: Counter[str] = Counter()
    total_titles = 0
    total_direct = 0

    for v, (vid, urls, note) in zip(summary["venues"], results):
        assert len(urls) == v["count"], f"{vid}: length mismatch {len(urls)} vs {v['count']}"
        raw_venues[vid] = urls
        direct = sum(bool(u) for u in urls)
        total_titles += len(urls)
        total_direct += direct
        for u in urls:
            if u:
                pref, _ = split_prefix(u)
                if pref:
                    prefix_counts[pref] += 1
        pct = direct / len(urls) * 100 if urls else 0
        print(f"{vid:16s}: {direct:5d}/{len(urls):5d} ({pct:5.1f}%) {note}")

    prefixes = [p for p, c in prefix_counts.most_common() if c >= MIN_PREFIX_COUNT]
    prefix_idx = {p: i for i, p in enumerate(prefixes)}

    encoded_venues: dict[str, list] = {}
    for vid, urls in raw_venues.items():
        enc = []
        for u in urls:
            if not u:
                enc.append("")
                continue
            pref, suf = split_prefix(u)
            if pref in prefix_idx:
                enc.append([prefix_idx[pref], suf])
            else:
                enc.append(u)
        encoded_venues[vid] = enc

    payload = {
        "asOf": summary["asOf"],
        "prefixes": prefixes,
        "venues": encoded_venues,
    }
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"
    out_path = HERE / "links.json"
    out_path.write_text(text, encoding="utf-8", newline="\n")
    size_kb = len(text.encode("utf-8")) / 1024
    print(f"\nTOTAL DIRECT PAPER LINKS: {total_direct:,}/{total_titles:,} ({total_direct / total_titles * 100:.1f}%)")
    print(f"Prefixes: {len(prefixes)} | Wrote {out_path} ({size_kb:.1f} KB)")

    # Spot-check FACM in ICLR
    for i, t in enumerate(titles_by_venue["ICLR"]):
        if "FACM:" in t:
            print(f"Spot-check ICLR FACM: {t} -> {raw_venues['ICLR'][i]}")
            break
    for vid in ["NeurIPS", "CoRL", "ECCV", "ICCV", "AAAI", "WACV", "ICRA"]:
        first = next((u for u in raw_venues[vid] if u), "(none -> Scholar fallback)")
        print(f"Spot-check {vid:8s}: {first}")


if __name__ == "__main__":
    main()
