"""Build descriptive, same-year venue comparisons from the title index and fixed 2025 counts."""
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

import numpy as np
from scipy.stats import hypergeom, false_discovery_control

HERE = Path(__file__).resolve().parent


def read(name):
    return json.loads((HERE / name).read_text(encoding="utf-8-sig"))


def write(name, data):
    (HERE / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_terms():
    terms = []
    for line in (HERE / "trend_terms.txt").read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            ko, en, rx, *kr = line.split("\t")
            terms.append((ko, en, re.compile(r"\b(?:" + rx + r")\b"), re.compile(kr[0]) if kr else None))
    return terms


TERMS = load_terms()


def mentions(titles):
    # Match at most once per title. Neither expression may span two titles.
    base = [unicodedata.normalize("NFKC", s).lower() for s in titles]
    data = "\n".join(re.sub("[^a-z0-9]+", " ", s) for s in base)
    ends = np.array([m.start() for m in re.finditer("\n", data)])
    korean = [(i, re.sub(r"\s", "", s)) for i, s in enumerate(base) if re.search("[가-힣]", s)]
    result = [[] for _ in base]
    for j, (_, _, rx, kr) in enumerate(TERMS):
        ids = set(np.searchsorted(ends, [m.start() for m in rx.finditer(data)]).tolist())
        if kr:
            ids.update(i for i, s in korean if kr.search(s))
        for i in ids:
            result[i].append(j)
    return result


def reference(titles, source, note, **_):
    """Retain aggregate keyword counts only for each outside programme."""
    found = Counter(j for row in mentions(titles) for j in row)
    return dict(n=len(titles), source=source, note=note,
                counts={TERMS[j][0]: k for j, k in sorted(found.items())})


def adjusted(tests):
    """Upper tail of the fixed-margin count table, BH across the supplied test family."""
    if not tests:
        return []
    a = np.array([row[-4:] for row in tests], dtype=int)
    k, n, b, m = a.T
    p = np.ones(len(tests))
    # Lower support cannot be reported. Keep these comparisons in the BH denominator.
    use = (k >= 4) & (k * m > b * n)
    p[use] = hypergeom.sf(k[use] - 1, (n + m)[use], (k + b)[use], n[use])
    return false_discovery_control(p)


def pct(k, n):
    if k == 0:
        return "0%"
    if k / n < .0005:
        return "<0.1%"
    return f"{k/n:.1%}"


def measure(k, n):
    return f"{pct(k, n)} ({k:,}/{n:,})"


def build(occurrences=None):
    topics, overview, titles = read("topics.json"), read("summary.json"), read("titles.json")
    past = read("comparison-2025.json")
    readings = read("trend_readings_ko.json")
    names = [t["label"] for t in topics["topics"]] + ["untagged"]
    labels = dict(re.findall(r'"([^"]+)":\s*\{\s*label:\s*"([^"]+)"', (HERE / "i18n.js").read_text(encoding="utf-8")))
    features = [(ko, en) for ko, en, *_ in TERMS] + [(k, labels[k]) for k in names[:-1]]
    offset = len(TERMS)
    info = {v["id"]: v for v in overview["venues"]}
    venues = [v for v, row in info.items() if row["day"].startswith("2026")]
    assert len(venues) == 40 and set(info) - set(venues) == {"ICCV"}
    if occurrences is None:
        indexed = mentions([s for rows in titles.values() for s in rows])
        occurrences, start = {}, 0
        for vid, rows in titles.items():
            occurrences[vid] = indexed[start:start + len(rows)]
            start += len(rows)
    size = {v: len(rows) for v, rows in titles.items()}
    groups, counts, overall = {}, {}, {}
    for v, rows in topics["venues"].items():
        assert size[v] == len(rows) == len(occurrences[v]) == info[v]["count"]
        overall[v] = Counter(j for tags in occurrences[v] for j in tags)
        for t in range(len(names)):
            idx = [i for i, r in enumerate(rows) if (not r if t == len(names)-1 else t in r)]
            groups[v, t] = idx
            counts[v, t] = Counter(j for i in idx for j in occurrences[v][i] +
                                   [offset + u for u in rows[i] if u != t])
    total = sum(size[v] for v in venues)
    topic_total = [sum(len(groups[v, t]) for v in venues) for t in range(len(names))]
    # Same topic, other venues. Use the entire eligible vocabulary for the test family.
    cells = []
    for t in range(len(names)):
        pooled = sum((counts[v, t] for v in venues), Counter())
        for v in venues:
            n = len(groups[v, t])
            m = topic_total[t] - n
            if n < 8 or m < 25:
                continue
            for j, K in pooled.items():
                if K >= 4:
                    k = counts[v, t][j]
                    cells.append((v, t, j, k, n, K-k, m))
    winners = {}
    for (v, t, j, k, n, b, m), q in zip(cells, adjusted(cells)):
        diff = k/n - b/m
        if q <= .05 and k >= 4 and diff >= .03 and k/n >= 1.5 * b/m:
            score = diff * ((k + 1) / (k + 5)) * (1.15 if j < offset else 1)
            winners.setdefault((v, t), []).append((score, j, k, n, b, m))
    # Whole-programme mentions, analyzed separately from the semantic cells.
    # ICCV has no same-year semantic peer. Use a 2025 lexical comparison with CVPR and WACV.
    refs = {v: [v] for v in past}
    refs["ICCV"] = ["CVPR", "WACV"]
    editions = {}
    for iccv in (True, False):
        tests = []
        for v, peers in refs.items():
            if (v == "ICCV") != iccv:
                continue
            m = sum(past[u]["n"] for u in peers)
            for j, (word, _) in enumerate(features[:offset]):
                b = sum(past[u]["counts"].get(word, 0) for u in peers)
                tests.append((v, j, overall[v][j], size[v], b, m))
        for (v, j, k, n, b, m), q in zip(tests, adjusted(tests)):
            if q <= .05 and k >= 5 and k/n >= 1.5 * b/m and k/n - b/m >= .004:
                editions[v, j] = (k, n, b, m)
    # Favor narrower findings over simple repetitions of a topic name.
    broad = {0: "언어 모델", 1: "멀티모달", 2: "추론 과정", 3: "에이전트", 4: "강화학습",
             5: "확산 모델", 16: "로봇 조작", 21: "SLAM", 29: "자율주행", 32: "점군"}
    # Rank, with ties, is descriptive and does not use the filtered UI selection.
    output = {}
    for v in titles:
        output[v] = {}
        for t, name in enumerate(names):
            idx = groups[v, t]
            n = len(idx)
            if not n:
                continue
            row = output[v][name] = {"n": n}
            choices = sorted([c for c in winners.get((v, t), [])
                              if features[c[1]][0] != broad.get(t)], reverse=True)
            if v != "ICCV":
                x, y = topic_total[t] - n, total - size[v]
                row["peerN"] = x
                row["peerTotal"] = y
                kind = "미분류 제목" if name == "untagged" else "이 주제"
                what = "Untagged titles" if name == "untagged" else "This topic"
                a, b = pct(n, size[v]), pct(x, y)
                rel = (n/size[v])/(x/y) if x else 0
                en = f"{what} accounted for {a} here versus {b} elsewhere in 2026."
                if choices:
                    _, j, k, N, h, m = choices[0]
                    ko_word, en_word = features[j]
                    sub = j < offset
                    scope = "untagged titles" if name == "untagged" else "titles in this topic"
                    term, reading = readings[v][name]
                    if term != ko_word:
                        raise ValueError(f"Review the interpretation for {v} / {name} / {ko_word}")
                    measure_name = "언급" if sub else "동시 분류"
                    ko = (f"{reading} ‘{ko_word}’ {measure_name} 비율은 "
                          f"{v} {measure(k, n)}, 다른 학회 {measure(h, m)}입니다.")
                    en = f"Among {scope}, {measure(k,n)} {'mentioned' if sub else 'also carried the tag'} “{en_word}” versus {pct(h,m)} at other venues."
                    matches = [i for i in idx if (j in occurrences[v][i] if sub else j-offset in topics['venues'][v][i])]
                    assert len(matches) == k
                    row.update(status="focus", key=ko_word, keyEn=en_word, source="term" if sub else "tag",
                               peerHits=h, hits=matches)
                elif n < 8:
                    ko = f"{n}건으로 세부 동향을 판단하기 어렵습니다. {kind} 비중은 {v} {a}, 다른 39곳 {b}입니다."
                    en = f"Only {n} {'title' if n == 1 else 'titles'}. Too few for a subtheme comparison. {en}"
                    row["status"] = "small"
                else:
                    if rel >= 1.5:
                        ko = f"{kind} 비중이 다른 39곳의 {rel:.1f}배였습니다({a} 대 {b})."
                    elif rel <= 2/3:
                        ko = f"{kind} 비중이 {a}로 다른 39곳의 {b}보다 낮았습니다."
                    else:
                        ko = f"{kind} 비중은 {v} {a}, 다른 39곳 {b}였습니다."
                    if rel >= 1.5 and name != "untagged":
                        rank = 1 + sum(len(groups[u, t]) * size[v] > n * size[u] for u in venues)
                        ko += f" 40곳 중 비중 {rank}위이고, 특정 세부 주제에 집중된 양상은 뚜렷하지 않습니다."
                        en += f" Ranked {rank} of 40 by share."
                    else:
                        ko += " 특정 세부 주제에 쏠렸다고 볼 근거는 약합니다."
                    en += " No subtheme met the concentration criteria."
                    row["status"] = "share"
            else:
                ko = "2025년에는 동일한 주제 분류로 비교할 학회가 없습니다. CVPR·WACV와의 제목 표현 비교에서도 뚜렷한 차이를 확인하기 어렵습니다."
                en = "No other 2025 venue has comparable tags. No distinctive signal met the separate title comparison criteria."
                row["status"] = "unmatched"
            prior = []
            for j, k in counts[v,t].items():
                if name == "untagged" or (v, j) not in editions or k < 4 or k/n < .08:
                    continue
                now, N, prev, P = editions[v,j]
                if k/n < 1.5 * now/N:
                    continue
                prior.append((k/n * (now/N - prev/P)**.25, j))
            if prior:
                j = max(prior)[1]
                k, N, h, m = editions[v,j]
                a, b = features[j]
                if v == "ICCV":
                    ko = f"2025년 전체 제목에서 ‘{a}’ 언급은 ICCV {measure(k,N)}, CVPR·WACV 합산 {measure(h,m)}였습니다."
                    en = f"Across all 2025 titles, “{b}” appeared in {measure(k,N)} at ICCV versus {measure(h,m)} at CVPR and WACV combined."
                    row.update(status="lexical", key=a, keyEn=b, source="term",
                               hits=[i for i in idx if j in occurrences[v][i]])
                else:
                    row["priorKo"] = f"{v} 전체 제목에서 ‘{a}’ 언급은 2025년 {measure(h,m)}에서 2026년 {measure(k,N)}로 늘었습니다."
                    row["priorEn"] = f"Across {v} titles, “{b}” rose from {measure(h,m)} in 2025 to {measure(k,N)} in 2026."
            row.update(ko=ko, en=en)
    return dict(asOf=topics["asOf"], model=topics["model"],
                references={v: row["source"] for v, row in past.items()}, venues=output)


if __name__ == "__main__":
    write("cell-trends.json", build())
