# 2025–2026 conference statistics

[Open statistics](https://gisbi-kim.github.io/conference-explorers/?view=eda) · [Compare SLAM titles](https://gisbi-kim.github.io/conference-explorers/?view=eda&topic=SLAM) · [Four robotics venues](https://gisbi-kim.github.io/conference-explorers/?view=eda&field=core)

This bilingual view is part of the existing static conference index. Its December 27, 2026 snapshot covers 41 explorers and 52,299 indexed programme records. It loads the summary and title list only when the statistics view opens. The directory still works independently of these data files.

Use the year menu to compare [2026 only](https://gisbi-kim.github.io/conference-explorers/?view=eda&year=2026) or examine [ICCV 2025](https://gisbi-kim.github.io/conference-explorers/?view=eda&year=2025). The opening date determines the year. The reference set for topics and similarity follows the same year. The single 2025 edition cannot support a year-over-year trend. The default shows both years, with ICCV labelled 2025.

[Compare the 11 additions](https://gisbi-kim.github.io/conference-explorers/?view=eda&venues=ION+GNSS%2B,ROBIO,IEEE+VR,AIM,IEEE+CASE,AAAI,AAMAS,RoboSoft,OCEANS+Sanya,OCEANS+Monterey,ICCV) across all 40 topics. The 11 programmes contain 10,901 records and 10,900 distinct titles within venues.

Choose **학회 직접 선택** to compare specific conferences across fields. For example, [compare 3DV, ACCV, ISMAR, ISPRS, ISRR, MFI and SIGGRAPH Asia](https://gisbi-kim.github.io/conference-explorers/?view=eda&venues=3DV,ACCV,ISMAR,ISPRS,ISRR,MFI,SIGGRAPH+Asia&family=space). Selection applies to all charts, the source list and the summary CSV. The share link records the selection in the `venues` parameter. Use **전체** to return to the full directory. Back and Forward restore the previous comparison.

## Reading a cell

[Compare robotics summaries](https://gisbi-kim.github.io/conference-explorers/?view=eda&lang=ko&family=robot&summaries=1#ed-matrix) or [open ICRA · SLAM directly](https://gisbi-kim.github.io/conference-explorers/?view=eda&family=robot&cell=ICRA,21#ed-matrix). Hover or use Tab for a preview. Click, tap or press Enter for the title list. **Show summaries in cells** expands the matrix and the share link preserves that choice with `summaries=1`. For a direct link, `cell` takes a URL-encoded venue ID and the numeric topic ID from [topics.json](topics.json), separated by a comma. Use `-1` for the venue's untagged titles.

The December 27 snapshot has 1,203 nonempty venue–topic cells and 437 empty cells. [cell-summaries.json](cell-summaries.json) supplies English and Korean descriptions for every nonempty cell, plus examples for the 41 untagged lists. These AI-written descriptions use the titles assigned to each cell. Large groups use recurring phrases and representative examples. The text describes research questions and methods visible in titles. It cannot establish findings, represent every subtopic or correct a classification error. A zero means no title received that tag in this index. The dialog search filters the list and title export while the description continues to describe the full cell.

The selection row shows examples from up to two selected venues with the largest matching counts. The coverage column describes untagged titles. Custom keyword summaries use the most frequent tags among the matches or an example title. The **40 topics** CSV includes counts, shares and summaries for every selected venue and every standard topic, including zeroes. The existing statistics CSV and title exports keep their original formats.

## What the numbers represent

- **Titles.** Each venue counts a title once after Unicode NFC normalization, case folding and whitespace cleanup. Titles remain separate across conferences. This removes 422 repeat appearances at IFAC, five at ICRA, three at HRI and one shared title at AAMAS, leaving 51,868 titles. Matching titles can occasionally refer to different works. Different wordings can refer to the same work.
- **Indexed records.** Use the source explorer's scope, including its own ID consolidation. ICROS groups authors by paper identifier, CoRL, ACCV and WACV already combine multiple appearances, and NeurIPS keeps the current official listing in its October snapshot. Some indices include reports, journal talks, workshops, invited talks, or demos. The iSpaRo explorer covers the joint preliminary programme. Each venue's source URL and limitations appear in [summary.json](summary.json).
- **Accepted papers.** The documented submission and acceptance counts for [14 meetings in 2026](../README.md#official-2026-acceptance-statistics) and [ICCV in 2025](../README.md#official-2025-acceptance-statistics) are independent of the explorer snapshots. We divide the selected count by the reported submission count. Different conferences use different eligibility rules. Missing counts stay empty. BMVC's published tables and announcement disagree, so the dashboard omits its rate.
- **Fields and dates.** Each venue has one editorial grouping for comparison. The robotics shortcut selects ICRA, IROS, RSS and CoRL. Months follow the card's opening date in local time. Concentration is the fraction of titles indexed in the three largest selected venues, or the largest venue when three or fewer are selected.
- **Topics.** The research-topic section uses precomputed semantic classifications ([topics.json](topics.json)) generated by [classify_topics.py](classify_topics.py) with **`Qwen/Qwen3-Embedding-4B`**. Each paper title is embedded in 2,560 dimensions and scored against 40 topics across five families (AI & foundation models, vision/generation/science, robotics & embodied AI, control & autonomous driving, and spatial/graphics/XR) using multi-prototype positive definitions, contrastive negative confounders (separating e.g. feature/contrastive alignment and physical CBF safety from **`AI 정렬·안전·해석`**, and autoregressive/video-restoration/multi-head attention from **`XR·가상환경`**), per-topic z-score calibration, and competition margins (up to 3 topics per title; 81.3% coverage across 51,868 titles). Regex rules remain only as a fallback for any unindexed venue. Its default **핵심 상위** tab dynamically selects the top 8 topics for the current conference selection. The heatmap supports share (`비중`), count (`건수`), and specialization lift (`특화도`), per-column vs. table-wide color scaling, two-way column sorting (`↓`/`↑`/reset), up to four user-defined keyword columns (`kw=`), a pinned selection summary row, and a coverage (`분류율`) column whose cells open each venue's unclassified titles. Two additional subviews provide topic rankings and co-occurrence pairs (`주제 랭킹 · 융합`, including intersection drill-downs) and venue signatures (`학회별 시그니처`) combining representative topics, highest-lift topics, smoothed log-odds distinctive title bigrams, and 40-topic cosine similarity links. Legacy 24-topic query parameters (e.g., `?topic=SLAM`) and `정렬·안전·해석` remain supported via aliases. See the expandable list below the section for each topic's semantic scope.
- **Authors.** Per-title byline sizes exclude missing bylines and the 14 presenter-only entries in OCEANS Sanya. A repeated title contributes one byline size when the counts agree. At AAMAS a [full paper](https://doi.org/10.65109/awud4334) and a [doctoral consortium contribution](https://doi.org/10.65109/hawu4840) share a title and have different bylines. That title is excluded from team sizes. We omit all team metrics for IV, ITSC and iSpaRo because of incomplete contributor lists or speaker-only data. The bins cover 1–2, 3–5, 6–9 and 10+ authors. We do not resolve individual identities.
- **DGIST.** Look for the standalone acronym, 대구경북과학기술원 or the English name with “and” or “&” in published affiliation labels. Count each matching title once. The denominator includes only titles with usable affiliation labels. Across 30 venues this gives 127 matches among 45,545 titles. The joint iSpaRo programme lists speaker affiliations. Affiliation coverage varies and these matches cannot measure institutional output. A blank means unavailable.
- **Exports.** The summary CSV preserves the first 24 venue columns (including the current ranking value, sources and coverage notes) and appends the 40 topic counts. The title dialog exports all rows matching its local search (`학회`, `제목`, `링크`) for single-venue, unclassified, custom-keyword, distinctive-phrase, cross-venue topic, and co-occurrence intersection views. Every title in the dialog links directly to its paper page ([links.json](links.json), built by [build_links.py](build_links.py); 37,376 / 51,868 direct links across arXiv, OpenReview, DOI, and official pages) or falls back to a Google Scholar exact-title search. Bookmarks and account data are never read. Copy link includes the search phrase and active topic view settings (`subview`, `family`, `unit`, `scale`, `column`, `dir`, `kw`, `pair`).

## Embeddings download

Precomputed title embeddings (`51,851` unique titles, `float16`, L2-normalized, pickle-free `.npz`) for both **`Qwen/Qwen3-Embedding-4B`** (primary, `2,560`-dim, 231.2 MB) and **`Qwen/Qwen3-Embedding-0.6B`** (compact, `1,024`-dim, 95.8 MB) are published on GitHub Release [embeddings-2026-12-27](https://github.com/gisbi-kim/conference-explorers/releases/tag/embeddings-2026-12-27).

```python
import numpy as np

data = np.load("conference-embeddings-qwen3-4b-fp16.npz", allow_pickle=False)
embs = data["embeddings"].astype(np.float32)  # (51851, 2560)
# Matryoshka slice: embs_1024 = embs[:, :1024]; embs_1024 /= np.linalg.norm(embs_1024, axis=1, keepdims=True)
titles = data["titles"]
topics = data["topic_matrix"]  # (51851, 40)
```

## Refresh and validation

From the repository root, use Python 3.10+, Requests and Beautiful Soup.

```sh
python -m pip install requests beautifulsoup4
python eda/build.py --date 2026-12-27
python eda/classify_topics.py --cache-dir <local-cache-dir>
python eda/check_cell_summaries.py
node --check eda/eda.js
python -m http.server 8000
```

Use the actual review date when refreshing. [build.py](build.py) reads the venue list from the main index, loads local datasets from this checkout and downloads external public JSON or the two HTML-embedded lists from the linked explorers. It checks the set of venues, each original count, title quality and the combined distinct count before writing [summary.json](summary.json) and [titles.json](titles.json). The EDA files include title strings, topic assignments, summaries, aggregate statistics, source links, coverage notes and title positions matching DGIST. The NeurIPS data retains its [original license](../neurips2026/DATA_LICENSE.txt).

When refreshing classifications, review the changed title groups and update both languages of the corresponding venue and topic entries in [cell-summaries.json](cell-summaries.json). Store the matching title count as `n`, omit empty groups, and keep the model, date and topic list in sync. Bump the data version in `eda.js` and the script query in `index.html`. [check_cell_summaries.py](check_cell_summaries.py) verifies coverage and counts. Wording still needs review if titles change but counts stay the same. If a summary is unavailable or its model, date or count differs, the browser shows an example title.

Review changed totals, venue notes and official evidence before updating constants. Verify the [local view](http://localhost:8000/?view=eda) on desktop and mobile. Check title and record totals, the 15 rates, missing affiliation values, field filters, chart sorting, a shared query, a title drill-down, the two language settings, compact and expanded summaries and all three CSV exports. Check the original directory, its scope counts and sorting separately.
