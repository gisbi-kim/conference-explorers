# WACV 2026 Paper Explorer

[Browse all papers](https://gisbi-kim.github.io/conference-explorers/wacv2026/) · [Oral papers](https://gisbi-kim.github.io/conference-explorers/wacv2026/#oral)

This static explorer covers the main technical programme of the [IEEE/CVF Winter Conference on Applications of Computer Vision](https://wacv.thecvf.com/Conferences/2026), held March 6–10 in Tucson. Workshops and tutorials are outside this index.

## Data and counts

The 27 December 2026 snapshot of the [WACV paper list](https://wacv.thecvf.com/virtual/2026/papers.html) uses the public [oral and poster feed](https://wacv.thecvf.com/static/virtual/data/wacv-2026-orals-posters.json). The 916 events represent **831 papers** in six poster sessions. Of these papers, 85 also appear in 18 oral sessions. The builder joins each pair by programme UID and checks the linked event ID. These counts describe presentations. They do not provide a submission total or acceptance rate.

The [builder](build.py) matches each paper to a unique [Crossref](https://api.crossref.org/works/10.1109/wacv61042.2026.00826) record in the WACV 2026 proceedings by normalized title. Seven reviewed title corrections cover spelling, wording and an extra author line. Publication links may require institutional access. Poster and talk links go to the conference pages. Optional author links are third-party resources and may change.

## Using the explorer

- Enter one or more terms. Each term must occur somewhere in the title, abstract, author names, affiliations or DOI. Select a session or use the oral filter to narrow the results.
- Presentation times are local to Tucson. For papers presented twice the list defaults to the talk time unless a poster session is selected. Expand a paper to see both presentations.
- Rankings count each programme label once per paper within the current results. Spelling variants can split counts, and shared names can combine different people. Choose a label to filter by it.
- Saved IDs live in this browser's local storage. Search and CSV export run locally. Export includes all matching rows, even those beyond the first page.

## Maintenance

From the repository root, run the following with Python 3.10 or newer and Node.js for the syntax check.

```sh
python wacv2026/build.py
node --check wacv2026/app.js
python -m http.server 8000 --bind 127.0.0.1
```

The first command needs network access. It checks the event totals, paired talks, session count, abstracts, author lists and unique DOI matches before writing [papers.json](papers.json). Review upstream changes before updating these checks. The static files use the shared APRL assets in the parent directory.

Visit [the local index](http://127.0.0.1:8000/) and follow both WACV links. Check for 831 total papers, 85 oral papers and 24 session choices. Verify a search, save and reload, compare the CSV row count with the filtered total, and check the [landing page layout guidelines](../AGENTS.md).
