"""Build the WACV 2026 index with Python 3.10+ (standard library only)."""
import html
import json
import re
import unicodedata
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

PROGRAM = "https://wacv.thecvf.com/static/virtual/data/wacv-2026-orals-posters.json"
WORKS = "https://api.crossref.org/works"
PREFIX = "10.1109/wacv61042.2026."
# Reviewed differences between programme and publication titles, keyed by poster ID.
CORRECTIONS = {
    944: ("approch", "approach"),
    927: ("Diary Cow", "Dairy Cow"),
    506: ("Stylizaiton", "Stylization"),
    229: ("PhysEduVideo", "PhyEduVideo"),
    716: ("Ground Correspondence", "Grounded Correspondence"),
    541: ("Making in Autonomous", "Making for Autonomous"),
    596: ("Yunheon Lee, Juncheol Ye, Jaehong Kim, Dongsu Han\n", ""),
}


def get(url):
    with urlopen(url, timeout=90) as response:
        return json.load(response)


def clean(text):
    # Some institutional labels in the programme have two layers of HTML escaping.
    return html.unescape(html.unescape(text.strip()))


def key(title):
    text = html.unescape(re.sub(r"</?(?:sub|sup)>", "", title))
    return "".join(c for c in unicodedata.normalize("NFKD", text.casefold()) if c.isalnum())


def publications():
    query = urlencode({
        "filter": "prefix:10.1109,from-pub-date:2026-03-06,until-pub-date:2026-03-06",
        "query.container-title": "2026 IEEE/CVF Winter Conference on Applications of Computer Vision (WACV)",
        "rows": 1000, "select": "title,DOI",
    })
    items = get(WORKS + "?" + query)["message"]["items"]
    works = {w["DOI"].lower(): w for w in items if w["DOI"].lower().startswith(PREFIX)}
    # Records 1–8 and 840 are front matter and the author index.
    titles = {}
    for n in range(9, 840):
        doi = PREFIX + f"{n:05}"
        record = works.get(doi) or get(WORKS + "/" + doi)["message"]
        assert record["DOI"].lower() == doi
        titles[key(record["title"][0])] = doi
    assert len(titles) == 831
    return titles


def event(e):
    assert e["virtualsite_url"] == f'/virtual/2026/{e["eventtype"].lower()}/{e["id"]}'
    return dict(path=e["virtualsite_url"], session=e["session"], room=e["room_name"],
                start=e["starttime"], end=e["endtime"])


def build(source, titles):
    events = source["results"]
    posters = {e["uid"]: e for e in events if e["eventtype"] == "Poster"}
    talks = {e["uid"]: e for e in events if e["eventtype"] == "Oral"}
    assert len(events) == source["count"] == 916 and not source["next"]
    assert len(posters) == 831 and len(talks) == 85 and talks.keys() <= posters.keys()
    papers = []
    for uid, p in posters.items():
        talk = talks.get(uid)
        if talk:
            assert p["name"] == talk["name"] and talk["id"] in p["related_events_ids"]
            assert talk["starttime"][:10] == p["starttime"][:10]
        title = p["name"]
        if p["id"] in CORRECTIONS:
            title = title.replace(*CORRECTIONS[p["id"]])
        link = p["url"] or (talk and talk["url"])
        assert not link or re.fullmatch(r"https://[^\s]+", link)
        authors = [[clean(a["fullname"]), clean(a["institution"])] for a in p["authors"]]
        assert authors and p["abstract"].strip() and p["poster_position"]
        papers.append(dict(id=p["id"], title=" ".join(title.split()), doi=titles[key(title)],
                           authors=authors, abstract=p["abstract"].strip(), project=link,
                           poster=event(p), board=p["poster_position"], oral=event(talk) if talk else None))
    assert len({p["doi"] for p in papers}) == len({p["id"] for p in papers}) == 831
    assert len({e["session"] for e in events}) == 24
    return sorted(papers, key=lambda p: p["title"].casefold())


if __name__ == "__main__":
    papers = build(get(PROGRAM), publications())
    data = ",\n".join(json.dumps(p, ensure_ascii=False) for p in papers)
    Path(__file__).with_name("papers.json").write_text("[\n" + data + "\n]\n", encoding="utf-8")
    print(len(papers), "papers with DOIs,", sum(bool(p["project"]) for p in papers), "author links")
