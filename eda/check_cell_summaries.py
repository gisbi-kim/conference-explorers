"""Verify the bilingual title summaries against the local EDA snapshot."""

import json
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load(name):
    return json.loads((HERE / f"{name}.json").read_text(encoding="utf-8"))


def check():
    summary, titles, tags, notes = map(load, ("summary", "titles", "topics", "cell-summaries"))
    if not (summary["asOf"] == tags["asOf"] == notes["asOf"] and tags["model"] == notes["model"]):
        raise ValueError("Mismatched summary, topic or model version")
    labels = {t["id"]: t["label"] for t in tags["topics"]}
    if list(labels.values()) + ["untagged"] != notes["topics"]:
        raise ValueError("Topic order or labels have changed")
    venues = {v["id"]: v["count"] for v in summary["venues"]}
    if not (venues.keys() == titles.keys() == notes["venues"].keys() == tags["venues"].keys()):
        raise ValueError("Venue sets differ")
    populated = untagged = 0
    for vid, total in venues.items():
        rows, entries = tags["venues"][vid], notes["venues"][vid]
        if len(rows) != total or len(titles[vid]) != total:
            raise ValueError(f"{vid} has a different number of titles and tag lists")
        counts = Counter(label for row in rows for label in ([labels[t] for t in row] or ["untagged"]))
        if counts != {label: entry["n"] for label, entry in entries.items()} or counts.keys() != entries.keys():
            raise ValueError(f"Check counts and missing or extra summaries for {vid}")
        for label, entry in entries.items():
            for lang in ("ko", "en"):
                text = entry.get(lang, "")
                if not text.strip() or text != text.strip() or "\n" in text:
                    raise ValueError(f"Check {lang} summary for {vid} / {label}")
        untagged += int("untagged" in counts)
        populated += len(counts) - int("untagged" in counts)
    print(f"{populated} populated topic cells, {len(venues) * len(labels) - populated} empty, "
          f"{untagged} untagged lists, {sum(venues.values()):,} titles")


if __name__ == "__main__":
    check()
