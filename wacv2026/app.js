"use strict";

const $ = selector => document.querySelector(selector);
const storageKey = "aprl.wacv2026.saved";
const originWACV = "https://wacv.thecvf.com";
const doiURL = p => "https://doi.org/" + p.doi;
const normalize = s => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const pageSize = 25;
let papers = [], matches = [], shown = 0, rankBy = 1, facet = null, tldrs = {};
const tldrText = p => { const v = tldrs[String(p.id)]; if (!v) return ""; return Array.isArray(v) ? (v[0] || v[1] || "") : String(v); };
const tldrSearch = p => { const v = tldrs[String(p.id)]; if (!v) return ""; return Array.isArray(v) ? v.join(" ") : String(v); };
let mode = "all";
let saved = new Set();

function warnStorage() {
  $("#notice").hidden = false;
  $("#notice").textContent = "Browser storage is unavailable. Saves last until you leave this page.";
}

try {
  saved = new Set(JSON.parse(localStorage.getItem(storageKey) || "[]"));
} catch { warnStorage(); }

function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function link(label, href) {
  const a = element("a", label);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function saveButton(p) {
  const btn = element("button", "", "save");
  function update() {
    const on = saved.has(p.id);
    btn.textContent = on ? "★ Saved" : "☆ Save";
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", (on ? "Unsave " : "Save ") + p.title);
    $("#savedCount").textContent = saved.size;
  }
  btn.onclick = () => {
    if (saved.has(p.id)) saved.delete(p.id);
    else saved.add(p.id);
    try { localStorage.setItem(storageKey, JSON.stringify([...saved])); }
    catch { warnStorage(); }
    update();
    if (mode === "saved") {
      matches = matches.filter(other => other.id !== p.id);
      btn.closest("article").remove();
      shown--;
      if (!shown) appendPage();
      summary();
    }
  };
  update();
  return btn;
}

function time(e) {
  return "Mar " + Number(e.start.slice(8, 10)) + " · " + e.start.slice(11, 16) + "–" + e.end.slice(11, 16);
}

function presentation(p) {
  if ($("#session").value) return p.oral?.session === $("#session").value ? p.oral : p.poster;
  return p.oral || p.poster;
}

function card(p) {
  const article = element("article");
  const meta = element("div", null, "meta");
  const event = presentation(p);
  if (p.oral) meta.append(element("span", "Oral", "badge"));
  meta.append(element("span", time(event) + " MST · " + (event === p.poster ? "Poster #" + p.board : event.session.split(":")[0])), saveButton(p));
  const title = element("h3");
  title.append(link(p.title, doiURL(p)));
  const links = element("div", null, "links");
  links.append(link("Paper ↗", doiURL(p)), link("Poster ↗", originWACV + p.poster.path));
  if (p.oral) links.append(link("Talk ↗", originWACV + p.oral.path));
  if (p.project) links.append(link("Author link ↗", p.project));
  const details = element("details");
  details.append(element("summary", "Abstract, affiliations & schedule"), element("p", p.abstract),
    element("p", p.authors.map(([name, institution]) => name + " (" + institution + ")").join(" · "), "info"));
  for (const e of [p.oral, p.poster].filter(Boolean)) {
    const board = e === p.poster ? " · Board " + p.board : "";
    details.append(element("p", time(e) + " MST · " + e.session + " · " + e.room + board, "schedule"));
  }
  article.append(meta, title, element("p", p.authors.map(a => a[0]).join(", "), "authors"));
  const tv = tldrs[String(p.id)];
  if (tv) {
    const ko = Array.isArray(tv) ? (tv[0] || "") : String(tv);
    const en = Array.isArray(tv) ? (tv[1] || "") : "";
    if (ko || en) {
      const box = element("div", null, "tldr-box");
      const koEl = element("span", null, "tldr-ko");
      koEl.append(element("span", "TL;DR", "tldr-badge"), document.createTextNode(ko || en));
      box.append(koEl);
      if (ko && en) box.append(element("span", en, "tldr-en"));
      article.append(box);
    }
  }
  article.append(links, details);
  return article;
}

function rankings() {
  const counts = new Map();
  for (const p of matches) {
    for (const name of new Set(p.authors.map(a => a[rankBy]))) {
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    }
  }
  const top = [...counts].sort(([a,x], [b,y]) => y - x || a.localeCompare(b)).slice(0, 10);
  $("#ranks").replaceChildren();
  for (const [name, n] of top) {
    const btn = element("button");
    btn.style.setProperty("--width", (n / top[0][1] * 100) + "%");
    btn.append(element("span", name), element("b", n));
    btn.onclick = () => {
      facet = { index: rankBy, name };
      filter();
      $("#facet").focus();
      $("#facet").scrollIntoView({block: "nearest"});
    };
    $("#ranks").append(btn);
  }
}

function summary() {
  $("#total").textContent = matches.length + (matches.length === 1 ? " paper" : " papers");
  $("#csv").disabled = !matches.length;
  $("#more").hidden = shown >= matches.length;
  if (!matches.length) {
    const empty = mode === "saved" && !saved.size;
    $("#list").replaceChildren(element("article", empty ? "Select ☆ Save on a paper to keep it here." : "No matches. Try another search or reset the filters."));
  }
  rankings();
}

function appendPage() {
  const batch = matches.slice(shown, shown + pageSize);
  $("#list").append(...batch.map(card));
  shown += batch.length;
  $("#more").hidden = shown >= matches.length;
}

function filter() {
  const terms = normalize($("#query").value).trim().split(/\s+/);
  const session = $("#session").value;
  matches = papers.filter(p =>
    (mode !== "oral" || p.oral) && (mode !== "saved" || saved.has(p.id)) &&
    (!session || p.poster.session === session || p.oral?.session === session) &&
    (!facet || p.authors.some(a => a[facet.index] === facet.name)) &&
    terms.every(term => p.search.includes(term))
  );
  if ($("#sort").value === "time") {
    matches.sort((a,b) => presentation(a).start.localeCompare(presentation(b).start) || a.board - b.board);
  }
  $("#facet").hidden = !facet;
  if (facet) $("#facet").textContent = facet.name + " ×";
  $("#list").replaceChildren();
  shown = 0;
  appendPage();
  summary();
}

function setMode(next) {
  mode = next;
  for (const b of document.querySelectorAll("[data-mode]")) {
    b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  }
  history.replaceState(null, "", location.pathname + location.search + (next === "all" ? "" : "#" + next));
  filter();
}

function exportCSV() {
  const rows = [["Title", "Authors", "Institutions (author order)", "DOI URL", "Poster session", "Board",
    "Poster start", "Poster URL", "Oral session", "Oral start", "Oral URL", "Author link", "Abstract"]];
  for (const p of matches) {
    rows.push([p.title, p.authors.map(a => a[0]).join(" | "), p.authors.map(a => a[1]).join(" | "),
      doiURL(p), p.poster.session, p.board, p.poster.start, originWACV + p.poster.path,
      p.oral?.session, p.oral?.start, p.oral && originWACV + p.oral.path, p.project, p.abstract]);
  }
  const quote = value => {
    const text = String(value ?? "").replaceAll('"', '""');
    return '"' + (/^\s*[=+@-]/.test(text) ? "'" : "") + text + '"';
  };
  const csv = rows.map(row => row.map(quote).join(",")).join("\r\n");
  const a = element("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], {type: "text/csv;charset=utf-8"}));
  a.download = "WACV2026-" + matches.length + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

async function init() {
  const [response, tldrRes] = await Promise.all([fetch("papers.json"), fetch("tldrs.json").catch(() => null)]);
  if (!response.ok) throw Error("Programme unavailable");
  papers = await response.json();
  if (tldrRes && tldrRes.ok) tldrs = await tldrRes.json().catch(() => ({}));
  const sessions = new Map();
  for (const p of papers) {
    p.search = normalize([p.title, p.abstract, tldrSearch(p), ...p.authors.flat(), p.doi].join(" "));
    for (const e of [p.poster, p.oral].filter(Boolean)) sessions.set(e.session, e.start.slice(0,10));
  }
  for (const [session, date] of [...sessions].sort(([a],[b]) => a.localeCompare(b))) {
    const count = papers.filter(p => p.poster.session === session || p.oral?.session === session).length;
    $("#session").add(new Option("Mar " + Number(date.slice(-2)) + " · " + session + " (" + count + ")", session));
  }
  $("#savedCount").textContent = saved.size;
  $("#query").oninput = $("#session").onchange = $("#sort").onchange = filter;
  $("#more").onclick = appendPage;
  $("#csv").onclick = exportCSV;
  $("#facet").onclick = () => { facet = null; filter(); };
  $("#reset").onclick = () => {
    $("#query").value = $("#session").value = "";
    $("#sort").value = "title";
    facet = null;
    setMode("all");
  };
  for (const btn of document.querySelectorAll("[data-mode]")) btn.onclick = () => setMode(btn.dataset.mode);
  for (const btn of document.querySelectorAll("[data-rank]")) {
    btn.onclick = () => {
      rankBy = Number(btn.dataset.rank);
      for (const b of document.querySelectorAll("[data-rank]")) b.setAttribute("aria-pressed", String(btn === b));
      rankings();
    };
  }
  const fromHash = () => setMode(["#oral", "#saved"].includes(location.hash) ? location.hash.slice(1) : "all");
  window.onhashchange = fromHash;
  fromHash();
}

init().catch(error => {
  console.error(error);
  $("#total").textContent = "Could not load papers. Refresh to retry.";
  $("#list").append(link("Open the official programme ↗", originWACV + "/virtual/2026/papers.html"));
});
