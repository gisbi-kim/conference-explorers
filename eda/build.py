"""Refresh the title index from public Explorer metadata. Python 3.10+."""
import argparse
import gzip
import json
import re
import statistics
import unicodedata
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HUB = "https://gisbi-kim.github.io/conference-explorers/"
README = "https://github.com/gisbi-kim/conference-explorers#official-2026-acceptance-statistics"
# Rows before title deduplication. Require manual reconciliation on upstream changes.
COVERAGE = {
    "ICCV": ("vision", 2701, "2025년 본회의 채택 논문입니다. 구두 발표 64편을 포함한 모든 논문을 포스터 세션별로 한 번만 셌습니다."),
    "ION GNSS+": ("mobility", 262, "본 논문집 1–3,647쪽의 262편입니다. 현장 발표 예정 190편, 예비 발표 34편, 온디맨드 38편입니다."),
    "AAMAS": ("ml", 647, "정규 연구 논문 338편과 확장 초록 185편을 포함한 647건입니다. 제목이 같은 정규 논문과 박사과정 발표는 제목 통계에서 하나로 합치고 저자 수 통계에서는 제외했습니다."),
    "IEEE VR": ("graphics", 247, "통합 심사 채택 228편은 TVCG 특집호 160편과 학회 논문집 68편입니다. 별도 저널 발표 19편을 합쳐 247편을 수록했습니다."),
    "AAAI": ("ml", 4417, "본 트랙 4,149편, AI Alignment 106편, AI for Social Impact 162편입니다. 부대행사와 시니어 발표는 제외했습니다."),
    "AIM": ("control", 440, "83개 세션의 발표 442건 중 두 차례 발표한 2편을 한 번씩 셌습니다. 저널 발표 20편을 포함합니다."),
    "OCEANS Monterey": ("mobility", 391, "구두 발표 222편, 일반 포스터 147편, 학생 포스터 22편입니다. 이틀간 발표한 학생 포스터는 한 번만 셌습니다."),
    "OCEANS Sanya": ("mobility", 466, "구두 발표 411편과 포스터 55편입니다. 출판 저자 명단을 확인한 452편만 저자 수 통계에 포함합니다."),
    "RoboSoft": ("robotics", 350, "일반 논문 140편, 이관 논문 18편, 확장 초록 192편입니다. 구두 발표와 전시를 겸한 168건은 한 번만 셌습니다."),
    "IEEE CASE": ("control", 524, "일반 세션 318편, 특별 세션 190편, 우수논문 세션 16편입니다. 우수논문 세션 발표가 수상을 뜻하지는 않습니다."),
    "ROBIO": ("robotics", 456, "포스터 316편과 구두 발표 140편입니다. 수상 세션 발표 20편은 구두 발표에 포함됩니다."),
    "ISMAR": ("graphics", 216, "학회 논문집 78편과 TVCG 특집호 120편, 그 외 TVCG 발표 18편입니다. 워크숍·포스터는 제외했습니다."),
    "MFI": ("control", 53, "공식 프로그램의 논문 발표 53편입니다. 튜토리얼과 기조 강연은 제외했습니다."),
    "ISRR": ("robotics", 47, "본회의 논문 세션 9개의 발표 47편입니다."),
    "ISPRS": ("geospatial", 921, "토론토 총회 논문집 10권의 Annals 345편과 Archives 576편입니다. 서문 10건은 제외했습니다."),
    "SIGGRAPH Asia": ("graphics", 339, "기술논문 55개 세션에서 발표한 339편입니다. 이월·저널 발표가 포함돼, 이번에 채택한 학회 논문 228편과 저널 논문 94편의 합계와 범위가 다릅니다."),
    "3DV": ("vision", 177, "구두 발표 22편도 포스터로 발표했습니다. 포스터 세션 기준으로 각 논문을 한 번만 셉니다."),
    "ACCV": ("vision", 373, "본회의 구두·포스터 발표 409건을 논문 번호 기준으로 373편으로 묶었습니다. 구두 36편은 포스터도 발표했습니다."),
    "ICRA": ("robotics", 2964, "일반 투고 채택 외에 다른 발표와 Late-Breaking 항목도 포함합니다."),
    "IROS": ("robotics", 1933, "프로그램 전체를 수록해 일반 투고 채택 수와 범위가 다릅니다."),
    "RSS": ("robotics", 210, "공개 채택 논문 목록입니다."),
    "CoRL": ("robotics", 687, "발표 780건을 논문 ID 687개로 통합한 목록입니다."),
    "Humanoids": ("robotics", 150, "구두 24건, 인터랙티브 126건입니다. 잠정 프로그램 기준입니다."),
    "HRI": ("robotics", 419, "보고서·시연·영상·학생 작품을 포함합니다. 논문과 영상에 함께 나온 제목 3개를 통합했습니다."),
    "UR": ("robotics", 213, "정규·수상 세션과 진행 중 연구, 최신 결과 발표를 포함합니다."),
    "WAFR": ("robotics", 42, "공식 논문 세션 10개의 발표 목록입니다."),
    "iSpaRo": ("robotics", 224, "예비 공동 프로그램입니다. iSpaRo 98건과 i-SAIRAS 126건을 포함합니다. 발표자만 공개돼 저자 수는 제외합니다."),
    "SSRR": ("robotics", 46, "논문 세션 7개의 채택 발표 목록입니다."),
    "RiTA": ("robotics", 101, "논문 세션 7개를 집계했습니다. 기조·초청 강연 4건은 제외했습니다."),
    "ICCAS": ("control", 614, "잠정 프로그램의 구두 269건과 포스터 345건입니다."),
    "ICROS": ("control", 578, "저자별 목록을 논문 ID로 묶었습니다. 국문 제목도 포함합니다."),
    "IFAC": ("control", 3010, "같은 연구를 짧은 발표와 포스터로 나눠 수록한 422쌍을 통합했습니다. 초청 발표도 포함합니다."),
    "IV": ("mobility", 350, "프로그램 321건과 워크숍 29편입니다. 저널 발표 12건을 포함합니다. 일부 발표자 명단은 불완전해 저자 수 비교에서 제외합니다."),
    "ITSC": ("mobility", 875, "온라인 다시보기 131건을 포함합니다. 일부 명단은 발표자만 표시해 저자 수 비교에서 제외합니다."),
    "CVPR": ("vision", 4070, "Explorer에 수록된 논문 목록과 학회의 최종 채택 통계는 집계 시점과 범위가 다릅니다."),
    "ECCV": ("vision", 2864, "8월 21일 저장한 공개 목록에서 추출한 제목입니다."),
    "WACV": ("vision", 831, "구두 발표 85건도 포스터로 발표돼 DOI 단위로 한 번씩 집계했습니다."),
    "BMVC": ("vision", 405, "공개 목록 405편 중 404편에 일정이 있습니다. 주최 측 발표와 협회 통계가 달라 채택률은 제외했습니다."),
    "NeurIPS": ("ml", 6696, "10월 19일 당시 공식 목록을 사용합니다. 이전 목록에만 남은 자료 2,416개는 제외했습니다. 12월 본회의 채택 통계와 구분하세요."),
    "ICML": ("ml", 6634, "일반 논문 6,346건, 입장 논문 213건과 저널 발표 75건이 포함된 공개 목록입니다."),
    "ICLR": ("ml", 5356, "공개 목록에는 5,356편이 있습니다. 공식 채택 통계와 한 편 차이가 납니다."),
}
# Denominators are venue-specific. Never infer acceptances from scheduled appearances.
OFFICIAL = {
    "ICCV": [11239, 2701, "2025년 유효 투고", "https://media.eventhosts.cc/Conferences/ICCV2025/iccv25_main_program.pdf#page=3"],
    "IEEE VR": [775, 228, "통합 심사 · 일본VR학회 보고서", "https://vrsj.org/report/13562/"],
    "RoboSoft": [251, 140, "일반 투고 논문만 포함", "https://www.robosoft2026.org/wp-content/uploads/2026/04/RoboSoft_2026_Digest_V1.8_o.pdf#page=3"],
    "SIGGRAPH Asia": [1315, 322, "철회 2편 포함 전체 투고", "https://doi.org/10.1145/3842938"],
    "3DV": [404, 177, "유효 정규 논문 투고", "https://drive.google.com/file/d/1z37ck0ZAmVwLq_UjKsci9spdEv_yJ6gp/view"],
    "ACCV": [1308, 373, "11월 18일 기준", "https://accv2026.org/wp-content/uploads/2026/12/accv2026_program.pdf#page=6"],
    "WACV": [2550, 832, "두 차수 유효 투고", "https://media.eventhosts.cc/Conferences/WACV2026/wacv_2026_program_v18_Digital.pdf#page=4"],
    "ECCV": [10473, 2834, "출판사 논문집 기준", "https://link.springer.com/book/10.1007/978-3-032-37132-4"],
    "ICRA": [4947, 1882, "일반 투고", README],
    "IROS": [4348, 1585, "일반 투고", README],
    "CoRL": [2094, 687, "유효 상태 투고", "https://x.com/corl_conf/status/2095971635593404733"],
    "ICLR": [19525, 5355, "요건 충족 투고", "https://blog.iclr.cc/2026/03/31/a-retrospective-on-the-iclr-2026-review-process/"],
    "ICML": [24661, 6552, "학회 발표 기준", "https://www.linkedin.com/posts/icmlconf_icml2026-icml2026-activity-7480284281848741888-a9np"],
    "CVPR": [16092, 4089, "심사 대상 투고", "https://cvpr.thecvf.com/Conferences/2026/News/Best_Papers"],
    "NeurIPS": [30709, 7899, "메인 트랙 유효 투고", "https://blog.neurips.cc/2026/12/04/reflections-on-the-neurips-2026-main-track-review-process/"],
}
PATHS = {
    "IFAC": "output/ifac2026_program.json", "ICRA": "output/papers.json", "IROS": "output/papers.json",
    "RSS": "index.html#papers-data", "ICROS": "index.html#authorDbData",
    "ICML": "output/icml2026_papers.json", "ICLR": "output/iclr2026_papers.json",
    "ECCV": "data/eccv2026_papers.json", "CVPR": "data/cvpr2026_papers.json",
    "NeurIPS": "data.json.gz", "WACV": "papers.json"
}


def clean(value):
    return " ".join(unicodedata.normalize("NFC", value).split())


def affiliations(name, row, data):
    if name == "iSpaRo":
        return [row["institution"]]
    if name == "WACV":
        return [a[1] for a in row["authors"]]
    if name in {"ICRA", "IROS", "IFAC", "RiTA", "ICCAS"}:
        return [a.get("institution") or a.get("aff") or a.get("affiliation") for a in row["authors"]]
    if name in {"NeurIPS", "CoRL", "ICLR", "ICML", "CVPR"}:
        names = row["institutions"]
        return names.split(";") if isinstance(names, str) else names
    return row.get("affiliations", [])


def usable(value):
    return value and not re.search(
        r"(?i)@|https?://|www\.|^(?:unknown(?: affiliation)?|n/?a|none|other|unaffiliated|unavailable|not set|missing|not provided|미상|무소속|소속없음|[\d.\- /]+)$",
        value.strip())


def load(url):
    if url.startswith(HUB):
        data = (ROOT / url[len(HUB):]).read_bytes()
    else:
        response = requests.get(url, timeout=80)
        response.raise_for_status()
        data = response.content
    if "#" in url:
        soup = BeautifulSoup(data.decode("utf-8"), "html.parser")
        return json.loads(soup.find(id=url.split("#")[1]).string)
    return json.loads(gzip.decompress(data) if data.startswith(b"\x1f\x8b") else data)


def records(name, data):
    if name == "ICROS":
        works = {}
        bylines = defaultdict(set)
        schools = defaultdict(set)
        for person in data:
            for item in person["papers"]:
                key = item["id"]
                works[key] = item["title"]
                bylines[key].add(clean(person["author"]))
                schools[key].add(person["institution"])
        for key, title in works.items():
            yield title, len(bylines[key]), schools[key]
        return
    rows = data if isinstance(data, list) else data.get("papers", data.get("talks"))
    for row in rows:
        if name == "NeurIPS" and row["coverage"] != "Current official listing":
            continue
        authors = row.get("authorList", row.get("authors", []))
        if isinstance(authors, str):
            authors = [a for a in authors.split(";") if a.strip()]
        # The programme may supply only presenters or an incomplete byline.
        size = None if row.get("presenterOnly") or name in {"iSpaRo", "ITSC", "IV"} else len(authors) or None
        yield row["title"], size, affiliations(name, row, data)


def build(item):
    name, day, explorer = item
    group, expected, note = COVERAGE[name]
    source = urljoin(explorer, PATHS.get(name, "data.json"))
    raw = list(records(name, load(source)))
    if len(raw) != expected:
        raise ValueError(f"{name}: expected {expected}, got {len(raw)}. Review the new snapshot.")
    unique = {}
    for title, size, labels in raw:
        title = clean(title)
        if not title or re.search(r'[\w.-]+@[\w.-]+\.\w+|https?://|\ufffd|<script', title, re.I):
            raise ValueError(f"{name}: title requires review")
        key = title.casefold()
        if key in unique and unique[key][1] != size:
            # A full paper and a doctoral consortium contribution share a title.
            # Both are searchable. There is no single byline for the title.
            if (name == "AAMAS" and key == "an algebraic structuring of epistemic states for bdi agents in uncertain environments"
                    and {size, unique[key][1]} == {1, 3}):
                unique[key][1] = None
            else:
                raise ValueError(f"{name}: inconsistent repeated title")
        entry = unique.setdefault(key, [title, size, set()])
        entry[2].update(clean(a) for a in labels if usable(a))
    titles = [t for t, _, _ in unique.values()]
    sizes = [n for _, n, _ in unique.values() if n]
    with_aff = sum(bool(a) for _, _, a in unique.values())
    alias = re.compile(r"\bDGIST\b|대구경북과학기술원|Daegu Gyeongbuk Institute of Science (?:and|&) Technology", re.I)
    dgist = [i for i, (_, _, labels) in enumerate(unique.values()) if any(alias.search(a) for a in labels)]
    team = None
    if sizes:
        team = dict(n=len(sizes), median=statistics.median(sizes), mean=round(statistics.mean(sizes), 2),
                    bins=[sum(a <= n <= b for n in sizes) for a, b in [(1, 2), (3, 5), (6, 9), (10, 100000)]])
        assert sum(team["bins"]) == team["n"]
    return dict(id=name, day=day, group=group, source=source, explorer=explorer, note=note,
                rows=len(raw), count=len(titles), team=team, official=OFFICIAL.get(name), titles=titles,
                withAff=with_aff, dgist=dgist)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", required=True, help="Reviewed snapshot date (YYYY-MM-DD)")
    args = parser.parse_args()
    index = BeautifulSoup((ROOT / "index.html").read_text("utf-8"), "html.parser")
    items = [(c.select_one(".mark").get_text(strip=True), c["data-date"], urljoin(HUB, c.select_one("a.primary")["href"]))
             for c in index.select("article.card[data-date]:not([data-eda=pending])")]
    assert len(items) == len(COVERAGE) and set(COVERAGE) == {x[0] for x in items}
    with ThreadPoolExecutor(5) as pool:
        venues = list(pool.map(build, sorted(items)))
    print([(v["id"], v["rows"], v["count"]) for v in venues])
    assert sum(v["count"] for v in venues) == 51868
    titles = {v["id"]: v.pop("titles") for v in venues}
    for path, data in [("summary.json", {"asOf": args.date, "venues": venues}), ("titles.json", titles)]:
        (HERE / path).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                                 encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
