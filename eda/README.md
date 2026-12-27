# 2026 conference statistics

[Open statistics](https://gisbi-kim.github.io/conference-explorers/?view=eda) · [Compare SLAM titles](https://gisbi-kim.github.io/conference-explorers/?view=eda&topic=SLAM) · [Four robotics venues](https://gisbi-kim.github.io/conference-explorers/?view=eda&field=core)

This Korean-language view is part of the existing static conference index. Its December 27, 2026 snapshot covers 30 explorers and 41,398 indexed programme records. It loads the summary and title list only when the statistics view opens. The directory still works independently of these data files.

Choose **학회 직접 선택** to compare specific conferences across fields. For example, [compare 3DV, ACCV, ISMAR, ISPRS, ISRR, MFI and SIGGRAPH Asia](https://gisbi-kim.github.io/conference-explorers/?view=eda&venues=3DV,ACCV,ISMAR,ISPRS,ISRR,MFI,SIGGRAPH+Asia&family=space). Selection applies to all charts, the source list and the summary CSV. The share link records the selection in the `venues` parameter. Use **전체** to return to the full directory. Back and Forward restore the previous comparison.

## What the numbers represent

- **Titles.** Each venue counts a title once after Unicode NFC normalization, case folding and whitespace cleanup. Titles remain separate across conferences. This removes 422 repeat appearances at IFAC, five at ICRA and three at HRI, leaving 40,968 titles. Matching titles can occasionally refer to different works. Different wordings can refer to the same work.
- **Indexed records.** Use the source explorer's scope, including its own ID consolidation. ICROS groups authors by paper identifier, CoRL, ACCV and WACV already combine multiple appearances, and NeurIPS keeps the current official listing in its October snapshot. Some indices include reports, journal talks, workshops, invited talks, or demos. The iSpaRo explorer covers the joint preliminary programme. Each venue's source URL and limitations appear in [summary.json](summary.json).
- **Accepted papers.** The [12 documented submission and acceptance counts](../README.md#official-2026-acceptance-statistics) are independent of the explorer snapshots. We divide the selected count by the reported submission count. Different conferences use different eligibility rules. Missing counts stay empty. BMVC's published tables and announcement disagree, so the dashboard omits its rate.
- **Fields and dates.** Each venue has one editorial grouping for comparison. The robotics shortcut selects ICRA, IROS, RSS and CoRL. Months follow the card's opening date in local time. Concentration is the fraction of titles indexed in the three largest selected venues, or the largest venue when three or fewer are selected.
- **Topics.** The heatmap groups 24 title patterns into robotics and driving, AI and vision, and [spatial computing and sensing](https://gisbi-kim.github.io/conference-explorers/?view=eda&family=space#ed-matrix). See the expandable list below the heatmap for the exact patterns. The search box matches a contiguous phrase, optionally in combination with a topic. Patterns can overlap. Spellings, title language and discipline-specific meanings influence results. Heatmap percentages divide by all distinct titles in a venue. Each column uses its own maximum with a square-root color scale. The numbers show untransformed values.
- **Authors.** Per-title byline sizes exclude missing bylines. A repeated title contributes its first observed byline size. We omit all team metrics for IV, ITSC and iSpaRo because of incomplete contributor lists or speaker-only data. The bins cover 1–2, 3–5, 6–9 and 10+ authors. We do not resolve individual identities.
- **DGIST.** Look for the standalone acronym, 대구경북과학기술원 or the English name with “and” or “&” in published affiliation labels. Count each matching title once. The denominator includes only titles with usable affiliation labels. Across 22 venues this gives 114 matches among 35,835 titles. The joint iSpaRo programme lists speaker affiliations. Affiliation coverage varies and these matches cannot measure institutional output. A blank means unavailable.
- **Exports.** The summary CSV contains the selected fields, the current ranking value, the 24 title-pattern counts, sources and coverage notes. The title dialog exports all rows matching its local search. Bookmarks and account data are never read. Copy link includes the search phrase and active view settings.

## Refresh and validation

From the repository root, use Python 3.10+, Requests and Beautiful Soup.

```sh
python -m pip install requests beautifulsoup4
python eda/build.py --date 2026-12-27
node --check eda/eda.js
python -m http.server 8000
```

Use the actual review date when refreshing. [build.py](build.py) reads the venue list from the main index, loads local datasets from this checkout and downloads external public JSON or the two HTML-embedded lists from the linked explorers. It checks the set of venues, each original count, title quality and the combined distinct count before writing [summary.json](summary.json) and [titles.json](titles.json). Only title strings, aggregate statistics, source links, coverage notes and title positions matching DGIST are published here. The NeurIPS data retains its [original license](../neurips2026/DATA_LICENSE.txt).

Review changed totals, venue notes and official evidence before updating constants. Verify the [local view](http://localhost:8000/?view=eda) on desktop and mobile. Check title and record totals, the 12 rates, missing affiliation values, field filters, chart sorting, a shared query, a title drill-down and both CSV exports. Check the original directory, its scope counts and sorting separately.
