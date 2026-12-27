/* Statistics view for the existing APRL conference directory. */
(() => {
  "use strict";
  if (!document.documentElement.classList.contains("eda-mode")) return;
  const $ = id => document.getElementById(id);
  const html = (id, value) => { $(id).innerHTML = value; };
  const fmt = n => n.toLocaleString("en-US", {maximumFractionDigits: 2});
  const pct = (a,b) => b ? (a>0&&a/b<0.0005?"<0.1%":(a/b*100).toFixed(1)+"%") : "—";
  const ratio = (a,b) => b ? 100*a/b : 0;
  const sum = (rows,fn) => rows.reduce((n,v)=>n+fn(v),0);
  const median = values => {
    const a=values.slice().sort((x,y)=>x-y);
    return a.length ? (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2 : 0;
  };
  const safe = v => String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const norm = t => t.normalize("NFKC").toLowerCase().replace(/[-‐‑‒–—_/]+/g," ").replace(/\s+/g," ").trim();
  const external = (url,label) => `<a href="${safe(url)}" target="_blank" rel="noopener">${safe(label)} ↗</a>`;
  const fields = {robotics:"로보틱스",control:"제어·시스템",mobility:"자율주행·교통",vision:"컴퓨터 비전",graphics:"그래픽스·XR",geospatial:"공간정보",ml:"머신러닝"};
  const core = ["ICRA","IROS","RSS","CoRL"];
  const topics = [
    ["SLAM",/\bslam\b|simultaneous locali[sz]ation and mapping|동시 위치 추정 및 지도/],
    ["LiDAR",/\blidars?\b|라이다/],
    ["위치 추정",/\blocali[sz]ation\b|위치\s?추정/],
    ["내비게이션",/\bnavigat(?:e|es|ing|ion|ional)\b|내비게이션|자율\s?항법/],
    ["경로 계획",/\b(?:path|motion|trajectory|route) planning\b|경로\s?계획|궤적\s?계획/],
    ["자율주행",/\b(?:autonomous driving|self driving|autonomous vehicles?)\b|자율\s?주행/],
    ["조작",/\b(?:manipulation|grasping|grasp|gripper|bimanual)\b|파지|양팔\s?로봇|로봇\s?조작/],
    ["휴머노이드",/\bhumanoids?\b|휴머노이드/],
    ["VLA",/\bvlas?\b|\bvision language actions?\b/],
    ["VLM",/\b(?:vlms?|vision language models?)\b/],
    ["LLM",/\b(?:llms?|large language models?)\b|거대\s?언어\s?모델/],
    ["월드 모델",/\bworld models?\b|월드\s?모델/],
    ["강화학습",/\b(?:reinforcement learning|rl)\b|강화\s?학습/],
    ["확산 모델",/\bdiffusion\b|확산\s?모델/],
    ["3D 재구성",/\b3d (?:scene |surface |object )?reconstruction\b|3차원\s?(?:재구성|복원)/],
    ["Gaussian",/\b(?:3dgs|4dgs|gaussian splats?|gaussian splatting)\b/],
    ["포인트 클라우드",/\bpoint ?clouds?\b|포인트\s?클라우드|점군/],
    ["센서 융합",/\b(?:(?:multi ?)?sensor|multi ?modal|radar (?:camera|lidar)|camera (?:radar|lidar)|lidar (?:camera|radar)) fusion\b|센서\s?융합/],
    ["물체 추적",/\b(?:(?:multi |single )?(?:object|target)|pedestrian|vehicle) track(?:ing|ers?)\b|(?:물체|객체|표적)\s?추적/],
    ["원격탐사",/\b(?:remote sensing|earth observation|satellite imag(?:ery|es?|ing))\b|원격\s?탐사|위성\s?영상/],
    ["사진측량",/\bphotogrammetr(?:y|ic|ically)\b|사진\s?측량/],
    ["XR",/\b(?:[amvx]r|(?:augmented|mixed|virtual|extended) reality)\b|(?:가상|증강|혼합|확장)\s?현실/],
    ["렌더링",/\brender(?:ing|ers?)\b|렌더링/],
    ["디지털 트윈",/\bdigital twins?\b|디지털\s?트윈/]
  ];
  const modes = {titles:"제목 수", rows:"수록 건수", official:"채택 수", dgist:"DGIST 소속"};
  const families = {robot:"로봇·주행",ai:"AI·비전",space:"공간·센싱"};
  let page, params, field, metric, term, topic, rankBy, family, measure, sortCol, pickedMonth, custom;
  function readURL(){
    page=new URL(location.href);
    params=page.searchParams;
    const valid=(key,options,fallback)=>options.includes(params.get(key))?params.get(key):fallback;
    const requested=new Set((params.get("venues")||"").split(",").map(s=>s.trim().toLowerCase()));
    custom=snapshot.venues.filter(v=>requested.has(v.id.toLowerCase())).map(v=>v.id);
    field=custom.length?"all":valid("field",["all","core",...Object.keys(fields)],"all");
    if(custom.length===snapshot.venues.length)custom=[];
    metric=valid("metric",Object.keys(modes),"titles");
    term=(params.get("q")||"").trim().slice(0,100);
    topic=valid("topic",topics.map(t=>t[0]),"");
    rankBy=valid("rank",["number","share"],"number");
    family=valid("family",Object.keys(families),"robot");
    measure=valid("unit",["pct","n"],"pct");
    sortCol=valid("column",topics.map(t=>t[0]),"");
    pickedMonth=Number(params.get("month"))||0;
  }
  const jumpTo=location.hash.slice(1);
  let titleData, snapshot, chosen, ranked, selected, currentList, currentVenue, offset, filterTimer;
  const titleKeys=new Map(), hits=new Map();
  const selection = () => snapshot.venues.filter(v=>custom.length?custom.includes(v.id):field==="all" || (field==="core"?core.includes(v.id):v.group===field));
  const month = v => Number(v.day.slice(5,7));
  const swatch = g => `<i class="dot tone-${g}"></i>`;
  const topicOptions = topics.map(([label])=>`<option>${label}</option>`).join("");
  const menu = (id,dict) => Object.entries(dict).map(([v,label])=>`<button type="button" data-${id}="${v}">${label}</button>`).join("");
  const mark = (id,val) => document.querySelectorAll(`[data-${id}]`).forEach(b=>b.setAttribute("aria-pressed",b.dataset[id]===val));
  const updateURL = () => {
    params.set("view","eda");
    if(custom.length)params.set("venues",custom.join(","));else params.delete("venues");
    page.hash=["#ed-accept","#ed-team","#ed-matrix"].includes(location.hash)?location.hash:"";
    if(pickedMonth)params.set("month",pickedMonth);else params.delete("month");
    for(const [k,v,def] of [["field",field,"all"],["metric",metric,"titles"],["q",term,""],["topic",topic,""],["rank",rankBy,"number"],["family",family,"robot"],["unit",measure,"pct"],["column",sortCol,""]]) {
      if(v===def) params.delete(k); else params.set(k,v);
    }
    history.replaceState(history.state,"",page);
  };
  const panelTitle=(title,hint) => `<h2>${title}</h2><p class="hint">${hint}</p>`;
  function layout(){
    $("list-link").href="./";
    $("list-link").removeAttribute("aria-current");
    $("eda-link").setAttribute("aria-current","page");
    html("eda",`
      <div class="ed-head">
        <div><div class="ed-kicker">APRL &nbsp;/&nbsp; CONFERENCE DATA &nbsp;·&nbsp; 2026</div>
        <h1>학회별 <span class="spectrum">논문 통계</span></h1></div>
        <div class="ed-controls"><small>${snapshot.asOf} 기준</small><button id="ed-share">링크 복사</button><button id="ed-export">CSV ↓</button></div>
      </div>
      <div class="ed-flex ed-filters" aria-label="분야별 필터">${menu("field",{all:"전체",core:"로봇 주요 4개",...fields})}
        <button id="ed-choose" aria-haspopup="dialog" aria-controls="ed-picker">학회 직접 선택 ＋</button>
      </div>
      <div id="ed-kpis" class="ed-kpis" aria-live="polite"></div>
      <div class="ed-overview">
        <section class="ed-panel ed-volume">
          <div class="ed-flex between"><h2>학회별 규모</h2><div class="ed-seg">${menu("metric",modes)}</div></div>
          <p class="hint" id="ed-scope"></p>
          <div class="ed-search" id="ed-search">
            <select id="ed-topic" aria-label="제목 주제"><option value="">전체 주제</option>${topicOptions}</select>
            <input type="search" id="ed-query" maxlength="100" aria-label="논문 제목 검색" placeholder="제목 검색 · 예: point cloud">
            <button id="ed-reset">초기화</button>
          </div>
          <div class="ed-flex between" id="ed-ranking-head"><strong id="ed-total"></strong><div class="ed-seg" id="ed-rank">${menu("rank",{number:"건수순",share:"비중순"})}</div></div>
          <div id="ed-bars"></div>
          <p id="ed-finding" class="ed-finding"></p>
        </section>
        <div class="ed-side">
          <section class="ed-panel">${panelTitle("분야별 분포","Explorer에 수록된 제목 수 · 학회당 한 분야로 분류")}
            <div id="ed-groups"></div>
          </section>
          <section class="ed-panel">${panelTitle("학회가 몰리는 달","개막일 기준 학회 수 · 월을 선택하면 학회가 보입니다.")}
            <div id="ed-months"></div><div id="ed-dates"></div>
          </section>
          <section class="ed-panel">${panelTitle("집계 기준","학회별로 공개하는 자료의 범위가 다릅니다.")}
            <div id="ed-method"></div>
            <div class="jump"><a href="#ed-matrix">연구 주제 ↓</a><a href="#ed-accept">채택률 ↓</a><a href="#ed-team">저자 수 ↓</a></div>
          </section>
        </div>
      </div>
      <section class="ed-panel" id="ed-matrix">
        <div class="ed-flex between"><h2>제목에서 살펴본 연구 주제</h2>
          <div class="ed-flex"><div class="ed-seg">${menu("family",families)}</div>
          <div class="ed-seg">${menu("unit",{pct:"비중",n:"건수"})}</div></div>
        </div>
        <p class="hint">각 학회 전체 제목에서 주제어가 나온 빈도입니다. 열 이름으로 정렬하고 숫자를 눌러 제목을 확인하세요.</p>
        <div id="ed-heat"></div>
        <details><summary>주제어와 계산 방법</summary>
          <p>한 제목이 여러 주제에 포함될 수 있습니다. 제목만 검사하므로 실제 연구 분야와 다를 수 있습니다. 대소문자를 구분하지 않고 하이픈과 슬래시는 공백으로 바꿉니다. 아래는 검색에 사용한 정규식입니다.</p>
          ${topics.map(([l,r])=>`<p><b>${l}</b> <code>${safe(r.source)}</code></p>`).join("")}
        </details>
      </section>
      <div class="ed-pair">
        <section id="ed-accept" class="ed-panel">${panelTitle("투고와 채택","두 수치가 모두 확인된 학회만 표시합니다. 채택률은 채택 수를 투고 수로 나눠 계산했습니다.")}
          <div id="ed-rates"></div>
        </section>
        <section id="ed-team" class="ed-panel">${panelTitle("논문 한 편의 저자 수","제목별 저자 수 중앙값과 구간별 비중입니다. 발표자만 적힌 학회는 제외했습니다.")}
          <div class="team-legend">${["1–2명","3–5명","6–9명","10명 이상"].map((l,i)=>`<span><i class="dot band${i}"></i>${l}</span>`).join("")}</div>
          <div id="ed-teams"></div>
        </section>
      </div>
      <section class="ed-panel"><h2>자료와 출처</h2><p class="hint">선택한 학회의 집계 내역입니다. 제목 검색은 위의 규모 차트에만 적용됩니다.</p>
        <div id="ed-sources"></div>
        <p class="hint">${external("https://github.com/gisbi-kim/conference-explorers/tree/master/eda","데이터 생성 방식과 한계")} · ${external("neurips2026/DATA_LICENSE.txt","NeurIPS 데이터 라이선스")}</p>
      </section>
      <dialog id="ed-modal" aria-labelledby="ed-dialog-title">
        <div class="ed-flex between"><h2 id="ed-dialog-title"></h2><button id="ed-close" aria-label="닫기">닫기 ×</button></div>
        <div id="ed-detail"></div>
        <div class="ed-search"><input type="search" id="ed-in-list" placeholder="목록 안에서 제목 검색" aria-label="목록 안에서 제목 검색"><button id="ed-save">제목 CSV ↓</button></div>
        <div id="ed-titles"></div>
        <div class="ed-flex between"><button id="ed-prev">← 이전</button><span id="ed-page"></span><button id="ed-next">다음 →</button></div>
      </dialog>
      <dialog id="ed-picker" aria-labelledby="ed-picker-title">
        <div class="ed-flex between"><h2 id="ed-picker-title">비교할 학회 선택</h2><button id="ed-cancel" autofocus>취소</button></div>
        <p class="hint">분야와 관계없이 선택할 수 있습니다. 숫자는 학회별로 중복을 제외한 제목 수입니다.</p>
        <div class="ed-flex ed-picker-actions">
          <button id="ed-select-all">전체 선택</button><button id="ed-select-none">선택 해제</button>
        </div>
        <div id="ed-options">
          ${snapshot.venues.map(v=>`<label><input type="checkbox" value="${safe(v.id)}"><span>${safe(v.id)}</span><small>${fmt(v.count)}</small></label>`).join("")}
        </div>
        <div class="ed-flex between"><strong id="ed-picked" role="status"></strong><button id="ed-apply">통계 보기</button></div>
      </dialog>
      <div id="ed-toast" hidden role="status"></div>
    `);
    $("ed-topic").value=topic;
    $("ed-query").value=term;
  }

  function overview(){
    chosen=selection().sort((a,b)=>b.count-a.count);
    const n=sum(chosen,v=>v.count);
    const leading=chosen.slice(0,3);
    const dg=chosen.filter(v=>v.withAff);
    const metrics=[
      ["선택 학회",fmt(chosen.length),"전체 "+snapshot.venues.length+"개 학회 중"],
      ["학회별 제목 수 합계",fmt(n),"같은 학회 안에서 중복 제외"],
      ["학회당 중앙값",fmt(median(chosen.map(v=>v.count))),"평균 "+fmt(Math.round(n/chosen.length))+"건"],
      [chosen.length>3?"규모 상위 3곳 비중":"가장 큰 학회 비중",pct(chosen.length>3?sum(leading,v=>v.count):chosen[0].count,n),chosen.length>3?leading.map(v=>v.id).join(" · "):chosen[0].id]
    ];
    html("ed-kpis",metrics.map(([label,num,sub])=>`<div><span>${label}</span><b>${num}</b><small>${sub}</small></div>`).join(""));
    const groups=Object.entries(fields).map(([g,label])=>{
      const list=chosen.filter(v=>v.group===g);
      return {g,label,n:list.length,count:sum(list,v=>v.count)};
    }).filter(a=>a.n).sort((a,b)=>b.count-a.count);
    html("ed-groups",`<div class="ed-stack">${groups.map(g=>`<div class="tone-${g.g}" style="width:${ratio(g.count,n)}%" title="${g.label} ${pct(g.count,n)}"></div>`).join("")}</div>`+
      groups.map(g=>`<button class="ed-gline" data-group="${g.g}"><span>${swatch(g.g)}${g.label} <small>${g.n}곳</small></span><b>${fmt(g.count)}</b><span>${pct(g.count,n)}</span></button>`).join(""));
    const months=Array.from({length:12},(_,i)=>chosen.filter(v=>month(v)===i+1).length);
    const max=Math.max(...months);
    html("ed-months",months.map((c,i)=>`<button data-month="${i+1}" ${c?"":"disabled"} aria-label="${i+1}월 · ${c}개 학회"><span>${c||""}</span><i style="height:${c/max*84}px"></i><small>${i+1}</small></button>`).join(""));
    if(!months[pickedMonth-1])pickedMonth=0;
    showMonth(pickedMonth||months.indexOf(max)+1);
    const ratesKnown=chosen.filter(v=>v.official).length;
    html("ed-method",`<p><b>${fmt(sum(chosen,v=>v.rows))}건</b> 중 같은 학회에서 반복된 제목 ${fmt(sum(chosen,v=>v.rows)-n)}건을 한 번씩만 셌습니다. 초청 발표·워크숍·영상도 일부 목록에 포함됩니다.</p>
      <p>${ratesKnown?ratesKnown+"곳은 공식 투고 수와 채택 수를 확인했습니다.":"이 범위에서는 공식 투고 수와 채택 수를 함께 확인할 수 없습니다."} 채택률은 두 수치가 모두 있는 경우에만 표시합니다.</p>
      ${dg.length?`<button data-metric="dgist" class="ed-dgist">DGIST 소속 표기 ${fmt(sum(dg,v=>v.dgist.length))}건 보기 →</button>`:"<p>선택한 학회에 공개된 소속 정보가 없습니다.</p>"}`);
    mark("field",custom.length?"custom":field);
    $("ed-choose").setAttribute("aria-pressed",String(!!custom.length));
    $("ed-choose").textContent=custom.length?"직접 선택 "+custom.length+"곳 · 변경":"학회 직접 선택 ＋";
    ranking();
    rates();
    teams();
    sources();
    matrix();
  }
  function showMonth(m){
    mark("month",String(m));
    html("ed-dates",chosen.filter(v=>month(v)===m).sort((a,b)=>a.day.localeCompare(b.day)).map(v=>
      `<a href="${safe(v.explorer)}"><b>${v.day.slice(5).replace("-","/")}</b> ${v.id} ↗</a>`).join(""));
  }

  function matching(v,category="",query=""){
    if(!titleData) return [];
    const pattern=topics.find(t=>t[0]===category)?.[1];
    const q=norm(query);
    const cacheKey=v.id+"/"+category;
    if(!hits.has(cacheKey)){
      const keys=titleKeys.get(v.id);
      hits.set(cacheKey,keys.flatMap((s,i)=>!pattern||pattern.test(s)?[i]:[]));
    }
    const indexes=hits.get(cacheKey);
    return q?indexes.filter(i=>titleKeys.get(v.id)[i].includes(q)):indexes;
  }
  function ranking(){
    const searching=metric==="titles" && !!(topic||term);
    const relative=searching||metric==="dgist";
    const filtered=chosen.filter(v=>metric==="official"?v.official:metric==="dgist"?v.withAff:true);
    const total=sum(filtered,v=>metric==="dgist"?v.withAff:v.count);
    const byShare=relative&&rankBy==="share";
    mark("metric",metric); mark("rank",rankBy);
    $("ed-search").hidden=metric!=="titles";
    $("ed-rank").hidden=!relative;
    $("ed-scope").textContent={
      titles:"학회 안에서 중복을 제거한 논문·발표 제목입니다. 막대를 누르면 목록이 열립니다.",
      rows:"Explorer별 수록 건수입니다. 같은 논문을 여러 세션에서 발표한 경우 중복될 수 있습니다.",
      official:"투고·채택 수가 확인된 학회만 비교합니다. 막대를 누르면 공식 통계 출처가 열립니다.",
      dgist:"DGIST·대구경북과학기술원·영문 정식 명칭이 소속에 나온 제목입니다. 분모는 소속이 있는 제목 수입니다. iSpaRo는 발표자 기준입니다."
    }[metric];
    ranked=filtered.map(v=>{
      const n=metric==="official"?v.official[1]:metric==="rows"?v.rows:metric==="dgist"?v.dgist.length:
        searching?matching(v,topic,term).length:v.count;
      const denom=metric==="dgist"?v.withAff:v.count;
      return {v,n,denom,x:byShare?n/denom:n};
    }).sort((a,b)=>b.x-a.x||b.n-a.n||b.v.count-a.v.count);
    document.querySelector(".ed-overview").classList.toggle("compact",ranked.length<13);
    const found=sum(ranked,r=>r.n);
    const peak=ranked[0]?.x||1;
    const waiting=searching&&!titleData;
    $("ed-total").textContent=waiting?"제목을 불러오는 중…":relative?
      `${fmt(found)} / ${fmt(total)}건 · ${pct(found,total)}`:`${ranked.length}개 학회 · ${fmt(found)}${metric==="official"?"편":"건"}`;
    html("ed-bars",!ranked.length?"<p>이 범위에 공개된 자료가 없습니다.</p>":waiting?"":
      ranked.map(({v,n,denom,x},i)=>{
        const text=`<small>${i+1}</small><b>${v.id}</b><span class="ed-track"><i class="tone-${v.group}" style="width:${x/peak*100}%"></i></span><strong>${fmt(n)}</strong>${relative?`<span>${pct(n,denom)}</span>`:""}`;
        const base=`class="ed-bar ${relative?"relative":""}" title="${v.id} · ${fmt(n)}${relative?" / "+fmt(denom):""}"`;
        return metric==="official"?`<a ${base} href="${safe(v.official[3])}" target="_blank" rel="noopener">${text}</a>`:
          `<button ${base} data-open="${v.id}" ${!titleData||!n?"disabled":""}>${text}</button>`;
      }).join(""));
    let note="";
    if(waiting)note="검색용 제목을 준비하고 있습니다.";
    else if(!ranked.length)note="선택한 학회에는 이 지표의 자료가 없습니다.";
    else if(!found)note=relative?"일치하는 제목이 없습니다. 분야나 검색어를 바꿔 보세요.":"이 분야에는 집계 가능한 자료가 없습니다.";
    else if(relative && ranked.length===1){
      note=ranked[0].v.id+"에서 "+fmt(ranked[0].denom)+"건 중 "+fmt(found)+"건이 일치합니다.";
    }else if(relative){
      const number=[...ranked].sort((a,b)=>b.n-a.n)[0];
      const share=[...ranked].sort((a,b)=>b.n/b.denom-a.n/a.denom)[0];
      note=`건수 최다 <b>${number.v.id} ${fmt(number.n)}건</b> · 비중 최고 <b>${share.v.id} ${pct(share.n,share.denom)}</b> (${share.n}/${fmt(share.denom)}).${metric==="dgist"?" 소속 자료가 없는 학회는 제외했습니다.":""}`;
    }else if(metric==="rows"){
      note=`같은 학회 안에서 중복된 수록 항목은 <b>${fmt(found-total)}건</b>입니다. 막대에서 중복을 합친 제목 목록을 확인할 수 있습니다.`;
    }else if(metric==="official"){
      note="학회마다 유효 투고, 일반 투고, 메인 트랙 등 집계 범위가 다릅니다. 아래 표에서 분모를 확인하세요.";
    }else if(ranked.length===1){
      note=safe(ranked[0].v.note);
    }else{
      const mid=median(ranked.map(r=>r.n));
      note=`<b>${ranked[0].v.id}</b>의 수록 제목 수는 선택한 학회 중앙값의 <b>${(ranked[0].n/mid).toFixed(1)}배</b>입니다. 연구 주제는 학회 내 비중으로도 비교해 보세요.`;
    }
    html("ed-finding",note);
    updateURL();
  }
  function rates(){
    const rows=chosen.filter(v=>v.official).sort((a,b)=>b.official[1]/b.official[0]-a.official[1]/a.official[0]);
    html("ed-rates",rows.length?`<table><thead><tr><th>학회·출처</th><th>투고</th><th>채택</th><th>채택률</th></tr></thead>
      <tbody>${rows.map(v=>{
        const [sub,acc,kind,link]=v.official;
        return `<tr><th>${external(link,v.id)}<small>${kind}</small></th><td>${fmt(sub)}</td><td>${fmt(acc)}</td><td class="ed-rate"><b>${pct(acc,sub)}</b><div class="ed-track"><i class="tone-${v.group}" style="width:${ratio(acc,sub)}%"></i></div></td></tr>`;
      }).join("")}</tbody></table><p class="hint">공식 집계에는 제목 검색을 적용하지 않습니다. 반올림 방식에 따라 학회 발표 비율과 소수점 차이가 날 수 있습니다.</p>`:"<p>투고·채택 수를 함께 확인한 학회가 없습니다.</p>");
  }
  function teams(){
    const rows=chosen.filter(v=>v.team).sort((a,b)=>b.team.median-a.team.median||b.team.mean-a.team.mean);
    html("ed-teams",rows.length?rows.map(v=>{
      const t=v.team;
      const detail=t.bins.map(n=>fmt(n)).join(" / ");
      return `<button class="ed-team-row" data-all="${v.id}" title="${v.id} · ${detail}건 · 평균 ${t.mean}명">
        <b>${v.id}</b><span class="ed-stack">${t.bins.map((n,i)=>`<i class="band${i}" style="width:${ratio(n,t.n)}%"></i>`).join("")}</span><span>${t.median}명</span></button>`;
    }).join("")+"<p class='hint'>행을 선택하면 저자 수 구간별 건수와 평균을 볼 수 있습니다.</p>":"<p>이 분야는 비교 가능한 저자 목록이 없습니다.</p>");
  }
  function sources(){
    html("ed-sources",chosen.map(v=>`<details><summary>${swatch(v.group)}${v.id} · 수록 ${fmt(v.rows)}건 · 제목 ${fmt(v.count)}개</summary>
      <p>${safe(v.note)} ${v.withAff?"소속 표기가 있는 제목 "+fmt(v.withAff)+"개 중 DGIST "+fmt(v.dgist.length)+"개.":"소속 자료 없음."}</p>
      <p>${external(v.explorer,"Explorer")} &nbsp; ${external(v.source,"수록 원자료")} ${v.official?" &nbsp; "+external(v.official[3],"채택 통계"):""}</p></details>`).join(""));
  }
  function matrix(){
    mark("unit",measure); mark("family",family);
    if(!titleData){html("ed-heat","<p>제목별 주제어를 집계하고 있습니다…</p>");return;}
    const start=Object.keys(families).indexOf(family)*8;
    const labels=topics.slice(start,start+8).map(t=>t[0]);
    const index=labels.indexOf(sortCol);
    const rows=chosen.map(v=>{
      const n=labels.map(l=>matching(v,l).length);
      const nums=n.map(c=>measure==="pct"?ratio(c,v.count):c);
      return {v,n,nums};
    });
    if(index!==-1)rows.sort((a,b)=>b.nums[index]-a.nums[index]||b.v.count-a.v.count);
    const peaks=labels.map((_,j)=>Math.max(...rows.map(r=>r.nums[j]))||1);
    html("ed-heat",`<div class="ed-flex between ed-scale"><span>각 열의 최댓값을 기준으로 색을 표시합니다.</span><span>0 <i></i> 최댓값</span></div>
      <div class="ed-scroll" tabindex="0" aria-label="연구 주제별 학회 비교표">
        <table class="ed-matrix"><thead><tr><th><button data-column="">학회 ${index<0?"↓":""}</button></th>${labels.map(l=>`<th><button data-column="${l}">${l}${l===sortCol?" ↓":""}</button></th>`).join("")}</tr></thead>
        <tbody>${rows.map(({v,n,nums})=>`<tr><th>${v.id}</th>${nums.map((value,j)=>{
          const power=Math.sqrt(value/peaks[j]);
          const text=n[j]===0?"0":measure==="n"?fmt(n[j]):value<0.05?"<0.1%":pct(n[j],v.count);
          const hint=`${v.id} · ${labels[j]} · ${n[j]} / ${fmt(v.count)}건`;
          return `<td><button data-cell="${v.id}" data-label="${labels[j]}" aria-label="${hint}" title="${hint}" style="background:color-mix(in srgb,#1554aa ${power*93}%,#f3f7fe);color:${power>.68?"white":"#1f3760"}" ${n[j]?"":"disabled"}>${safe(text)}</button></td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div>`);
    updateURL();
  }

  function openList(id,kind,category){
    const v=chosen.find(x=>x.id===id);
    if(!v||!titleData)return;
    const dg=kind==="rank" && metric==="dgist";
    const label=kind==="rank"&&metric==="titles"?topic:category||"";
    const q=kind==="rank"&&metric==="titles"?term:"";
    currentVenue=v;
    const idx=dg?v.dgist:matching(v,label,q);
    currentList=idx.map(i=>titleData[id][i]);
    const subtitle=[dg?"DGIST":label,q].filter(Boolean).join(" · ");
    $("ed-dialog-title").textContent=id+(subtitle?" · "+subtitle:"")+" · "+fmt(idx.length)+"건";
    const t=v.team;
    html("ed-detail",`<p>${safe(v.note)}</p>${t?`<p>학회 전체 저자 수 평균 ${t.mean}명 · 중앙값 ${t.median}명 · 저자 수록 ${fmt(t.n)}건<br>${["1–2명","3–5명","6–9명","10명 이상"].map((l,i)=>l+" "+fmt(t.bins[i])+"건").join(" · ")}</p>`:""}
      <p>${external(v.explorer,"Explorer 열기")} &nbsp; ${external(v.source,"수록 원자료")} ${v.official?" &nbsp; "+external(v.official[3],"채택 통계"):""}</p>`);
    offset=0;
    $("ed-in-list").value="";
    displayList();
    $("ed-modal").showModal();
    $("ed-modal").scrollTop=0;
  }
  function displayList(){
    const q=norm($("ed-in-list").value);
    selected=currentList.filter(t=>!q||norm(t).includes(q));
    const items=selected.slice(offset,offset+12);
    html("ed-titles",items.length?`<ol start="${offset+1}">${items.map(t=>`<li>${safe(t)}</li>`).join("")}</ol>`:"<p>일치하는 제목이 없습니다.</p>");
    $("ed-titles").scrollTop=0;
    $("ed-page").textContent=`${selected.length?fmt(offset+1)+"–"+fmt(offset+items.length):"0"} / ${fmt(selected.length)}`;
    $("ed-prev").disabled=offset===0;
    $("ed-next").disabled=offset+12>=selected.length;
    $("ed-save").disabled=!selected.length;
  }
  function csv(filename,rows){
    const encode=x=>'"'+String(x??"").replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';
    const file=new Blob(["\ufeff"+rows.map(row=>row.map(encode).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(file); a.download=filename+".csv";
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }
  function exportStats(){
    const cols=["학회","분야","개막일","수록 건수","중복 제외 제목","투고","채택","채택률","소속 수록","DGIST 표기","저자 수록","저자 중앙값","저자 평균","1-2명","3-5명","6-9명","10명 이상","선택 지표","검색 조건","선택 지표 값","집계 범위","Explorer","출처","채택 출처",...topics.map(([l])=>l+" 제목 수")];
    csv("conference-eda-2026",[cols,...chosen.map(v=>{
      const t=v.team,o=v.official;
      return [v.id,fields[v.group],v.day,v.rows,v.count,o?.[0],o?.[1],o?pct(o[1],o[0]):"",v.withAff||"",v.withAff?v.dgist.length:"",t?.n,t?.median,t?.mean,...(t?.bins||["","","",""]),modes[metric],metric==="titles"?[topic,term].filter(Boolean).join(" · "):"",ranked.find(r=>r.v===v)?.n,v.note,v.explorer,v.source,o?.[3],...topics.map(([l])=>matching(v,l).length)];
    })]);
  }
  let toastTimer;
  function toast(s){
    $("ed-toast").textContent=s;
    $("ed-toast").hidden=false;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$("ed-toast").hidden=true,1800);
  }
  function setScope(next,ids=[]){
    if(next===field && custom.join(",")===ids.join(","))return;
    updateURL();
    history.pushState(null,"",location.href);
    field=next;
    custom=ids.length===snapshot.venues.length?[]:ids;
    overview();
  }
  function wirePicker(){
    const picker=$("ed-picker");
    const inputs=[...picker.querySelectorAll('input[type=checkbox]')];
    const current=()=>inputs.filter(e=>e.checked).map(e=>e.value);
    function update(){
      const n=current().length;
      $("ed-picked").textContent=n+"곳 선택";
      $("ed-apply").disabled=!n;
    }
    $("ed-choose").onclick=()=>{
      const ids=field==="all"?custom:chosen.map(v=>v.id);
      inputs.forEach(e=>e.checked=ids.includes(e.value));
      update();
      picker.showModal();
      $("ed-options").scrollTop=0;
    };
    $("ed-options").onchange=update;
    $("ed-cancel").onclick=()=>picker.close();
    $("ed-select-all").onclick=()=>{inputs.forEach(e=>e.checked=true);update();};
    $("ed-select-none").onclick=()=>{inputs.forEach(e=>e.checked=false);update();};
    $("ed-apply").onclick=()=>{
      const ids=current();
      if(!ids.length)return;
      picker.close();
      setScope("all",ids);
    };
    window.addEventListener("popstate",()=>{
      if(page.search===location.search)return;
      for(const dialog of document.querySelectorAll("#eda dialog[open]"))dialog.close();
      clearTimeout(filterTimer);
      readURL();
      $("ed-topic").value=topic;
      $("ed-query").value=term;
      overview();
    });
  }
  function wire(){
    wirePicker();
    $("ed-query").oninput=e=>{
      term=e.target.value.trim();
      clearTimeout(filterTimer);
      filterTimer=setTimeout(ranking,100);
    };
    $("ed-topic").onchange=e=>{topic=e.target.value;ranking();};
    $("ed-reset").onclick=()=>{
      $("ed-query").value=term="";$("ed-topic").value=topic="";
      rankBy="number"; ranking();
    };
    $("ed-export").onclick=()=>{ranking();exportStats();};
    $("ed-share").onclick=async()=>{
      updateURL();
      try{await navigator.clipboard.writeText(location.href);toast("선택 조건을 담은 링크를 복사했습니다.");}
      catch{prompt("링크 복사",location.href);}
    };
    $("ed-in-list").oninput=()=>{offset=0;displayList();};
    $("ed-close").onclick=()=>$("ed-modal").close();
    $("ed-prev").onclick=()=>{offset-=12;displayList();};
    $("ed-next").onclick=()=>{offset+=12;displayList();};
    $("ed-save").onclick=()=>csv(currentVenue.id+"-2026-titles",[["학회","제목"],...selected.map(t=>[currentVenue.id,t])]);
    $("eda").addEventListener("click",e=>{
      const b=e.target.closest("button");
      if(!b)return;
      const d=b.dataset;
      if(d.field||d.group){
        setScope(d.field||(field===d.group?"all":d.group));
      }else if(d.metric){
        metric=d.metric;ranking();
        if(b.classList.contains("ed-dgist"))document.querySelector(".ed-volume").scrollIntoView();
      }else if(d.rank){rankBy=d.rank;ranking();}
      else if(d.month){pickedMonth=+d.month;showMonth(pickedMonth);updateURL();}
      else if(d.family){family=d.family;sortCol="";matrix();}
      else if(d.unit){measure=d.unit;matrix();}
      else if("column" in d){
        const x=$("ed-heat").querySelector(".ed-scroll").scrollLeft;
        sortCol=d.column;matrix();
        $("ed-heat").querySelector(".ed-scroll").scrollLeft=x;
      }
      else if(d.cell)openList(d.cell,"cell",d.label);
      else if(d.all)openList(d.all,"team");
      else if(d.open)openList(d.open,"rank");
    });
  }
  async function getJSON(name){
    const r=await fetch("eda/"+name+".json");
    if(!r.ok)throw Error(r.status);
    return r.json();
  }
  async function init(){
    snapshot=await getJSON("summary");
    readURL();
    layout(); wire();
    $("ed-export").disabled=true;
    overview();
    titleData=await getJSON("titles");
    for(const v of snapshot.venues){
      if(titleData[v.id]?.length!==v.count)throw Error("Data mismatch");
      titleKeys.set(v.id,titleData[v.id].map(norm));
    }
    $("ed-export").disabled=false;
    ranking();
    matrix();
    if(["ed-accept","ed-team","ed-matrix"].includes(jumpTo))$(jumpTo).scrollIntoView();
  }
  init().catch(e=>{
    console.error(e);
    html("eda",'<p class="loading">통계를 불러오지 못했습니다. <a href="?view=eda">새로고침</a> · <a href="./">학회 목록</a></p>');
  });
})();
