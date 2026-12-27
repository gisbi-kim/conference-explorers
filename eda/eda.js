/* Statistics view for the existing APRL conference directory. */
(() => {
  "use strict";
  if (!document.documentElement.classList.contains("eda-mode")) return;
  const $ = id => document.getElementById(id);
  const html = (id, value) => { $(id).innerHTML = value; };
  const fmt = n => n.toLocaleString("en-US", {maximumFractionDigits: 2});
  const pct = (a, b) => b ? (a > 0 && a / b < 0.0005 ? "<0.1%" : (a / b * 100).toFixed(1) + "%") : "—";
  const ratio = (a, b) => b ? 100 * a / b : 0;
  const sum = (rows, fn) => rows.reduce((n, v) => n + fn(v), 0);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const median = values => {
    const a = values.slice().sort((x, y) => x - y);
    return a.length ? (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2 : 0;
  };
  const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
  const norm = t => t.normalize("NFKC").toLowerCase().replace(/[-‐‑‒–—_/]+/g, " ").replace(/\s+/g, " ").trim();
  const external = (url, label) => `<a href="${safe(url)}" target="_blank" rel="noopener">${safe(label)} ↗</a>`;

  const I18N = window.EDA_I18N;
  const getLang = () => window.APRL_LANG ? window.APRL_LANG.get() : (document.documentElement.dataset.lang === "ko" ? "ko" : "en");
  const isKo = () => getLang() === "ko";
  const L = dict => dict[getLang()];
  const tr = (en, ko) => isKo() ? ko : en;
  const topicLabel = key => isKo() ? key : (I18N.topicsEn[key]?.label || key);
  const topicDesc = (key, semDesc) => isKo() ? semDesc.get(key) : (I18N.topicsEn[key]?.desc || semDesc.get(key));
  const venueNote = v => isKo() ? v.note : (I18N.venueNotesEn[v.id] || v.note);
  const officialKind = v => v.official ? (isKo() ? v.official[2] : (I18N.officialKindsEn[v.id] || v.official[2])) : "";
  const fieldName = key => (I18N.fields[getLang()]?.[key]) || key;
  const fields = () => {
    const keys = ["robotics", "control", "mobility", "vision", "graphics", "geospatial", "ml"];
    const dict = I18N.fields[getLang()];
    return Object.fromEntries(keys.map(k => [k, dict[k]]));
  };
  const modes = () => I18N.modes[getLang()];
  const rankModes = () => I18N.rankModes[getLang()];
  const topicFamilies = () => I18N.topicFamilies[getLang()];
  const subviews = () => I18N.subviews[getLang()];
  const unitLabels = () => I18N.unitLabels[getLang()];
  const scaleLabels = () => I18N.scaleLabels[getLang()];
  const pairModes = () => I18N.pairModes[getLang()];
  const venueSorts = () => I18N.venueSorts[getLang()];
  const teamBands = () => I18N.teamBands[getLang()];
  const monthNames = () => I18N.monthNames[getLang()];
  const core = ["ICRA", "IROS", "RSS", "CoRL"];
  const familyOrder = ["ai", "vision", "robot", "control", "space"];
  const familyColors = {
    ai: "#6555c6",
    vision: "#df7740",
    robot: "#2474db",
    control: "#128372",
    space: "#237785",
    kw: "#c25e0a"
  };

  // [family, label, posRegex, negRegexOrNull]
  const topics = [
    // AI·파운데이션 (8)
    ["ai", "LLM", /\b(?:llms?|large language models?|language models?)\b|거대\s?언어\s?모델|언어\s?모델/, null],
    ["ai", "VLM·멀티모달", /\b(?:vlms?|mllms?|lvlms?|vision language models?|multimodal(?:ity)?|multi modal)\b|멀티모달|비전\s?언어/, null],
    ["ai", "추론·CoT", /\b(?:reasoning|chain of thought|cot|deliberative|thinking models?)\b|추론/, null],
    ["ai", "에이전트", /\b(?:agents?|agentic|multi agent)\b|에이전트|다중\s?에이전트/, /\b(?:contrast|chemical|therapeutic|cleaning|anesthetic|anticoagulant|blocking|infectious)\s+agents?\b/],
    ["ai", "강화학습", /\b(?:reinforcement learning|rl|rlhf|rlvr|grpo|ppo|dpo|marl|q learning|actor critic|bandits?)\b|강화\s?학습/, null],
    ["ai", "확산·Flow", /\b(?:diffusion models?|diffusion polic(?:y|ies)|diffusion transformer|latent diffusion|masked diffusion|discrete diffusion|score based|flow matching|rectified flow|diffuser|denoising diffusion|ddpm|ddim)\b|\bdiffusion\b(?!.*(?:\bmri\b|\btensor\b|\breaction\b|\bheat\b|\bthermal\b|\bmolecular\b|\banisotropic\b|\bchemical\b|\bopinion\b))|확산\s?모델/, /\b(?:diffusion mri|diffusion tensor|reaction diffusion|heat diffusion|thermal diffusion|opinion diffusion|anisotropic diffusion|molecular diffusion)\b/],
    ["ai", "AI 정렬·안전·해석", /\b(?:alignment|safety|safe\b|red teaming|jailbreak|hallucinat(?:ion|ions|ing)|interpretability|mechanistic|explainab(?:le|ility)|unlearning|watermark|privacy|differential privacy|adversarial|backdoor|fairness|guardrails?)\b|안전|설명\s?가능|해석\s?가능|프라이버시/, /\b(?:road|traffic|driving|collision|vehicle|pedestrian|control barrier|cbf)\s+safety\b/],
    ["ai", "효율·적응", /\b(?:fine tun(?:e|ing|ed)|post training|lora|low rank|quantiz(?:ation|ed|ing)|pruning|distill(?:ation|ed|ing)|test time|training free|zero shot|few shot|in context|kv cache|token compression|speculative decoding|rag|retrieval augmented)\b|경량화|증류|양자화|파인튜닝/, null],

    // 비전·생성·과학 (8)
    ["vision", "이미지·비디오 생성", /\b(?:image|video|text to|audio to|talking|portrait|story|motion)\s+(?:generation|synthesis|editing|inpainting|animation)\b|\b(?:t2i|t2v|i2v|generative)\b|영상\s?생성|이미지\s?생성/, null],
    ["vision", "비디오 이해", /\b(?:videos?|temporal|egocentric|action recognition|video qa|video understanding|streaming video)\b|비디오|동영상/, null],
    ["vision", "탐지·세그멘테이션", /\b(?:object detection|anomaly detection|change detection|defect detection|3d detection|segmentation|panoptic|instance|semantic|open vocabulary|referring)\b|객체\s?탐지|검출|분할|세그멘테이션/, null],
    ["vision", "자세·깊이·추적", /\b(?:pose estimation|depth estimation|optical flow|scene flow|correspondence|keypoint|visual tracking|object tracking|multi object tracking|pedestrian tracking|vehicle tracking|target tracking|6d pose|monocular depth)\b|자세\s?추정|깊이\s?추정|(?:물체|객체|표적)\s?추적/, null],
    ["vision", "복원·화질개선", /\b(?:super resolution|image restoration|video restoration|deblurring|denoising|dehazing|deraining|low light|inpainting|hdr|relighting|enhancement)\b|초해상도|복원|화질/, null],
    ["vision", "3D·Gaussian", /\b(?:3dgs|4dgs|2dgs|gaussian splat(?:s|ting)?|nerf|neural radiance|(?:3d|neural|surface|scene|object|human|mesh)\s+reconstruction|multi view|novel view|mesh|geometry|point ?clouds?)\b|3차원\s?(?:재구성|복원)|포인트\s?클라우드|점군/, null],
    ["vision", "의료·바이오·과학", /\b(?:medical|clinical|mri|ct\b|pathology|radiology|surgical|surgery|histopathology|ultrasound|retinal|protein|molecular|molecule|drug|genomic|cell|brain|eeg|fmri|climate|weather|material|pde|physics informed)\b|의료|바이오|수술|뇌파/, null],
    ["vision", "시계열·그래프", /\b(?:time series|forecasting|graph neural|gnns?|knowledge graphs?|causal(?:ity)?|tabular|federated learning)\b|시계열|그래프\s?신경망|인과/, null],

    // 로봇·임바디드 (8)
    ["robot", "조작·파지", /\b(?:robot(?:ic)? manipulation|mobile manipulation|dexterous manipulation|bimanual|grasping|grasp|gripper|pick and place|in hand|pre manipulation|object manipulation|articulated object|deformable object|visuomotor|tactile|dexterous hand)\b|\bmanipulation\b(?=.*(?:robot|arm|hand|object|grasp|policy|vla|skill|embodied|pick|place|contact|tactile|bimanual|dexterous|cloth|cable|tabletop|kitchen|teleop|sim2real|sim to real|affordance|trajectory|force|torque|wrist))|파지|양팔\s?로봇|로봇\s?조작|촉각/, /\b(?:image|photo|face|facial|video|data|market|leaderboard|preference|price|capacity|opinion|text|speech|audio|media|attribute|latent|attention|feature|gradient|reward|rank|belief|vote|ballot|gene|molecular|quantum|acoustic|magnetic|micro|cell|optical|light|spin|wave)\s+manipulation\b/],
    ["robot", "VLA·임바디드", /\b(?:vlas?|vision language actions?|embodied|robot foundation|world models?|world modeling|action models?|action chunking)\b|월드\s?모델|임바디드/, null],
    ["robot", "휴머노이드·보행", /\b(?:humanoids?|biped(?:al)?|quadruped(?:al)?|legged|locomotion|whole body|gait|walking robot|exoskeleton)\b|휴머노이드|이족|사족|보행|외골격/, null],
    ["robot", "모방·정책학습", /\b(?:imitation learning|behavior(?:al)? cloning|demonstration|teleoperation|sim to real|sim2real|policy learning|robot polic(?:y|ies)|visuomotor polic(?:y|ies)|skill learning|offline rl)\b|모방\s?학습|원격\s?조작/, null],
    ["robot", "내비게이션·경로", /\b(?:(?:robot|visual|vision language|autonomous|aerial|mobile|crowd|social|indoor|outdoor|goal|object goal|point goal|image goal|semantic|terrain|underwater|lunar|planetary|vln|ego|legged|quadruped|uav|drone|maritime|marine|vessel|ship|street|urban|embodied) navigat(?:e|es|ing|ion|ional)|(?:path|motion|trajectory|route|task and motion|tamp) planning|obstacle avoidance|collision avoidance|autonomous exploration|active exploration|frontier exploration)\b|내비게이션|자율\s?항법|경로\s?계획|궤적\s?계획|장애물\s?회피/, /\b(?:latent|molecular|document|web|gui|knowledge|parameter|loss|optimization|preference|human rights|subspace|information|graph|code|browser|os|desktop)\s+navigat/],
    ["robot", "SLAM·위치추정", /\b(?:slam|simultaneous locali[sz]ation and mapping|visual odometry|lidar odometry|inertial odometry|odometry|vio|lio|loop closure|place recognition|(?:visual|lidar|robot|camera|indoor|outdoor|global|3d|6dof|ego|vehicle|uav|mobile|uwb|gnss|gps|map|cross view|floorplan|monte carlo|re)\s?locali[sz]ation)\b|동시\s?위치\s?추정|위치\s?추정|오도메트리/, /\b(?:tamper|forgery|subcellular|protein|change point|code|fault|defect|anomaly|temporal action|action|sound|source|evidence|capability|unlearning|part|lesion|tumor|watermark|manipulat|deepfake|spatio temporal|moment|query|document)\s+locali[sz]ation\b/],
    ["robot", "드론·특수로봇", /\b(?:uavs?|drones?|quadrotors?|aerial robots?|multirotor|auvs?|underwater|marine|usv|space robot|lunar|mars|rover|orbital|soft robots?|continuum|surgical robot|rescue|disaster|swarm)\b|드론|무인기|수중|우주\s?로봇|소프트\s?로봇|군집/, null],
    ["robot", "HRI·협업로봇", /\b(?:human robot|hri\b|social robot|assistive robot|collaborative robot|cobot|rehabilitation|wearable|prosthe(?:tic|sis)|haptic|shared autonomy|trust in robot)\b|인간\s?로봇|협동\s?로봇|재활|웨어러블|햅틱/, null],

    // 제어·자율주행 (8)
    ["control", "예측·최적제어", /\b(?:model predictive|mpc\b|optimal control|lqr|lqg|trajectory optimization|differential dynamic programming|ddp|pontryagin|hamilton jacobi|receding horizon)\b|예측\s?제어|최적\s?제어/, null],
    ["control", "비선형·강인·적응", /\b(?:nonlinear|sliding mode|adaptive control|robust control|pid\b|impedance control|admittance|backstepping|feedback linearization|passivity|lyapunov|stability|h infinity|fractional order)\b|비선형|슬라이딩\s?모드|적응\s?제어|강인\s?제어|임피던스/, null],
    ["control", "안전제어·CBF", /\b(?:control barrier|cbf\b|safe control|safety filter|reachability|formal verification|stl\b|temporal logic|barrier certificate|invariant set|fault tolerant|fault detection|fault diagnosis)\b|안전\s?제어|고장\s?(?:진단|검출|허용)/, null],
    ["control", "분산·네트워크제어", /\b(?:distributed control|consensus|formation control|event triggered|networked control|cyber physical|multi agent systems?|cooperative control|decentralized|platooning|game theoretic|nash)\b|분산\s?제어|합의|군집\s?제어|편대/, null],
    ["control", "상태추정·시스템식별", /\b(?:state estimation|kalman|ekf|ukf|observer|system identification|parameter estimation|filtering|sensor fusion|(?:multi ?)?sensor fusion|radar (?:camera|lidar)|lidar (?:camera|radar)|camera (?:radar|lidar))\b|상태\s?추정|관측기|칼만|시스템\s?식별|센서\s?융합/, null],
    ["control", "자율주행", /\b(?:autonomous driving|self driving|autonomous vehicles?|automated driving|automated vehicles?|autonomous racing|end to end driving|adas\b|v2x|connected vehicle)\b|자율\s?주행|자율주행/, null],
    ["control", "교통·궤적예측", /\b(?:traffic|signal control|intersection|highway|lane|pedestrian|driving behavior|trajectory prediction|motion prediction|motion forecasting|risk assessment|collision risk|urban mobility)\b|교통|신호\s?제어|궤적\s?예측/, null],
    ["control", "에너지·산업시스템", /\b(?:power grid|microgrid|smart grid|battery|electric vehicle|ev\b|charging|renewable|wind turbine|solar|photovoltaic|hvac|building energy|manufacturing|industrial|digital twins?|process control|supply chain)\b|배터리|전력|에너지|디지털\s?트윈|제조/, null],

    // 공간·그래픽스·XR (8)
    ["space", "LiDAR·포인트클라우드", /\b(?:lidars?|point ?clouds?|laser scanning|als\b|tls\b|mls\b|rgb d|rgbd|depth camera)\b|라이다|포인트\s?클라우드|점군/, null],
    ["space", "원격탐사·위성", /\b(?:remote sensing|earth observation|satellite|hyperspectral|multispectral|sar\b|synthetic aperture radar|aerial imag(?:ery|es?)|land cover|land use|forest|crop|agriculture|wildfire|flood|coastal)\b|원격\s?탐사|위성\s?영상/, null],
    ["space", "사진측량·도시매핑", /\b(?:photogrammetr(?:y|ic|ically)|urban|building|city|gis\b|geospatial|topograph|cartograph|cadastral|heritage|bim\b|3d city|infrastructure|road network|digital elevation|dem\b)\b|사진\s?측량|도시|공간\s?정보/, null],
    ["space", "XR·가상환경", /\b(?:augmented reality|mixed reality|virtual reality|extended reality|xr\b|head mounted|hmd\b|optical see through|video see through|immersive|metaverse|spatial computing|redirected walking|passthrough|hololens|vision pro)\b|\b(?:vr|ar|mr)\b(?=.*(?:immersive|headset|display|interact|walk|avatar|virtual|reality|haptic|gaze|sickness|collaborat|spatial|overlay|glass|cobot|teleop|visualiz|locomotion|embodiment|presence|cybersickness|environment|study|experiment|training|education|user|perception|cognition|navigation|memory|interface|tracking|360|stereoscopic))|(?:가상|증강|혼합|확장)\s?현실/, /\b(?:autoregressive|auto regressive|video restoration|magnetic resonance|mrna|multi robot|mr images?|mr scans?|mr imaging|mri|retrieval augmented|ar video|ar image|ar generation|ar models?|ar edit|faster than ar|visual reasoning)\b/],
    ["space", "렌더링·조명·재질", /\b(?:render(?:ing|ers?)|ray tracing|path tracing|shading|relighting|brdf|material|illumination|lighting|radiance|surfel|differentiable rendering|inverse rendering|monte carlo)\b|렌더링|조명|재질/, null],
    ["space", "애니메이션·아바타", /\b(?:avatars?|human motion|character animation|rigging|skinning|cloth|hair|facial|gaze|hand object|body pose|smpl|digital human|crowd simulation|physics simulation|fluid|elastic|deformable)\b|아바타|애니메이션|인체\s?모션/, null],
    ["space", "시각화·인터랙션", /\b(?:visualiz(?:ation|ing)|user study|interaction|eye tracking|gaze|gesture|touch|interface|usability|ergonomic|accessibility|presence|embodiment|cybersickness|motion sickness)\b|시각화|상호작용|인터페이스/, null],
    ["space", "데이터·벤치마크", /\b(?:benchmarks?|datasets?|surveys?|evaluat(?:ion|ing)|metrics?|reproducib|open source|corpus|leaderboard|empirical study|taxonomy)\b|벤치마크|데이터셋|평가/, null]
  ];

  const topicMap = new Map(topics.map((t, idx) => [t[1], {idx, family: t[0], label: t[1], pos: t[2], neg: t[3]}]));
  const topicLabels = topics.map(t => t[1]);
  const TOPIC_ALIASES = {
    "정렬·안전·해석": "AI 정렬·안전·해석",
    "SLAM": "SLAM·위치추정",
    "LiDAR": "LiDAR·포인트클라우드",
    "위치 추정": "SLAM·위치추정",
    "내비게이션": "내비게이션·경로",
    "경로 계획": "내비게이션·경로",
    "조작": "조작·파지",
    "휴머노이드": "휴머노이드·보행",
    "VLA": "VLA·임바디드",
    "VLM": "VLM·멀티모달",
    "월드 모델": "VLA·임바디드",
    "확산 모델": "확산·Flow",
    "3D 재구성": "3D·Gaussian",
    "Gaussian": "3D·Gaussian",
    "포인트 클라우드": "LiDAR·포인트클라우드",
    "센서 융합": "상태추정·시스템식별",
    "물체 추적": "자세·깊이·추적",
    "원격탐사": "원격탐사·위성",
    "사진측량": "사진측량·도시매핑",
    "XR": "XR·가상환경",
    "렌더링": "렌더링·조명·재질",
    "디지털 트윈": "에너지·산업시스템"
  };
  const topicEnToKey = new Map(Object.entries(I18N.topicsEn).map(([k, v]) => [norm(v.label), k]));
  const resolveTopic = raw => {
    if (!raw) return "";
    if (topicMap.has(raw)) return raw;
    if (TOPIC_ALIASES[raw]) return TOPIC_ALIASES[raw];
    const enMatch = topicEnToKey.get(norm(raw));
    return enMatch || "";
  };

  const PHRASE_STOP = new Set(
    ("a an the of for in on to with and via from by at using based toward towards learning model models neural network networks deep multi self end real time high low large scale efficient fast robust adaptive dynamic online unified generalizable generalized automatic automated improved improving better optimal novel framework method approach system systems analysis study benchmark dataset evaluation survey review under over into through beyond without between within against across about its their our your this that these those are is be can do not no more than how why what when where who which all one two three four five 3d 2d 4d non pre post re sub co de en aware driven guided new open single dual hybrid global local free based 기반 위한 통한 이용한 연구 개발 방법 시스템 모델 학습 분석 설계 평가 및 또는 대해").split(/\s+/)
  );
  const GENERIC_BIGRAMS = new Set([
    "neural network", "deep learning", "machine learning", "case study",
    "real time", "large scale", "end end", "state art", "open source",
    "multi modal", "high resolution", "high fidelity", "low cost",
    "single image", "shot learning", "few shot", "zero shot",
    "test time", "fine tuning", "self supervised", "data driven",
    "real world", "long horizon", "multi view", "multi task"
  ]);
  const KO_PARTICLE_RE = /(?:에서|으로|위한|기반|통한|의|을|를|에|로|와|과|은|는|이|가)$/;
  const stemWord = w => (w.length >= 4 && /^[a-z]/.test(w) && w.endsWith("s") && !/(?:ss|us|is|as)$/.test(w)) ? w.slice(0, -1) : w;

  let activeYear, years, editions;
  const venueLabel = id => {
    const year = editions.get(id);
    return year && year !== years[0] ? `${id} ${year}` : id;
  };
  const rangeText = () => activeYear || [years.at(-1), years[0]].filter((y,i,a) => a.indexOf(y) === i).join("–");
  const availableFields = () => {
    const dict = I18N.fields[getLang()];
    return Object.fromEntries(Object.entries(dict)
      .filter(([key]) => key === "all" || snapshot.venues.some(v => key === "core" ? core.includes(v.id) : key === v.group)));
  };
  let page, params, field, metric, term, topic, rankBy, subview, family, measure, scaleMode, sortCol, sortDir, pickedMonth, custom, customKws, pairMode;
  let trendFamily = "all", showAllTopics = false, venueSort = "size", venueFilter = "";

  function readURL() {
    page = new URL(location.href);
    params = page.searchParams;
    const valid = (key, options, fallback) => options.includes(params.get(key)) ? params.get(key) : fallback;
    const requested = new Set((params.get("venues") || "").split(",").map(s => s.trim().toLowerCase()));
    custom = snapshot.venues.filter(v => requested.has(v.id.toLowerCase())).map(v => v.id);
    field = custom.length ? "all" : valid("field", Object.keys(availableFields()), "all");
    if (custom.length === snapshot.venues.length) custom = [];
    metric = valid("metric", Object.keys(modes()), "titles");
    term = (params.get("q") || "").trim().slice(0, 100);
    topic = resolveTopic(params.get("topic") || "");
    rankBy = valid("rank", ["number", "share"], "number");
    subview = valid("subview", Object.keys(subviews()), "matrix");
    family = valid("family", Object.keys(topicFamilies()), "top");
    measure = valid("unit", Object.keys(unitLabels()), "pct");
    expandNotes = params.get("summaries") === "1";
    scaleMode = valid("scale", Object.keys(scaleLabels()), "col");
    sortDir = valid("dir", ["desc", "asc"], "desc");
    pairMode = valid("pair", Object.keys(pairModes()), "count");
    customKws = [];
    const seenKw = new Set();
    for (const raw of (params.get("kw") || "").split(",")) {
      const cleaned = raw.trim().slice(0, 40);
      const nk = norm(cleaned);
      if (cleaned && nk && !seenKw.has(nk) && customKws.length < 4) {
        seenKw.add(nk);
        customKws.push(cleaned);
      }
    }
    const rawCol = params.get("column") || "";
    if (rawCol === "__cov__" || rawCol === "__name__") sortCol = rawCol;
    else if (rawCol.startsWith("kw:") && customKws.some(k => norm(k) === norm(rawCol.slice(3)))) sortCol = rawCol;
    else sortCol = resolveTopic(rawCol);
    pickedMonth = Number(params.get("month")) || 0;
  }

  const jumpTo = location.hash.slice(1);
  const BATCH_SIZE = 100;
  const DEFAULT_EMB_URL = "https://github.com/gisbi-kim/conference-explorers/releases/download/embeddings-2026-12-27/conference-embeddings-qwen3-4b-fp16.npz";
  const DEFAULT_EMB_06B_URL = "https://github.com/gisbi-kim/conference-explorers/releases/download/embeddings-2026-12-27/conference-embeddings-qwen3-0.6b-fp16.npz";
  let titleData, semanticData = null, linkData = null, linkPromise = null, snapshot, chosen, ranked, selected, currentList, currentVenue, currentIsCross = false, renderedCount = 0, filterTimer;
  const titleKeys = new Map();
  const hits = new Map();
  const venueCovered = new Map();
  const venueTopicCounts = new Map();
  const venueSimilarity = new Map();
  const kwCache = new Map();
  let allTotal = 0;
  let globalTopicTotals = new Int32Array(topics.length);
  let venuePhrases = null;
  let venuePhraseIndices = null;
  let lastScopeKey = "";
  let cachedScopeStats = null;

  const selection = () => snapshot.venues.filter(v =>
    custom.length ? custom.includes(v.id) : field === "all" || (field === "core" ? core.includes(v.id) : v.group === field)
  );
  const month = v => Number(v.day.slice(5, 7));
  const swatch = g => `<i class="dot tone-${g}"></i>`;
  const topicOptions = () => {
    const fams = topicFamilies();
    return familyOrder.map(fk => {
      const items = topics.filter(t => t[0] === fk).map(([, key]) => `<option value="${safe(key)}">${safe(topicLabel(key))}</option>`).join("");
      return `<optgroup label="${safe(fams[fk])}">${items}</optgroup>`;
    }).join("");
  };
  const menu = (id, dict) => Object.entries(dict).map(([v, label]) => `<button type="button" data-${id}="${safe(v)}">${safe(label)}</button>`).join("");
  const mark = (id, val) => document.querySelectorAll(`[data-${id}]`).forEach(b => b.setAttribute("aria-pressed", String(b.dataset[id] === val)));

  const updateURL = () => {
    params.set("view", "eda");
    if (isKo()) params.set("lang", "ko"); else params.delete("lang");
    if (activeYear) params.set("year", activeYear); else params.delete("year");
    if (custom.length) params.set("venues", custom.join(",")); else params.delete("venues");
    page.hash = ["#ed-accept", "#ed-team", "#ed-matrix"].includes(location.hash) ? location.hash : "";
    if (expandNotes) params.set("summaries", "1"); else params.delete("summaries");
    if (pickedMonth) params.set("month", pickedMonth); else params.delete("month");
    if (customKws.length) params.set("kw", customKws.join(",")); else params.delete("kw");
    for (const [k, v, def] of [
      ["field", field, "all"],
      ["metric", metric, "titles"],
      ["q", term, ""],
      ["topic", topic, ""],
      ["rank", rankBy, "number"],
      ["subview", subview, "matrix"],
      ["family", family, "top"],
      ["unit", measure, "pct"],
      ["scale", scaleMode, "col"],
      ["column", sortCol, ""],
      ["dir", sortDir, "desc"],
      ["pair", pairMode, "count"]
    ]) {
      if (v === def) params.delete(k); else params.set(k, v);
    }
    history.replaceState(history.state, "", page);
  };

  const panelTitle = (title, hint) => `<h2>${title}</h2><p class="hint">${hint}</p>`;

  function buildIndex() {
    allTotal = 0;
    globalTopicTotals = new Int32Array(topics.length);
    for (const v of snapshot.venues) {
      const keys = titleKeys.get(v.id);
      const cov = new Uint8Array(v.count);
      const counts = new Int32Array(topics.length);
      allTotal += v.count;
      const semRows = semanticData?.venues?.[v.id];
      if (semRows && semRows.length === v.count) {
        const arrs = Array.from({length: topics.length}, () => []);
        for (let i = 0; i < semRows.length; i++) {
          const list = semRows[i];
          cov[i] = Math.min(255, list.length);
          for (let k = 0; k < list.length; k++) {
            const tid = list[k];
            if (tid >= 0 && tid < topics.length) arrs[tid].push(i);
          }
        }
        for (let ti = 0; ti < topics.length; ti++) {
          hits.set(v.id + "/" + topics[ti][1], arrs[ti]);
          counts[ti] = arrs[ti].length;
          globalTopicTotals[ti] += arrs[ti].length;
        }
      } else {
        for (let ti = 0; ti < topics.length; ti++) {
          const [, label, pos, neg] = topics[ti];
          const arr = [];
          for (let i = 0; i < keys.length; i++) {
            const s = keys[i];
            if (pos.test(s) && (!neg || !neg.test(s))) {
              arr.push(i);
              cov[i] = Math.min(255, cov[i] + 1);
            }
          }
          hits.set(v.id + "/" + label, arr);
          counts[ti] = arr.length;
          globalTopicTotals[ti] += arr.length;
        }
      }
      venueCovered.set(v.id, cov);
      venueTopicCounts.set(v.id, counts);
    }
    // 40-topic cosine similarity within the chosen year range
    const vecs = new Map();
    const norms = new Map();
    for (const v of snapshot.venues) {
      const c = venueTopicCounts.get(v.id);
      const vec = new Float64Array(topics.length);
      let sq = 0;
      for (let ti = 0; ti < topics.length; ti++) {
        const val = v.count ? c[ti] / v.count : 0;
        vec[ti] = val;
        sq += val * val;
      }
      vecs.set(v.id, vec);
      norms.set(v.id, Math.sqrt(sq) || 1);
    }
    for (const v of snapshot.venues) {
      const va = vecs.get(v.id);
      const na = norms.get(v.id);
      const sims = [];
      for (const u of snapshot.venues) {
        if (u.id === v.id) continue;
        const vb = vecs.get(u.id);
        let dot = 0;
        for (let ti = 0; ti < topics.length; ti++) dot += va[ti] * vb[ti];
        sims.push({id: u.id, score: dot / (na * norms.get(u.id))});
      }
      sims.sort((a, b) => b.score - a.score);
      venueSimilarity.set(v.id, sims.slice(0, 3));
    }
  }

  function ensureVenuePhrases() {
    if (venuePhrases) return;
    venuePhrases = new Map();
    venuePhraseIndices = new Map();
    if (snapshot.venues.length < 2) return;
    const globalDf = new Map();
    const venueDf = new Map();
    const surfaceForms = new Map();
    const totalN = allTotal;

    const tokRe = /[a-z][a-z0-9]+|[가-힣]{2,}/g;
    for (const v of snapshot.venues) {
      const keys = titleKeys.get(v.id);
      const vMap = new Map();
      const vIdx = new Map();
      const vSurf = new Map();
      for (let i = 0; i < keys.length; i++) {
        const rawToks = keys[i].match(tokRe) || [];
        const toks = [];
        for (let k = 0; k < rawToks.length; k++) {
          let w = rawToks[k];
          if (/^[가-힣]+$/.test(w)) {
            const stripped = w.replace(KO_PARTICLE_RE, "");
            if (stripped.length >= 2) w = stripped;
          }
          if (w.length >= 2) toks.push(w);
        }
        const seenCanon = new Set();
        for (let k = 0; k + 1 < toks.length; k++) {
          const a = toks[k], b = toks[k + 1];
          if (PHRASE_STOP.has(a) || PHRASE_STOP.has(b)) continue;
          if (/^\d+$/.test(a) || /^\d+$/.test(b)) continue;
          const surf = a + " " + b;
          const canon = stemWord(a) + " " + stemWord(b);
          if (GENERIC_BIGRAMS.has(canon) || GENERIC_BIGRAMS.has(surf)) continue;
          if (seenCanon.has(canon)) continue;
          seenCanon.add(canon);
          vMap.set(canon, (vMap.get(canon) || 0) + 1);
          let arr = vIdx.get(canon);
          if (!arr) { arr = []; vIdx.set(canon, arr); }
          arr.push(i);
          let sf = vSurf.get(canon);
          if (!sf) { sf = new Map(); vSurf.set(canon, sf); }
          sf.set(surf, (sf.get(surf) || 0) + 1);
        }
      }
      for (const [canon, cnt] of vMap.entries()) {
        globalDf.set(canon, (globalDf.get(canon) || 0) + cnt);
      }
      venueDf.set(v.id, vMap);
      venuePhraseIndices.set(v.id, vIdx);
      surfaceForms.set(v.id, vSurf);
    }

    for (const v of snapshot.venues) {
      const Nv = v.count;
      const No = totalN - Nv;
      const vMap = venueDf.get(v.id);
      const vSurf = surfaceForms.get(v.id);
      const minC = Nv < 100 ? 2 : Nv < 500 ? 3 : 5;
      const scored = [];
      for (const [canon, cv] of vMap.entries()) {
        if (cv < minC) continue;
        const co = (globalDf.get(canon) || cv) - cv;
        const pv = (cv + 0.5) / (Nv + 1.0);
        const po = (co + 0.5) / (No + 1.0);
        const lor = Math.log((pv / (1 - pv)) / (po / (1 - po)));
        if (lor <= 0.4) continue;
        const variance = 1 / (cv + 0.5) + 1 / (Nv - cv + 0.5) + 1 / (co + 0.5) + 1 / (No - co + 0.5);
        const z = lor / Math.sqrt(variance);
        // Pick most frequent surface form for display
        let bestSurf = canon, bestCnt = -1;
        for (const [sf, sc] of vSurf.get(canon).entries()) {
          if (sc > bestCnt) { bestCnt = sc; bestSurf = sf; }
        }
        scored.push({canon, label: bestSurf, count: cv, share: ratio(cv, Nv), lor, z});
      }
      scored.sort((a, b) => b.z - a.z);
      venuePhrases.set(v.id, scored.slice(0, 6));
    }
  }

  function intersectSorted(a, b) {
    const out = [];
    let i = 0, j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { out.push(a[i]); i++; j++; }
      else if (a[i] < b[j]) i++;
      else j++;
    }
    return out;
  }

  function kwIndices(vid, rawKw) {
    const nk = norm(rawKw);
    if (!nk) return [];
    const ck = vid + "\0" + nk;
    let res = kwCache.get(ck);
    if (!res) {
      const keys = titleKeys.get(vid);
      res = [];
      for (let i = 0; i < keys.length; i++) {
        if (keys[i].includes(nk)) res.push(i);
      }
      kwCache.set(ck, res);
    }
    return res;
  }

  function computeScopeStats() {
    const key = chosen.map(v => v.id).join(",");
    if (key === lastScopeKey && cachedScopeStats) return cachedScopeStats;
    const T = topics.length;
    const totalTitles = sum(chosen, v => v.count);
    let totalCovered = 0, totalMulti = 0;
    const topicTotals = new Int32Array(T);
    const pairCounts = new Int32Array(T * T);
    const pairVenueMax = new Array(T * T).fill(null); // [vid, count]
    const perVenueCov = new Map();

    for (const v of chosen) {
      const cov = venueCovered.get(v.id);
      const vc = venueTopicCounts.get(v.id);
      let vCov = 0, vMulti = 0;
      for (let i = 0; i < cov.length; i++) {
        if (cov[i] >= 1) vCov++;
        if (cov[i] >= 2) vMulti++;
      }
      totalCovered += vCov;
      totalMulti += vMulti;
      perVenueCov.set(v.id, {covered: vCov, multi: vMulti, unclass: v.count - vCov, pct: v.count ? vCov / v.count : 0});
      for (let ti = 0; ti < T; ti++) topicTotals[ti] += vc[ti];

      // Build title -> matched topics list for fast exact pair counts
      const titleTopics = Array.from({length: v.count}, () => []);
      for (let ti = 0; ti < T; ti++) {
        const arr = hits.get(v.id + "/" + topics[ti][1]);
        for (let k = 0; k < arr.length; k++) titleTopics[arr[k]].push(ti);
      }
      const vPairs = new Map();
      for (let i = 0; i < titleTopics.length; i++) {
        const list = titleTopics[i];
        if (list.length < 2) continue;
        for (let a = 0; a < list.length; a++) {
          for (let b = a + 1; b < list.length; b++) {
            const code = list[a] * T + list[b];
            pairCounts[code]++;
            vPairs.set(code, (vPairs.get(code) || 0) + 1);
          }
        }
      }
      for (const [code, cnt] of vPairs.entries()) {
        const prev = pairVenueMax[code];
        if (!prev || cnt > prev[1]) pairVenueMax[code] = [v.id, cnt];
      }
    }

    // Topic ranking with top 2 venues by share
    const topicRank = [];
    for (let ti = 0; ti < T; ti++) {
      const cnt = topicTotals[ti];
      const byShare = chosen.map(v => {
        const vn = venueTopicCounts.get(v.id)[ti];
        return {id: v.id, n: vn, share: v.count ? vn / v.count : 0};
      }).filter(x => x.n > 0);
      const minForTop = totalTitles > 2000 ? 3 : 1;
      const qualified = byShare.filter(x => x.n >= minForTop);
      const topList = (qualified.length ? qualified : byShare).sort((a, b) => b.share - a.share || b.n - a.n).slice(0, 2);
      topicRank.push({idx: ti, family: topics[ti][0], label: topics[ti][1], count: cnt, share: totalTitles ? cnt / totalTitles : 0, topVenues: topList});
    }
    topicRank.sort((a, b) => b.count - a.count || a.idx - b.idx);

    // Pair list
    const minPair = Math.max(2, Math.min(5, Math.round(totalTitles * 0.0005)));
    const pairs = [];
    for (let a = 0; a < T; a++) {
      for (let b = a + 1; b < T; b++) {
        const code = a * T + b;
        const cnt = pairCounts[code];
        if (cnt < 2) continue;
        const expected = totalTitles ? (topicTotals[a] * topicTotals[b]) / totalTitles : 0;
        const lift = expected > 0 ? cnt / expected : 0;
        pairs.push({
          a, b, labelA: topics[a][1], labelB: topics[b][1],
          count: cnt, lift, qualifiedLift: cnt >= minPair,
          topVenue: pairVenueMax[code]
        });
      }
    }

    // Highest lift venue·topic (for insight strip)
    const baseCounts = chosen.length >= 2 ? topicTotals : globalTopicTotals;
    const baseTotal = chosen.length >= 2 ? totalTitles : allTotal;
    const minLiftN = totalTitles >= 1500 ? 5 : 2;
    let bestSpec = null;
    for (const v of chosen) {
      const vc = venueTopicCounts.get(v.id);
      for (let ti = 0; ti < T; ti++) {
        const vn = vc[ti];
        if (vn < minLiftN || !baseCounts[ti]) continue;
        const bShare = baseCounts[ti] / baseTotal;
        const vShare = vn / v.count;
        const lift = vShare / bShare;
        if (!bestSpec || lift > bestSpec.lift || (lift === bestSpec.lift && vn > bestSpec.n)) {
          bestSpec = {vid: v.id, label: topics[ti][1], n: vn, denom: v.count, lift};
        }
      }
    }
    if (!bestSpec) {
      for (const v of chosen) {
        const vc = venueTopicCounts.get(v.id);
        for (let ti = 0; ti < T; ti++) {
          const vn = vc[ti];
          if (vn < 1 || !baseCounts[ti]) continue;
          const lift = (vn / v.count) / (baseCounts[ti] / baseTotal);
          if (!bestSpec || lift > bestSpec.lift) {
            bestSpec = {vid: v.id, label: topics[ti][1], n: vn, denom: v.count, lift};
          }
        }
      }
    }

    lastScopeKey = key;
    cachedScopeStats = {
      totalTitles, totalCovered, totalMulti,
      topicTotals, baseCounts, baseTotal,
      perVenueCov, topicRank, pairs, bestSpec, minPair
    };
    return cachedScopeStats;
  }

  function layout() {
    const listUrl = new URL("./", location.href);
    if (activeYear) listUrl.searchParams.set("year", activeYear);
    if (isKo()) listUrl.searchParams.set("lang", "ko");
    listUrl.hash = "explorers";
    $("list-link").href = listUrl.href;
    $("list-link").removeAttribute("aria-current");
    $("eda-link").setAttribute("aria-current", "page");
    $("eda").lang = getLang();
    const emb = semanticData?.embeddings;
    const embUrl = emb?.url || DEFAULT_EMB_URL;
    const embSize = emb?.sizeMB ? `${emb.sizeMB} MB` : "231.2 MB";
    const embDim = emb?.dim || 2560;
    const embTitle = tr(
      `Qwen3-Embedding-4B title embeddings (.npz · ${fmt(embDim)}-dim float16 · ${embSize})`,
      `Qwen3-Embedding-4B 제목 임베딩 (.npz · ${fmt(embDim)}차원 float16 · ${embSize})`
    );
    html("eda", `
      <div class="ed-head">
        <div><div class="ed-kicker">APRL &nbsp;/&nbsp; CONFERENCE DATA &nbsp;·&nbsp; ${rangeText()}</div>
        <h1>${tr('Conference <span class="spectrum">paper statistics</span>', '학회별 <span class="spectrum">논문 통계</span>')}</h1></div>
        <div class="ed-controls"><small>${tr(`As of ${snapshot.asOf}`, `${snapshot.asOf} 기준`)}</small><button id="ed-share">${tr("Copy link", "링크 복사")}</button><a id="ed-emb-btn" class="ed-dl-btn" href="${safe(embUrl)}" target="_blank" rel="noopener" title="${safe(embTitle)}">${tr("Embeddings ↓", "임베딩 ↓")}</a><button id="ed-export">CSV ↓</button></div>
      </div>
      <div class="ed-flex ed-filters" aria-label="${tr("Conference year and field filters", "개최 연도와 분야 필터")}">
        <select id="ed-year" aria-label="${tr("Conference year", "개최 연도")}">
          <option value="">${tr("All years", "전체 연도")}</option>
          ${years.map(y => `<option value="${y}" ${y === activeYear ? "selected" : ""}>${tr(y, y + "년")}</option>`).join("")}
        </select>
        ${menu("field", availableFields())}
        <button id="ed-choose" aria-haspopup="dialog" aria-controls="ed-picker">${tr("Select venues ＋", "학회 직접 선택 ＋")}</button>
      </div>
      <div id="ed-kpis" class="ed-kpis" aria-live="polite"></div>
      <div class="ed-overview">
        <section class="ed-panel ed-volume">
          <div class="ed-flex between"><h2>${tr("Venue scale", "학회별 규모")}</h2><div class="ed-seg">${menu("metric", modes())}</div></div>
          <p class="hint" id="ed-scope"></p>
          <div class="ed-search" id="ed-search">
            <select id="ed-topic" aria-label="${tr("Title topic", "제목 주제")}"><option value="">${tr("All topics (40)", "전체 주제 (40개)")}</option>${topicOptions()}</select>
            <input type="search" id="ed-query" maxlength="100" aria-label="${tr("Search paper titles", "논문 제목 검색")}" placeholder="${tr("Search titles · e.g. point cloud", "제목 검색 · 예: point cloud")}">
            <button id="ed-reset">${tr("Reset", "초기화")}</button>
          </div>
          <div class="ed-flex between" id="ed-ranking-head"><strong id="ed-total"></strong><div class="ed-seg" id="ed-rank">${menu("rank", rankModes())}</div></div>
          <div id="ed-bars"></div>
          <p id="ed-finding" class="ed-finding"></p>
        </section>
        <div class="ed-side">
          <section class="ed-panel">${panelTitle(tr("By field", "분야별 분포"), tr("Deduplicated titles indexed in each Explorer · one primary field per venue", "Explorer에 수록된 제목 수 · 학회당 한 분야로 분류"))}
            <div id="ed-groups"></div>
          </section>
          <section class="ed-panel">${panelTitle(tr("Peak months", "학회가 몰리는 달"), tr("Conferences by opening month · select a month to view venues.", "개막일 기준 학회 수 · 월을 선택하면 학회가 보입니다."))}
            <div id="ed-months"></div><div id="ed-dates"></div>
          </section>
          <section class="ed-panel">${panelTitle(tr("Counting notes", "집계 기준"), tr("Publicly available programme scopes vary by conference.", "학회별로 공개하는 자료의 범위가 다릅니다."))}
            <div id="ed-method"></div>
            <div class="jump"><a href="#ed-matrix">${tr("Topics ↓", "연구 주제 ↓")}</a><a href="#ed-accept">${tr("Acceptance ↓", "채택률 ↓")}</a><a href="#ed-team">${tr("Authors ↓", "저자 수 ↓")}</a></div>
          </section>
        </div>
      </div>
      <section class="ed-panel" id="ed-matrix">
        <div class="ed-flex between ed-topic-head">
          <div>
            <h2>${tr("Research topics from titles", "제목에서 살펴본 연구 주제")}</h2>
            <p class="hint ed-tight-hint">${tr("Semantic classification with <b>Qwen3-Embedding-4B</b> embeddings (5 groups · 40 topics, up to 3 per paper) using multi-prototype similarity and contrastive confounder filtering.", "<b>Qwen3-Embedding-4B</b> 임베딩 기반 의미 분류(5개 분야 · 40개 주제, 논문당 최대 3개)입니다. 키워드 단순 매칭 대신 다중 프로토타입 유사도와 동음이의어 대조 제외를 적용합니다.")}</p>
          </div>
          <div class="ed-seg" role="tablist" aria-label="${tr("Research topic analysis views", "연구 주제 분석 보기")}">${menu("subview", subviews())}</div>
        </div>
        <div id="ed-topic-summary" class="ed-topic-summary"></div>
        <div id="ed-subview-body"><p>${tr("Loading semantic topic tags…", "제목별 의미 주제를 불러오는 중…")}</p></div>
        <details id="ed-taxonomy-details"><summary>${tr("40-topic taxonomy &amp; methodology", "주제 분류(40개)와 계산 방법")}</summary>
          <div id="ed-taxonomy-body"></div>
        </details>
      </section>
      <div class="ed-pair">
        <section id="ed-accept" class="ed-panel">${panelTitle(tr("Submissions &amp; acceptances", "투고와 채택"), tr("Only venues with both verified counts are shown. Rate = accepted ÷ submitted.", "두 수치가 모두 확인된 학회만 표시합니다. 채택률은 채택 수를 투고 수로 나눠 계산했습니다."))}
          <div id="ed-rates"></div>
        </section>
        <section id="ed-team" class="ed-panel">${panelTitle(tr("Authors per paper", "논문 한 편의 저자 수"), tr("Median author count and bucket distribution per title. Presenter-only venues are excluded.", "제목별 저자 수 중앙값과 구간별 비중입니다. 발표자만 적힌 학회는 제외했습니다."))}
          <div class="team-legend">${teamBands().map((l, i) => `<span><i class="dot band${i}"></i>${l}</span>`).join("")}</div>
          <div id="ed-teams"></div>
        </section>
      </div>
      <section class="ed-panel"><h2>${tr("Sources &amp; coverage", "자료와 출처")}</h2><p class="hint">${tr("Counting details for the selected venues. Title search only applies to the scale chart above.", "선택한 학회의 집계 내역입니다. 제목 검색은 위의 규모 차트에만 적용됩니다.")}</p>
        <div id="ed-sources"></div>
        <p class="hint">${external("https://github.com/gisbi-kim/conference-explorers/tree/master/eda", tr("Data pipeline & limitations", "데이터 생성 방식과 한계"))} · <a id="ed-emb-footer" href="${safe(embUrl)}" target="_blank" rel="noopener">${tr("Qwen3-4B embeddings (.npz) ↓", "Qwen3-4B 임베딩 (.npz) ↓")}</a> · <a id="ed-emb-footer-06b" href="${safe(DEFAULT_EMB_06B_URL)}" target="_blank" rel="noopener">${tr("Qwen3-0.6B embeddings (.npz) ↓", "Qwen3-0.6B 임베딩 (.npz) ↓")}</a> · <a href="eda/topics.json" download="topics.json">${tr("Topic JSON ↓", "주제 분류 JSON ↓")}</a> · ${external("neurips2026/DATA_LICENSE.txt", tr("NeurIPS data license", "NeurIPS 데이터 라이선스"))}</p>
      </section>
      <dialog id="ed-modal" aria-labelledby="ed-dialog-title">
        <div class="ed-flex between"><h2 id="ed-dialog-title"></h2><button id="ed-close" aria-label="${tr("Close", "닫기")}">${tr("Close ×", "닫기 ×")}</button></div>
        <div id="ed-detail"></div>
        <div class="ed-search"><input type="search" id="ed-in-list" placeholder="${tr("Filter titles in this list", "목록 안에서 제목 검색")}" aria-label="${tr("Filter titles in this list", "목록 안에서 제목 검색")}"><button id="ed-save">${tr("Titles CSV ↓", "제목 CSV ↓")}</button></div>
        <div id="ed-titles"></div>
        <div class="ed-flex between ed-modal-foot">
          <span id="ed-page" aria-live="polite"></span>
          <button type="button" id="ed-top" hidden>${tr("Back to top ↑", "맨 위로 ↑")}</button>
        </div>
      </dialog>
      <dialog id="ed-picker" aria-labelledby="ed-picker-title">
        <div class="ed-flex between"><h2 id="ed-picker-title">${tr("Choose venues to compare", "비교할 학회 선택")}</h2><button id="ed-cancel" autofocus>${tr("Cancel", "취소")}</button></div>
        <p class="hint">${tr("Pick any combination across fields. Numbers show deduplicated titles per venue.", "분야와 관계없이 선택할 수 있습니다. 숫자는 학회별로 중복을 제외한 제목 수입니다.")}</p>
        <div class="ed-flex ed-picker-actions">
          <button id="ed-select-all">${tr("Select all", "전체 선택")}</button><button id="ed-select-none">${tr("Clear all", "선택 해제")}</button>
        </div>
        <div id="ed-options">
          ${snapshot.venues.map(v => `<label><input type="checkbox" value="${safe(v.id)}"><span>${safe(venueLabel(v.id))}</span><small>${fmt(v.count)}</small></label>`).join("")}
        </div>
        <div class="ed-flex between"><strong id="ed-picked" role="status"></strong><button id="ed-apply">${tr("View stats", "통계 보기")}</button></div>
      </dialog>
      <div id="ed-preview" class="ed-note" aria-hidden="true" hidden></div>
      <div id="ed-toast" hidden role="status"></div>
    `);
    $("ed-topic").value = topic;
    $("ed-query").value = term;
  }

  function overview() {
    chosen = selection().sort((a, b) => b.count - a.count);
    const n = sum(chosen, v => v.count);
    const leading = chosen.slice(0, 3);
    const dg = chosen.filter(v => v.withAff);
    const metrics = [
      [tr("Selected venues", "선택 학회"), fmt(chosen.length), tr(`of ${snapshot.venues.length} ${activeYear ? `in ${activeYear}` : "total"}`, `${activeYear ? activeYear + "년 " : "전체 "}${snapshot.venues.length}개 학회 중`)],
      [tr("Unique titles (sum)", "학회별 제목 수 합계"), fmt(n), tr("Deduplicated within each venue", "같은 학회 안에서 중복 제외")],
      [tr("Median per venue", "학회당 중앙값"), fmt(median(chosen.map(v => v.count))), tr(`Mean ${fmt(Math.round(n / chosen.length))}`, `평균 ${fmt(Math.round(n / chosen.length))}건`)],
      [chosen.length > 3 ? tr("Top 3 share", "규모 상위 3곳 비중") : tr("Largest venue share", "가장 큰 학회 비중"), pct(chosen.length > 3 ? sum(leading, v => v.count) : chosen[0].count, n), chosen.length > 3 ? leading.map(v => venueLabel(v.id)).join(" · ") : venueLabel(chosen[0].id)]
    ];
    html("ed-kpis", metrics.map(([label, num, sub]) => `<div><span>${label}</span><b>${num}</b><small>${sub}</small></div>`).join(""));
    const fieldDict = fields();
    const groups = Object.entries(fieldDict).map(([g, label]) => {
      const list = chosen.filter(v => v.group === g);
      return {g, label, n: list.length, count: sum(list, v => v.count)};
    }).filter(a => a.n).sort((a, b) => b.count - a.count);
    html("ed-groups", `<div class="ed-stack">${groups.map(g => `<div class="tone-${g.g}" style="width:${ratio(g.count, n)}%" title="${safe(g.label)} ${pct(g.count, n)}"></div>`).join("")}</div>` +
      groups.map(g => `<button class="ed-gline" data-group="${g.g}"><span>${swatch(g.g)}${safe(g.label)} <small>${tr(g.n + (g.n === 1 ? " venue" : " venues"), g.n + "곳")}</small></span><b>${fmt(g.count)}</b><span>${pct(g.count, n)}</span></button>`).join(""));
    const months = Array.from({length: 12}, (_, i) => chosen.filter(v => month(v) === i + 1).length);
    const max = Math.max(...months);
    const mNames = monthNames();
    html("ed-months", months.map((c, i) => `<button data-month="${i + 1}" ${c ? "" : "disabled"} aria-label="${safe(tr(`${mNames[i]} · ${c} ${c === 1 ? "venue" : "venues"}`, `${mNames[i]} · ${c}개 학회`))}"><span>${c || ""}</span><i style="height:${c / max * 84}px"></i><small>${i + 1}</small></button>`).join(""));
    if (!months[pickedMonth - 1]) pickedMonth = 0;
    showMonth(pickedMonth || months.indexOf(max) + 1);
    const ratesKnown = chosen.filter(v => v.official).length;
    const totalRows = sum(chosen, v => v.rows);
    html("ed-method", `<p>${tr(`Out of <b>${fmt(totalRows)} rows</b>, ${fmt(totalRows - n)} duplicate titles within the same venue were merged. Some listings also include invited talks, workshops, or videos.`, `<b>${fmt(totalRows)}건</b> 중 같은 학회에서 반복된 제목 ${fmt(totalRows - n)}건을 한 번씩만 셌습니다. 초청 발표·워크숍·영상도 일부 목록에 포함됩니다.`)}</p>
      <p>${ratesKnown ? tr(`Verified submission and acceptance counts are available for ${ratesKnown} ${ratesKnown === 1 ? "venue" : "venues"}. Rates are shown only when both numbers are verified.`, `${ratesKnown}곳은 공개된 투고 수와 채택 수를 확인했습니다. 채택률은 두 수치가 모두 있는 경우에만 표시합니다.`) : tr("No venues in this selection have both verified submission and acceptance counts. Rates are shown only when both numbers are verified.", "이 범위에서는 공개된 투고 수와 채택 수를 함께 확인할 수 없습니다. 채택률은 두 수치가 모두 있는 경우에만 표시합니다.")}</p>
      ${dg.length ? `<button data-metric="dgist" class="ed-dgist">${tr(`View ${fmt(sum(dg, v => v.dgist.length))} DGIST-affiliated titles →`, `DGIST 소속 표기 ${fmt(sum(dg, v => v.dgist.length))}건 보기 →`)}</button>` : `<p>${tr("No public affiliation data in this selection.", "선택한 학회에 공개된 소속 정보가 없습니다.")}</p>`}`);
    mark("field", custom.length ? "custom" : field);
    $("ed-choose").hidden = snapshot.venues.length < 2;
    $("ed-choose").setAttribute("aria-pressed", String(!!custom.length));
    $("ed-choose").textContent = custom.length ? tr(`Custom (${custom.length}) · Edit`, `직접 선택 ${custom.length}곳 · 변경`) : tr("Select venues ＋", "학회 직접 선택 ＋");
    ranking();
    rates();
    teams();
    sources();
    matrix();
  }

  function showMonth(m) {
    mark("month", String(m));
    html("ed-dates", chosen.filter(v => month(v) === m).sort((a, b) => a.day.localeCompare(b.day)).map(v =>
      `<a href="${safe(v.explorer)}"><b>${(activeYear ? v.day.slice(5) : v.day).replaceAll("-", "/")}</b> ${v.id} ↗</a>`).join(""));
  }

  function matching(v, category = "", query = "") {
    if (!titleData) return [];
    const q = norm(query);
    if (!category) {
      const keys = titleKeys.get(v.id);
      if (!q) return Array.from({length: keys.length}, (_, i) => i);
      const out = [];
      for (let i = 0; i < keys.length; i++) if (keys[i].includes(q)) out.push(i);
      return out;
    }
    const resolved = resolveTopic(category);
    const indexes = hits.get(v.id + "/" + resolved) || [];
    if (!q) return indexes;
    const keys = titleKeys.get(v.id);
    return indexes.filter(i => keys[i].includes(q));
  }

  function ranking() {
    const searching = metric === "titles" && !!(topic || term);
    const relative = searching || metric === "dgist";
    const filtered = chosen.filter(v => metric === "official" ? v.official : metric === "dgist" ? v.withAff : true);
    const total = sum(filtered, v => metric === "dgist" ? v.withAff : v.count);
    const byShare = relative && rankBy === "share";
    mark("metric", metric); mark("rank", rankBy);
    $("ed-search").hidden = metric !== "titles";
    $("ed-rank").hidden = !relative;
    $("ed-scope").textContent = isKo() ? {
      titles: "학회 안에서 중복을 제거한 논문·발표 제목입니다. 막대를 누르면 목록이 열립니다.",
      rows: "Explorer별 수록 건수입니다. 같은 논문을 여러 세션에서 발표한 경우 중복될 수 있습니다.",
      official: "투고·채택 수가 확인된 학회만 비교합니다. 막대를 누르면 통계 출처가 열립니다.",
      dgist: "DGIST·대구경북과학기술원·영문 정식 명칭이 소속에 나온 제목입니다. 분모는 소속이 있는 제목 수입니다. iSpaRo는 발표자 기준입니다."
    }[metric] : {
      titles: "Deduplicated paper/talk titles per venue. Click any bar to browse the titles.",
      rows: "Total rows listed in each Explorer. A paper presented across multiple sessions may appear more than once.",
      official: "Compares venues with verified submission and acceptance counts. Click a bar to open the official source.",
      dgist: "Titles with DGIST affiliation aliases. Denominator is titles with affiliation metadata (presenter-only for iSpaRo)."
    }[metric];
    ranked = filtered.map(v => {
      const n = metric === "official" ? v.official[1] : metric === "rows" ? v.rows : metric === "dgist" ? v.dgist.length :
        searching ? matching(v, topic, term).length : v.count;
      const denom = metric === "dgist" ? v.withAff : v.count;
      return {v, n, denom, x: byShare ? n / denom : n};
    }).sort((a, b) => b.x - a.x || b.n - a.n || b.v.count - a.v.count);
    document.querySelector(".ed-overview").classList.toggle("compact", ranked.length < 13);
    const found = sum(ranked, r => r.n);
    const peak = ranked[0]?.x || 1;
    const waiting = searching && !titleData;
    $("ed-total").textContent = waiting ? tr("Loading titles…", "제목을 불러오는 중…") : relative ?
      tr(`${fmt(found)} / ${fmt(total)} · ${pct(found, total)}`, `${fmt(found)} / ${fmt(total)}건 · ${pct(found, total)}`) :
      tr(`${ranked.length} ${ranked.length === 1 ? "venue" : "venues"} · ${fmt(found)} ${metric === "official" ? "papers" : "entries"}`, `${ranked.length}개 학회 · ${fmt(found)}${metric === "official" ? "편" : "건"}`);
    html("ed-bars", !ranked.length ? `<p>${tr("No public data in this selection.", "이 범위에 공개된 자료가 없습니다.")}</p>` : waiting ? "" :
      ranked.map(({v, n, denom, x}, i) => {
        const text = `<small>${i + 1}</small><b>${venueLabel(v.id)}</b><span class="ed-track"><i class="tone-${v.group}" style="width:${x / peak * 100}%"></i></span><strong>${fmt(n)}</strong>${relative ? `<span>${pct(n, denom)}</span>` : ""}`;
        const base = `class="ed-bar ${relative ? "relative" : ""}" title="${v.id} · ${fmt(n)}${relative ? " / " + fmt(denom) : ""}"`;
        return metric === "official" ? `<a ${base} href="${safe(v.official[3])}" target="_blank" rel="noopener">${text}</a>` :
          `<button ${base} data-open="${v.id}" ${!titleData || !n ? "disabled" : ""}>${text}</button>`;
      }).join(""));
    let note = "";
    if (waiting) note = tr("Preparing searchable title index…", "검색용 제목을 준비하고 있습니다.");
    else if (!ranked.length) note = tr("No data for this metric in the selected venues.", "선택한 학회에는 이 지표의 자료가 없습니다.");
    else if (!found) note = relative ? tr("No matching titles. Try a different topic or search query.", "일치하는 제목이 없습니다. 분야나 검색어를 바꿔 보세요.") : tr("No countable records in this field.", "이 분야에는 집계 가능한 자료가 없습니다.");
    else if (relative && ranked.length === 1) {
      note = tr(`${fmt(found)} of ${fmt(ranked[0].denom)} titles match in ${ranked[0].v.id}.`, `${ranked[0].v.id}에서 ${fmt(ranked[0].denom)}건 중 ${fmt(found)}건이 일치합니다.`);
    } else if (relative) {
      const number = [...ranked].sort((a, b) => b.n - a.n)[0];
      const share = [...ranked].sort((a, b) => b.n / b.denom - a.n / a.denom)[0];
      note = tr(
        `Most matches: <b>${venueLabel(number.v.id)} (${fmt(number.n)})</b> · Highest share: <b>${venueLabel(share.v.id)} ${pct(share.n, share.denom)}</b> (${share.n}/${fmt(share.denom)}).${metric === "dgist" ? " Venues without affiliation data are excluded." : ""}`,
        `건수 최다 <b>${venueLabel(number.v.id)} ${fmt(number.n)}건</b> · 비중 최고 <b>${venueLabel(share.v.id)} ${pct(share.n, share.denom)}</b> (${share.n}/${fmt(share.denom)}).${metric === "dgist" ? " 소속 자료가 없는 학회는 제외했습니다." : ""}`
      );
    } else if (metric === "rows") {
      note = tr(`<b>${fmt(found - total)}</b> listed entries are duplicates within the same venue. Click a bar to inspect deduplicated titles.`, `같은 학회 안에서 중복된 수록 항목은 <b>${fmt(found - total)}건</b>입니다. 막대에서 중복을 합친 제목 목록을 확인할 수 있습니다.`);
    } else if (metric === "official") {
      note = tr("Submission denominators vary by venue (valid, regular, main track, etc.). See the table below for details.", "학회마다 유효 투고, 일반 투고, 메인 트랙 등 집계 범위가 다릅니다. 아래 표에서 분모를 확인하세요.");
    } else if (ranked.length === 1) {
      note = safe(venueNote(ranked[0].v));
    } else {
      const mid = median(ranked.map(r => r.n));
      note = tr(
        `<b>${venueLabel(ranked[0].v.id)}</b> indexes <b>${(ranked[0].n / mid).toFixed(1)}×</b> the median venue size in this selection. Compare topics by share and lift below.`,
        `<b>${venueLabel(ranked[0].v.id)}</b>의 수록 제목 수는 선택한 학회 중앙값의 <b>${(ranked[0].n / mid).toFixed(1)}배</b>입니다. 연구 주제는 학회 내 비중·특화도로도 비교해 보세요.`
      );
    }
    html("ed-finding", note);
    updateURL();
  }

  function rates() {
    const rows = chosen.filter(v => v.official).sort((a, b) => b.official[1] / b.official[0] - a.official[1] / a.official[0]);
    html("ed-rates", rows.length ? `<table><thead><tr><th>${tr("Venue &amp; source", "학회·출처")}</th><th>${tr("Submitted", "투고")}</th><th>${tr("Accepted", "채택")}</th><th>${tr("Rate", "채택률")}</th></tr></thead>
      <tbody>${rows.map(v => {
        const [sub, acc, , link] = v.official;
        return `<tr><th>${external(link, venueLabel(v.id))}<small>${safe(officialKind(v))}</small></th><td>${fmt(sub)}</td><td>${fmt(acc)}</td><td class="ed-rate"><b>${pct(acc, sub)}</b><div class="ed-track"><i class="tone-${v.group}" style="width:${ratio(acc, sub)}%"></i></div></td></tr>`;
      }).join("")}</tbody></table><p class="hint">${tr("Title search does not filter acceptance rates. Figures may differ slightly from official rounded percentages.", "채택률 집계에는 제목 검색을 적용하지 않습니다. 반올림 방식에 따라 학회 발표 비율과 소수점 차이가 날 수 있습니다.")}</p>` : `<p>${tr("No venues with both submission and acceptance counts in this selection.", "투고·채택 수를 함께 확인한 학회가 없습니다.")}</p>`);
  }

  function teams() {
    const rows = chosen.filter(v => v.team).sort((a, b) => b.team.median - a.team.median || b.team.mean - a.team.mean);
    html("ed-teams", rows.length ? rows.map(v => {
      const t = v.team;
      const detail = t.bins.map(n => fmt(n)).join(" / ");
      return `<button class="ed-team-row" data-all="${v.id}" title="${safe(tr(`${v.id} · ${detail} papers · mean ${t.mean} authors`, `${v.id} · ${detail}건 · 평균 ${t.mean}명`))}">
        <b>${venueLabel(v.id)}</b><span class="ed-stack">${t.bins.map((n, i) => `<i class="band${i}" style="width:${ratio(n, t.n)}%"></i>`).join("")}</span><span>${tr(String(t.median), t.median + "명")}</span></button>`;
    }).join("") + `<p class='hint'>${tr("Click any row to view author-count buckets and mean.", "행을 선택하면 저자 수 구간별 건수와 평균을 볼 수 있습니다.")}</p>` : `<p>${tr("No comparable author lists in this selection.", "이 분야는 비교 가능한 저자 목록이 없습니다.")}</p>`);
  }

  function sources() {
    html("ed-sources", chosen.map(v => `<details><summary>${swatch(v.group)}${venueLabel(v.id)} · ${tr(`${fmt(v.rows)} rows · ${fmt(v.count)} titles`, `수록 ${fmt(v.rows)}건 · 제목 ${fmt(v.count)}개`)}</summary>
      <p>${safe(venueNote(v))} ${v.withAff ? tr(`${fmt(v.dgist.length)} DGIST matches out of ${fmt(v.withAff)} titles with affiliation data.`, `소속 표기가 있는 제목 ${fmt(v.withAff)}개 중 DGIST ${fmt(v.dgist.length)}개.`) : tr("No affiliation metadata.", "소속 자료 없음.")}</p>
      <p>${external(v.explorer, "Explorer")} &nbsp; ${external(v.source, tr("Source data", "수록 원자료"))} ${v.official ? " &nbsp; " + external(v.official[3], tr("Acceptance stats", "채택 통계")) : ""}</p></details>`).join(""));
  }

  function renderInsightStrip(stats) {
    const top = stats.topicRank[0];
    const topPair = [...stats.pairs].sort((a, b) => b.count - a.count || b.lift - a.lift)[0];
    const spec = snapshot.venues.length > 1 ? stats.bestSpec : null;
    html("ed-topic-summary", `
      <div class="ed-insight-card">
        <span class="ed-ins-label">${tr("Topic coverage", "주제 분류율")}</span>
        <b class="ed-ins-value">${pct(stats.totalCovered, stats.totalTitles)}</b>
        <small>${tr(`${fmt(stats.totalCovered)} / ${fmt(stats.totalTitles)} · Multi-topic ${pct(stats.totalMulti, stats.totalTitles)}`, `${fmt(stats.totalCovered)} / ${fmt(stats.totalTitles)}건 · 다중 주제 ${pct(stats.totalMulti, stats.totalTitles)}`)}</small>
      </div>
      <button type="button" class="ed-insight-card ed-ins-btn" ${top && top.count ? `data-cross-topic="${safe(top.label)}"` : "disabled"}>
        <span class="ed-ins-label">${tr("Top topic", "가장 많은 주제")}</span>
        <b class="ed-ins-value">${top && top.count ? safe(topicLabel(top.label)) : "—"}</b>
        <small>${top && top.count ? tr(`${pct(top.count, stats.totalTitles)} · ${fmt(top.count)} (click to view)`, `${pct(top.count, stats.totalTitles)} · ${fmt(top.count)}건 (클릭해서 보기)`) : tr("No matches", "일치 없음")}</small>
      </button>
      <button type="button" class="ed-insight-card ed-ins-btn" ${topPair ? `data-pair-a="${safe(topPair.labelA)}" data-pair-b="${safe(topPair.labelB)}"` : "disabled"}>
        <span class="ed-ins-label">${tr("Top co-occurring pair", "최다 융합 조합")}</span>
        <b class="ed-ins-value">${topPair ? `${safe(topicLabel(topPair.labelA))} × ${safe(topicLabel(topPair.labelB))}` : "—"}</b>
        <small>${topPair ? tr(`${fmt(topPair.count)} · Lift ${topPair.lift.toFixed(1)}× (view overlap)`, `${fmt(topPair.count)}건 · Lift ${topPair.lift.toFixed(1)}× (교집합 보기)`) : tr("No co-occurrences", "동시 출현 없음")}</small>
      </button>
      <button type="button" class="ed-insight-card ed-ins-btn" ${spec ? `data-cell="${safe(spec.vid)}" data-label="${safe(spec.label)}"` : "disabled"}>
        <span class="ed-ins-label">${tr("Most distinctive venue", "최고 특화 학회")}</span>
        <b class="ed-ins-value">${spec ? `${safe(venueLabel(spec.vid))} · ${safe(topicLabel(spec.label))}` : "—"}</b>
        <small>${spec ? tr(`${spec.lift.toFixed(1)}× (${spec.n}/${fmt(spec.denom)})`, `${spec.lift.toFixed(1)}× (${spec.n}/${fmt(spec.denom)}건)`) : snapshot.venues.length === 1 ? tr("Select another year to compare.", "다른 연도와 함께 선택하면 비교할 수 있습니다.") : tr("No data", "데이터 없음")}</small>
      </button>
    `);
  }

  // Narratives describe this exact title snapshot. Never reuse them for a fallback or a narrower set.
  let cellNotes = null, cellTrends = null, expandNotes = false;

  function trendFor(v, key, n) {
    const r = cellTrends?.venues?.[v.id]?.[key];
    if (!n || r?.n !== n || semanticData?.venues?.[v.id]?.length !== v.count) return null;
    return r;
  }

  function trendCaption(r) {
    return ({
      focus: tr("Within this topic", "같은 주제에서 두드러진 동향"),
      small: tr("Limited sample", "표본 부족"),
      share: tr("Topic share", "비중 비교"),
      lexical: tr("Title mentions", "제목 표현 비교"),
      unmatched: tr("Limited comparison", "비교 제한")
    })[r.status];
  }

  const priorText = r => r?.[isKo() ? "priorKo" : "priorEn"] || "";

  function trendBlock(v, label, n) {
    const r = trendFor(v, label, n);
    if (!r) return "";
    const year = editions.get(v.id);
    const name = isKo() ? r.key : r.keyEn;
    const old = priorText(r);
    const proof = r.hits ? `<label class="ed-proof"><input type="checkbox" id="ed-proof">${safe(tr(
      `Only show the ${fmt(r.hits.length)} matching “${name}” in this cell`,
      `이 셀에서 ‘${name}’에 해당하는 ${fmt(r.hits.length)}건만 보기`))}</label>` : "";
    const source = old ? external(cellTrends.references[v.id], tr("2025 source", "2025년 출처")) : "";
    const peer = r.peerTotal && r.status === "focus"
      ? tr(`Topic share in programme · ${v.id} ${pct(n,v.count)} vs. other 39 venues ${pct(r.peerN,r.peerTotal)}`,
           `학회 전체 제목 중 이 셀의 비중 · ${v.id} ${pct(n,v.count)} / 다른 39곳 ${pct(r.peerN,r.peerTotal)}`)
      : "";
    return `<div class="ed-trend">
      <b>${year} · ${trendCaption(r)}</b>
      <p>${safe(r[getLang()])}</p>
      ${peer ? `<small>${safe(peer)}</small>` : ""}
      ${old ? `<div class="ed-prior">${safe(old)} ${source}</div>` : ""}
      ${proof}
    </div>`;
  }

  function trendMethod() {
    const sources = Object.entries(cellTrends?.references || {})
      .map(([name, url]) => external(url, safe(name))).join(" · ");
    return `<details class="ed-method-note"><summary>${tr("How comparisons work", "동향 비교 기준")}</summary>
      <p>${tr("For each 2026 venue, compare its share of tagged titles with the other 39 venues pooled, excluding the venue itself. The comparison stays fixed when you filter or sort. The coverage column compares untagged titles.",
        "2026년에는 해당 학회를 뺀 나머지 39곳의 제목을 합쳐 비교합니다. 학회 필터와 정렬을 바꿔도 비교 기준은 같습니다. 분류율 열의 설명은 미분류 제목을 기준으로 합니다.")}</p>
      <p>${tr("Within each topic we test 198 title expressions and co-occurring tags. We highlight one concentration when at least 4 of 8 or more titles match, the share is at least 1.5 times the reference share and 3 percentage points higher, and the adjusted one-sided Fisher p-value is at most 0.05. A highlight indicates concentration, not exclusivity.",
        "같은 주제 안에서 제목 표현 198종과 함께 분류된 주제를 비교합니다. 해당 셀이 8건 이상이고 그중 4건 이상이 일치하며, 다른 학회보다 비율이 1.5배 이상이고 3%p 이상 높을 때 단측 Fisher 검정과 다중비교 보정(BH, 5%)을 통과한 특징 하나를 표시합니다. 다른 학회에도 같은 연구가 있을 수 있습니다.")}</p>
      <p>${tr("Prior-year notes compare term frequencies in full programmes. Only marked increases are shown. ICCV 2025 uses a separate title comparison with CVPR and WACV 2025. Programme coverage, languages and tag errors can affect differences.",
        "전년 비교는 두 해의 학회 전체 제목에서 해당 표현이 나온 비율입니다. 뚜렷한 증가가 확인된 경우에만 덧붙입니다. ICCV 2025는 같은 해 CVPR·WACV와 학회 전체 제목 표현만 비교합니다. 학회별 수록 범위와 언어, 자동 분류 오차가 결과에 영향을 줄 수 있습니다.")}</p>
      <p>2025 · ${sources} · ${external("https://github.com/gisbi-kim/conference-explorers/tree/master/eda#venue-and-year-comparisons",tr("Method", "분석 방법"))}</p>
    </details>`;
  }
  const noMatches = () => tr("No titles matched this cell.", "이 조건에 해당하는 제목이 없습니다.");

  function titleExample(vid, i) {
    const title = titleData[vid][i];
    return title ? tr("Example title · ", "제목 예시 · ") + title : noMatches();
  }

  function venueNoteForCell(v, label, n) {
    if (!n) return label === "untagged"
      ? tr("All titles are tagged.", "모든 제목에 주제가 있습니다.")
      : tr("No titles were tagged with this topic.", "이 주제로 분류된 제목이 없습니다.");
    const note = cellNotes?.venues?.[v.id]?.[label];
    const current = semanticData?.venues?.[v.id]?.length === v.count;
    if (current && note?.n === n && note[getLang()]) return note[getLang()];
    const i = label === "untagged" ? venueCovered.get(v.id).indexOf(0) : hits.get(v.id + "/" + label)?.[0];
    return titleExample(v.id, i);
  }

  function keywordNote(venues, keyword) {
    const counts = new Int32Array(topics.length);
    let first;
    for (const v of venues) {
      const tags = semanticData?.venues?.[v.id];
      for (const i of kwIndices(v.id, keyword)) {
        first ??= [v.id, i];
        if (tags?.length === v.count) for (const t of tags[i]) counts[t]++;
      }
    }
    if (!first) return noMatches();
    const top = topics.map(([, label], i) => ({label, n: counts[i]}))
      .filter(t => t.n).sort((a, b) => b.n - a.n).slice(0, 3);
    if (!top.length) return titleExample(...first);
    return tr("Topics among matching titles · ", "일치한 제목의 주요 주제 · ") +
      top.map(t => topicLabel(t.label) + " " + fmt(t.n) + tr("", "건")).join(" · ");
  }

  function selectionNote(label) {
    const coverage = label === "untagged" ? computeScopeStats().perVenueCov : null;
    const entries = chosen.map(v => ({v, n: coverage
      ? coverage.get(v.id).unclass
      : venueTopicCounts.get(v.id)[topicMap.get(label).idx]}))
      .filter(e => e.n).sort((a, b) => b.n - a.n);
    if (!entries.length) return noMatches();
    return entries.slice(0, 2).map(({v, n}) =>
      venueLabel(v.id) + " · " + venueNoteForCell(v, label, n)).join("\n");
  }

  function summaryBlock(text, scope) {
    return `<section class="ed-note"><b>${safe(scope)}</b><p>${safe(text)}</p></section>`;
  }

  function noteButton(attrs, hint, value, note, n, r = null, year = "") {
    const trend = r ? `${year} · ${trendCaption(r)}` : "";
    const text = r ? [r[getLang()], priorText(r)].filter(Boolean).join("\n") : "";
    const extra = r ? `<strong>${safe(trend)}</strong>${safe(text)}<strong>${tr("Research", "연구 내용")}</strong>` : "";
    return `<button type="button" ${attrs} data-note="${safe(note)}" data-hint="${safe(hint)}"
      ${r ? `data-trend="${safe(text)}" data-caption="${safe(trend)}" data-status="${r.status}"` : ""}
      aria-label="${safe([hint, trend, text, note].filter(Boolean).join(". "))}" ${n ? 'aria-haspopup="dialog"' : "data-empty"}><span>${safe(value)}</span><span class="ed-note-text">${extra}${safe(note)}</span></button>`;
  }

  function bindNotePreview() {
    const table = document.querySelector("#ed-matrix table.ed-matrix");
    const tip = $("ed-preview");
    function hide() { tip.hidden = true; }
    function show(button) {
      if (expandNotes || !button?.dataset.note || $("ed-modal").open) return;
      const d = button.dataset;
      tip.innerHTML = `<b>${safe(d.hint)}</b>${d.trend ? `<div class="ed-preview-trend"><strong>${safe(d.caption)}</strong>${safe(d.trend)}</div><strong>${tr("Research", "연구 내용")}</strong>` : ""}<p>${safe(d.note)}</p>`;
      tip.hidden = false;
      const rect = button.getBoundingClientRect();
      const left = rect.left + (rect.width - tip.offsetWidth) / 2;
      const above = rect.top - tip.offsetHeight - 8;
      tip.style.left = clamp(left, 8, innerWidth - tip.offsetWidth - 8) + "px";
      const below = rect.bottom + 8;
      const headerBottom = document.querySelector("header.aprl")?.getBoundingClientRect().bottom || 0;
      tip.style.top = clamp(above >= headerBottom || below + tip.offsetHeight > innerHeight ? above : below,
        8, innerHeight - tip.offsetHeight - 8) + "px";
    }
    // Focus and pointer entry can trigger a scroll in the same frame.
    function preview(button) {
      if (!button || expandNotes) return;
      requestAnimationFrame(() => {
        if (button.isConnected && button.matches(":hover, :focus-visible")) show(button);
      });
    }
    table.onpointerover = e => {
      if (e.pointerType !== "touch") preview(e.target.closest("button[data-note]"));
    };
    table.onpointerout = e => {
      if (e.target.closest("button[data-note]") !== e.relatedTarget?.closest?.("button[data-note]")) hide();
    };
    table.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) preview(e.target); });
    table.addEventListener("focusout", hide);
    table.parentElement.onscroll = hide;
    table.onclick = e => {
      hide();
      const empty = e.target.closest("button[data-empty]");
      if (empty) { e.stopPropagation(); show(empty); }
    };
  }

  function exportCellNotes() {
    const headings = isKo()
      ? ["연도", "학회", "분야", "주제", "제목 수", "학회 전체", "비중", "제목 기반 요약", "그해의 특징", "전년 비교", "타 학회 주제 비중"]
      : ["Year", "Venue", "Group", "Topic", "Titles", "Venue total", "Share", "Title-based summary", "Venue and year", "Prior year", "Peer share"];
    const fams = topicFamilies();
    const rows = chosen.flatMap(v => topics.map(([fk, key], i) => {
      const n = venueTopicCounts.get(v.id)[i];
      const r = trendFor(v, key, n);
      return [editions.get(v.id), v.id, fams[fk], topicLabel(key), n, v.count, pct(n, v.count), venueNoteForCell(v, key, n),
        r?.[getLang()] || "", priorText(r), r?.peerTotal ? pct(r.peerN, r.peerTotal) : ""];
    }));
    csv(`conference-topics-${rangeText()}-${getLang()}`, [headings, ...rows]);
  }


  function renderMatrixSubview(stats) {
    const activeColumns = family === "top"
      ? stats.topicRank.slice(0, 8).map(t => ({kind: "topic", key: t.label, label: t.label, family: t.family, idx: t.idx}))
      : topics.filter(t => t[0] === family).map(([fk, label]) => ({kind: "topic", key: label, label, family: fk, idx: topicMap.get(label).idx}));
    const kwColumns = customKws.map(kw => ({kind: "kw", key: "kw:" + kw, label: kw, family: "kw", kw}));
    const cols = [...activeColumns, ...kwColumns];

    // If current sortCol is not in visible columns (and not __cov__ / __name__), reset gracefully
    const validSortKeys = new Set(["", "__cov__", "__name__", ...cols.map(c => c.key)]);
    const effectiveSortCol = validSortKeys.has(sortCol) ? sortCol : "";

    const rows = chosen.map(v => {
      const cells = cols.map(col => {
        if (col.kind === "topic") {
          const n = venueTopicCounts.get(v.id)[col.idx];
          const share = v.count ? ratio(n, v.count) : 0;
          const bCount = stats.baseCounts[col.idx];
          const bShare = stats.baseTotal ? bCount / stats.baseTotal : 0;
          const lift = bShare > 0 ? (n / v.count) / bShare : 0;
          return {col, n, share, lift};
        }
        const arr = kwIndices(v.id, col.kw);
        const n = arr.length;
        const share = v.count ? ratio(n, v.count) : 0;
        return {col, n, share, lift: 0};
      });
      const cov = stats.perVenueCov.get(v.id);
      return {v, cells, cov};
    });

    // Compute totals & lift baselines for custom keywords
    const colTotals = cols.map((col, j) => {
      if (col.kind === "topic") return stats.topicTotals[col.idx];
      return sum(rows, r => r.cells[j].n);
    });
    const kwAllTotals = cols.map((col, j) => {
      if (col.kind === "topic") return stats.baseCounts[col.idx];
      return chosen.length >= 2 ? colTotals[j] : sum(snapshot.venues, sv => kwIndices(sv.id, col.kw).length);
    });
    for (let j = 0; j < cols.length; j++) {
      if (cols[j].kind !== "kw") continue;
      const bShare = stats.baseTotal ? kwAllTotals[j] / stats.baseTotal : 0;
      for (const r of rows) {
        r.cells[j].lift = bShare > 0 ? (r.cells[j].n / r.v.count) / bShare : 0;
      }
    }

    const metricVal = cell => measure === "pct" ? cell.share : measure === "n" ? cell.n : cell.lift;

    if (effectiveSortCol) {
      const mul = sortDir === "asc" ? 1 : -1;
      if (effectiveSortCol === "__name__") {
        rows.sort((a, b) => mul * a.v.id.localeCompare(b.v.id, "en", {sensitivity: "base"}));
      } else if (effectiveSortCol === "__cov__") {
        rows.sort((a, b) => mul * (a.cov.pct - b.cov.pct) || (b.v.count - a.v.count));
      } else {
        const idx = cols.findIndex(c => c.key === effectiveSortCol);
        if (idx !== -1) {
          rows.sort((a, b) => mul * (metricVal(a.cells[idx]) - metricVal(b.cells[idx])) || mul * (a.cells[idx].n - b.cells[idx].n) || (b.v.count - a.v.count));
        }
      }
    }

    const colPeaks = cols.map((_, j) => Math.max(...rows.map(r => metricVal(r.cells[j]))) || 1);
    const globalPeak = Math.max(...colPeaks, 1e-9);
    const isLift = measure === "lift";
    const baselineNote = chosen.length >= 2
      ? tr("Selected venues mean = 1.0×", "선택 학회 전체 평균 = 1.0×")
      : tr(`All ${snapshot.venues.length} venues mean = 1.0×`, `전체 ${snapshot.venues.length}개 학회 평균 = 1.0×`);

    const sortArrow = key => effectiveSortCol === key ? (sortDir === "asc" ? " ↑" : " ↓") : "";
    const ariaSort = key => effectiveSortCol === key ? (sortDir === "asc" ? "ascending" : "descending") : "none";

    const cellStyle = (val, n, peak) => {
      if (!n) return "background:#f5f7fb;color:#8a96ad";
      if (isLift) {
        if (val >= 1) {
          const raw = clamp((val - 1) / 3.5, 0, 1);
          const damp = n < 3 ? (n / 3) * 0.65 + 0.1 : 1;
          const p = Math.sqrt(raw) * damp;
          return `--cell-heat:color-mix(in srgb,#1554aa ${(14 + p * 80).toFixed(1)}%,#eef4fd);background:var(--cell-heat);color:${p > 0.6 ? "#ffffff" : "#18335d"}`;
        }
        const sub = clamp(val, 0, 1);
        return `--cell-heat:color-mix(in srgb,#dbe6f6 ${(sub * 55).toFixed(1)}%,#f6f8fc);background:var(--cell-heat);color:#5a6984`;
      }
      const denom = scaleMode === "global" ? globalPeak : peak;
      const p = Math.sqrt(clamp(val / denom, 0, 1));
      return `--cell-heat:color-mix(in srgb,#1554aa ${(p * 93).toFixed(1)}%,#f3f7fe);background:var(--cell-heat);color:${p > 0.66 ? "#ffffff" : "#1f3760"}`;
    };

    const cellText = (cell, venueCount) => {
      if (!cell.n) return "0";
      if (measure === "n") return fmt(cell.n);
      if (measure === "lift") return cell.lift >= 10 ? Math.round(cell.lift) + "×" : cell.lift.toFixed(1) + "×";
      return cell.share < 0.05 ? "<0.1%" : pct(cell.n, venueCount);
    };

    const scaleLegend = isLift
      ? tr(`<span><b>Lift</b> · ${baselineNote} · dimmed below 3 papers</span><span class="ed-lift-legend">0.5× <i class="ed-lift-bar"></i> 1× <i class="ed-lift-bar hi"></i> 4×+</span>`, `<span><b>특화도(Lift)</b> · ${baselineNote} · 3건 미만은 색 강도를 낮춤</span><span class="ed-lift-legend">0.5× <i class="ed-lift-bar"></i> 1× <i class="ed-lift-bar hi"></i> 4×+</span>`)
      : `<span>${scaleMode === "global" ? tr("Color scaled to the maximum across the whole table.", "표 전체의 최댓값을 기준으로 색을 비교합니다.") : tr("Color scaled to each column's maximum.", "각 열의 최댓값을 기준으로 색을 표시합니다.")}</span><span>0 <i></i> ${tr("Max", "최댓값")}</span>`;

    const famDict = topicFamilies();
    html("ed-subview-body", `
      <div class="ed-matrix-tools">
        <div class="ed-flex ed-family-tabs">
          <div class="ed-seg">${menu("family", famDict)}</div>
        </div>
        <div class="ed-flex ed-unit-tools">
          <div class="ed-seg">${menu("unit", unitLabels())}</div>
          <div class="ed-seg" ${isLift ? "hidden" : ""}>${menu("scale", scaleLabels())}</div>
        </div>
      </div>
      <div class="ed-kw-bar">
        <form id="ed-kw-form" class="ed-kw-form">
          <input type="search" id="ed-kw-input" maxlength="40" placeholder="${tr("Add keyword column · e.g. mamba, tactile", "키워드 열 추가 · 예: mamba, tactile")}" aria-label="${tr("Add custom keyword column", "사용자 키워드 열 추가")}">
          <button type="submit" id="ed-kw-add" ${customKws.length >= 4 ? "disabled" : ""}>${tr("Add", "추가")}</button>
        </form>
        <div class="ed-kw-chips">
          ${customKws.map(kw => `<span class="ed-kw-chip"><b>${safe(kw)}</b><button type="button" data-kw-del="${safe(kw)}" aria-label="${safe(tr(`Remove ${kw}`, `${kw} 제거`))}">×</button></span>`).join("")}
          ${!customKws.length ? `<small class="ed-kw-hint">${tr("Compare up to 4 custom keyword columns directly.", "최대 4개까지 나만의 키워드 열을 직접 비교할 수 있습니다.")}</small>` : ""}
        </div>
      </div>
      <div class="ed-flex between ed-note-tools">
        <label><input type="checkbox" id="ed-expand-notes" ${expandNotes ? "checked" : ""}>${tr("Show trends and summaries in cells", "셀 안에 동향과 연구 내용 표시")}</label>
        <span><i class="ed-flag"></i> ${tr("Distinctive subtheme · Hover or tap for details", "세부 동향이 두드러진 셀 · 숫자에 마우스를 올리거나 눌러 보세요.")}</span>
        ${trendMethod()}
        <button type="button" id="ed-export-notes">${tr("Trends · 40 topics CSV ↓", "40개 주제 동향 CSV ↓")}</button>
      </div>
      <div class="ed-flex between ed-scale">${scaleLegend}</div>
      <div class="ed-scroll" tabindex="0" aria-label="${tr("Conference by topic comparison matrix", "연구 주제별 학회 비교표")}">
        <table class="ed-matrix${expandNotes ? " ed-expanded" : ""}">
          <thead>
            <tr>
              <th aria-sort="${ariaSort("__name__")}"><button type="button" data-column="__name__">${tr("Venue", "학회")}${sortArrow("__name__") || tr(" · N", " · 규모")}</button></th>
              ${cols.map(col => {
                const display = col.kind === "kw" ? col.label : topicLabel(col.label);
                const tip = col.kind === "kw" ? tr("Custom keyword: ", "사용자 키워드: ") + col.label : famDict[col.family] + " · " + display;
                return `
                <th aria-sort="${ariaSort(col.key)}" class="${col.kind === "kw" ? "ed-kw-col" : ""}">
                  <button type="button" data-column="${safe(col.key)}" title="${safe(tip)}">
                    <span class="ed-col-dot" style="background:${familyColors[col.family]}"></span>${safe(display)}${sortArrow(col.key)}
                  </button>
                </th>`;
              }).join("")}
              <th aria-sort="${ariaSort("__cov__")}" class="ed-cov-col">
                <button type="button" data-column="__cov__" title="${tr("Share of titles matching ≥1 of 40 topics · click a cell to browse untagged titles", "40개 주제 중 1개 이상 매칭된 제목 비율 · 숫자를 누르면 미분류 제목 확인")}">${tr("Coverage", "분류율")}${sortArrow("__cov__")}</button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr class="ed-summary-row">
              <th>${tr("All selected", "선택 전체")} <small>${fmt(stats.totalTitles)}</small></th>
              ${cols.map((col, j) => {
                const tot = colTotals[j];
                const display = col.kind === "kw" ? col.label : topicLabel(col.label);
                const txt = measure === "n" ? fmt(tot) : isLift ? "1.0×" : pct(tot, stats.totalTitles);
                const kw = col.kind === "kw";
                const note = kw ? keywordNote(chosen, col.kw) : selectionNote(col.label);
                const attrs = kw ? `data-cross-kw="${safe(col.kw)}"` : `data-cross-topic="${safe(col.label)}"`;
                const tip = tr(`All selected · ${display} · ${fmt(tot)} / ${fmt(stats.totalTitles)} (${pct(tot, stats.totalTitles)})`, `선택 전체 ${display} · ${fmt(tot)} / ${fmt(stats.totalTitles)}건 (${pct(tot, stats.totalTitles)})`);
                return `<td class="${kw ? "ed-kw-col" : ""}">${noteButton(attrs, tip, txt, note, tot)}</td>`;
              }).join("")}
              <td class="ed-cov-col">${noteButton('data-cross-untagged', tr("All selected · Untagged titles", "선택 전체 · 미분류 제목") + " " + fmt(stats.totalTitles - stats.totalCovered), pct(stats.totalCovered, stats.totalTitles), selectionNote("untagged"), stats.totalTitles - stats.totalCovered)}</td>
            </tr>
            ${rows.map(({v, cells, cov}) => `
              <tr>
                <th><span class="ed-venue-cell">${swatch(v.group)}<span class="ed-venue-name">${safe(venueLabel(v.id))}</span><small>${fmt(v.count)}</small></span></th>
                ${cells.map((cell, j) => {
                  const liftStr = cell.lift ? cell.lift.toFixed(2) + "×" : "—";
                  const display = cell.col.kind === "kw" ? cell.col.label : topicLabel(cell.col.label);
                  const hint = tr(`${venueLabel(v.id)} · ${display} · ${fmt(cell.n)} / ${fmt(v.count)} (${pct(cell.n, v.count)}) · Lift ${liftStr}`, `${venueLabel(v.id)} · ${display} · ${fmt(cell.n)} / ${fmt(v.count)}건 (${pct(cell.n, v.count)}) · 특화도 ${liftStr}`);
                  const dataAttr = cell.col.kind === "kw"
                    ? `data-kw-cell="${safe(v.id)}" data-kw="${safe(cell.col.kw)}"`
                    : `data-cell="${safe(v.id)}" data-label="${safe(cell.col.label)}"`;
                  const note = cell.col.kind === "kw" ? keywordNote([v], cell.col.kw) : venueNoteForCell(v, cell.col.label, cell.n);
                  const style = cellStyle(metricVal(cell), cell.n, colPeaks[j]);
                  const attrs = `${dataAttr} style="${style}"`;
                  return `<td class="${cell.col.kind === "kw" ? "ed-kw-col" : ""}">${noteButton(attrs, hint, cellText(cell, v.count), note, cell.n, cell.col.kind === "topic" ? trendFor(v, cell.col.label, cell.n) : null, editions.get(v.id))}</td>`;
                }).join("")}
                <td class="ed-cov-col">
                  ${noteButton(`class="ed-cov-btn" data-unclass="${safe(v.id)}"`,
                    tr(`${venueLabel(v.id)} · tagged ${fmt(cov.covered)} / untagged ${fmt(cov.unclass)}`, `${venueLabel(v.id)} · 분류 ${fmt(cov.covered)}건 / 미분류 ${fmt(cov.unclass)}건`),
                    pct(cov.covered, v.count), venueNoteForCell(v, "untagged", cov.unclass), cov.unclass, trendFor(v, "untagged", cov.unclass), editions.get(v.id))}
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `);
    mark("family", family);
    mark("unit", measure);
    mark("scale", scaleMode);
    bindNotePreview();
    $("ed-expand-notes").onchange = e => {
      expandNotes = e.target.checked;
      document.querySelector("#ed-matrix .ed-matrix").classList.toggle("ed-expanded", expandNotes);
      $("ed-preview").hidden = true;
      updateURL();
    };
    $("ed-export-notes").onclick = exportCellNotes;
    const kwForm = $("ed-kw-form");
    if (kwForm) {
      kwForm.onsubmit = e => {
        e.preventDefault();
        addCustomKeywords($("ed-kw-input").value);
      };
    }
  }

  function renderTrendsSubview(stats) {
    const filteredTopics = trendFamily === "all"
      ? stats.topicRank
      : stats.topicRank.filter(t => t.family === trendFamily);
    const visibleTopics = showAllTopics ? filteredTopics : filteredTopics.slice(0, 15);
    const maxTopic = filteredTopics[0]?.count || 1;

    const sortedPairs = [...stats.pairs];
    if (pairMode === "lift") {
      const qual = sortedPairs.filter(p => p.qualifiedLift);
      const list = qual.length ? qual : sortedPairs;
      list.sort((a, b) => b.lift - a.lift || b.count - a.count);
      sortedPairs.length = 0;
      sortedPairs.push(...list);
    } else {
      sortedPairs.sort((a, b) => b.count - a.count || b.lift - a.lift);
    }
    const topPairs = sortedPairs.slice(0, 15);

    const famDict = topicFamilies();
    html("ed-subview-body", `
      <div class="ed-trends-grid">
        <div class="ed-trend-pane">
          <div class="ed-flex between">
            <h3>${tr("Topic distribution", "주제별 논문 분포")}</h3>
            <small>${tr(`${filteredTopics.length} topics · click any row to browse titles`, `${filteredTopics.length}개 주제 · 행 클릭 시 전체 제목 보기`)}</small>
          </div>
          <div class="ed-flex ed-mini-pills">
            ${Object.entries({all: tr("All", "전체"), ...Object.fromEntries(familyOrder.map(k => [k, famDict[k]]))}).map(([k, label]) =>
              `<button type="button" data-tfam="${k}" aria-pressed="${trendFamily === k}">${safe(label)}</button>`
            ).join("")}
          </div>
          <div class="ed-topic-bars">
            ${visibleTopics.map((t, i) => `
              <div class="ed-topic-row">
                <button type="button" class="ed-topic-main" data-cross-topic="${safe(t.label)}" ${t.count ? "" : "disabled"}>
                  <small class="ed-trank">${i + 1}</small>
                  <span class="ed-tname" title="${safe(topicLabel(t.label))}"><i class="dot" style="background:${familyColors[t.family]}"></i>${safe(topicLabel(t.label))}</span>
                  <span class="ed-track"><i style="width:${t.count / maxTopic * 100}%;background:${familyColors[t.family]}"></i></span>
                  <strong class="ed-tnum">${fmt(t.count)}</strong>
                  <span class="ed-tpct">${pct(t.count, stats.totalTitles)}</span>
                </button>
                <div class="ed-tvenues">
                  ${t.topVenues.map(tv => `<button type="button" class="ed-mini-badge" data-cell="${safe(tv.id)}" data-label="${safe(t.label)}" title="${safe(tr(`${tv.id} · ${topicLabel(t.label)} (${tv.n})`, `${tv.id} · ${t.label} ${tv.n}건`))}">${safe(venueLabel(tv.id))} <span>${(tv.share * 100).toFixed(1)}%</span></button>`).join("")}
                </div>
              </div>
            `).join("")}
          </div>
          ${filteredTopics.length > 15 ? `<button type="button" class="ed-more-btn" data-toggle-all-topics="1">${showAllTopics ? tr("Show top 15 ↑", "상위 15개만 보기 ↑") : tr(`Show all ${filteredTopics.length} ↓`, `전체 ${filteredTopics.length}개 보기 ↓`)}</button>` : ""}
        </div>
        <div class="ed-trend-pane">
          <div class="ed-flex between">
            <h3>${tr("Frequent topic pairs", "자주 함께 등장하는 융합 주제")}</h3>
            <div class="ed-seg">${menu("pair", pairModes())}</div>
          </div>
          <p class="hint ed-tight-hint">${pairMode === "lift" ? tr(`Pairs occurring more often than expected (min ${stats.minPair} papers).`, `기대값 대비 결합 강도가 높은 조합입니다 (최소 ${stats.minPair}건 기준).`) : tr("Frequency of two topics assigned to the same title. Click a card to inspect overlapping papers.", "같은 논문 제목에 두 주제가 동시에 매칭된 빈도입니다. 카드를 눌러 교집합 제목을 확인하세요.")}</p>
          <div class="ed-pair-list">
            ${topPairs.length ? topPairs.map((p, i) => `
              <button type="button" class="ed-pair-card" data-pair-a="${safe(p.labelA)}" data-pair-b="${safe(p.labelB)}">
                <span class="ed-pair-rank">${i + 1}</span>
                <span class="ed-pair-names">
                  <b>${safe(topicLabel(p.labelA))}</b>
                  <span class="ed-pair-x">×</span>
                  <b>${safe(topicLabel(p.labelB))}</b>
                </span>
                <span class="ed-pair-meta">
                  <strong>${tr(fmt(p.count), fmt(p.count) + "건")}</strong>
                  <em class="ed-lift-pill ${p.lift >= 3 ? "strong" : ""}">Lift ${p.lift.toFixed(1)}×</em>
                  ${p.topVenue ? `<small>${safe(p.topVenue[0])} ${tr(p.topVenue[1], p.topVenue[1] + "건")}</small>` : ""}
                </span>
              </button>
            `).join("") : `<p class="hint">${tr("No topic pairs co-occurred at least twice in this selection.", "선택한 학회에서 2건 이상 동시 출현한 주제 조합이 없습니다.")}</p>`}
          </div>
        </div>
      </div>
    `);
    mark("pair", pairMode);
  }

  function renderVenuesSubview(stats) {
    ensureVenuePhrases();
    const q = norm(venueFilter);
    const cards = chosen.map(v => {
      const vc = venueTopicCounts.get(v.id);
      const cov = stats.perVenueCov.get(v.id);
      const repTopics = topics.map(([, label], idx) => ({
        label, family: topics[idx][0], n: vc[idx], share: v.count ? vc[idx] / v.count : 0
      })).filter(t => t.n > 0).sort((a, b) => b.share - a.share || b.n - a.n).slice(0, 3);
      const specTopics = snapshot.venues.length === 1 ? [] : topics.map(([, label], idx) => {
        const n = vc[idx];
        const bShare = globalTopicTotals[idx] / allTotal;
        const lift = bShare > 0 ? (n / v.count) / bShare : 0;
        return {label, family: topics[idx][0], n, lift};
      }).filter(t => t.n >= 2 && t.lift > 1.15).sort((a, b) => b.lift - a.lift || b.n - a.n).slice(0, 3);
      const phrases = venuePhrases.get(v.id) || [];
      const sims = venueSimilarity.get(v.id) || [];
      const maxLift = specTopics[0]?.lift || 0;
      return {v, cov, repTopics, specTopics, phrases, sims, maxLift};
    });

    const filtered = q ? cards.filter(c =>
      norm(venueLabel(c.v.id)).includes(q) ||
      norm(I18N.fields.en[c.v.group] || "").includes(q) ||
      norm(I18N.fields.ko[c.v.group] || "").includes(q) ||
      c.repTopics.some(t => norm(t.label).includes(q) || norm(topicLabel(t.label)).includes(q)) ||
      c.specTopics.some(t => norm(t.label).includes(q) || norm(topicLabel(t.label)).includes(q)) ||
      c.phrases.some(p => norm(p.label).includes(q))
    ) : cards;

    if (venueSort === "cov") filtered.sort((a, b) => b.cov.pct - a.cov.pct || b.v.count - a.v.count);
    else if (venueSort === "lift") filtered.sort((a, b) => b.maxLift - a.maxLift || b.v.count - a.v.count);
    else filtered.sort((a, b) => b.v.count - a.v.count);

    html("ed-subview-body", `
      <div class="ed-venue-tools">
        <div class="ed-seg">${menu("vsort", venueSorts())}</div>
        <input type="search" id="ed-venue-filter" value="${safe(venueFilter)}" maxlength="60" placeholder="${tr("Filter venues, topics, phrases…", "학회·주제·특징 구문 필터…")}" aria-label="${tr("Filter venue signatures", "학회 시그니처 필터")}">
      </div>
      <div class="ed-venue-grid">
        ${filtered.length ? filtered.map(({v, cov, repTopics, specTopics, phrases, sims}) => `
          <article class="ed-venue-card">
            <div class="ed-vc-head">
              <div class="ed-vc-title">${swatch(v.group)}<h3>${safe(venueLabel(v.id))}</h3><small>${tr(fmt(v.count), fmt(v.count) + "건")}</small></div>
              <div class="ed-vc-pills">
                <span class="ed-vc-field">${safe(fieldName(v.group))}</span>
                <button type="button" class="ed-vc-cov" data-unclass="${safe(v.id)}" ${cov.unclass ? "" : "disabled"} title="${tr("Click to browse untagged titles", "클릭하면 미분류 제목 보기")}">${tr("Coverage", "분류율")} ${pct(cov.covered, v.count)}</button>
              </div>
            </div>
            <div class="ed-vc-row">
              <span class="ed-vc-label">${tr("Top topics", "대표 주제")}</span>
              <div class="ed-sig-chips">
                ${repTopics.length ? repTopics.map(t => `<button type="button" class="ed-sig-chip" data-cell="${safe(v.id)}" data-label="${safe(t.label)}"><i class="dot" style="background:${familyColors[t.family]}"></i>${safe(topicLabel(t.label))} <b>${(t.share * 100).toFixed(1)}%</b></button>`).join("") : `<small>${tr("No matches", "매칭 없음")}</small>`}
              </div>
            </div>
            <div class="ed-vc-row">
              <span class="ed-vc-label">${tr("Distinctive", "특화 주제")}</span>
              <div class="ed-sig-chips">
                ${specTopics.length ? specTopics.map(t => `<button type="button" class="ed-sig-chip spec" data-cell="${safe(v.id)}" data-label="${safe(t.label)}">${safe(topicLabel(t.label))} <b>${t.lift.toFixed(1)}×</b></button>`).join("") : `<small>${tr("No strong distinctive topics", "두드러진 특화 주제 없음")}</small>`}
              </div>
            </div>
            <div class="ed-vc-row">
              <span class="ed-vc-label">${tr("Key phrases", "특징 구문")}</span>
              <div class="ed-sig-chips">
                ${phrases.length ? phrases.map(p => `<button type="button" class="ed-phrase-chip" data-phrase-venue="${safe(v.id)}" data-phrase-canon="${safe(p.canon)}" data-phrase-label="${safe(p.label)}">${safe(p.label)} <small>${p.count}</small></button>`).join("") : `<small>${tr("No distinctive phrases extracted", "추출된 고유 구문 없음")}</small>`}
              </div>
            </div>
            <div class="ed-sim-row">
              <span class="ed-vc-label">${tr("Similar", "유사 학회")}</span>
              <div class="ed-sim-list">
                ${!sims.length ? `<small>${tr("No other venues to compare.", "비교할 다른 학회가 없습니다.")}</small>` : ""}
                ${sims.map(s => `<span class="ed-sim-tag">${safe(venueLabel(s.id))} <small>${Math.round(s.score * 100)}%</small></span>`).join("")}
              </div>
              <button type="button" class="ed-sim-compare" ${sims.length ? "" : "hidden"} data-compare="${safe([v.id, ...sims.map(s => s.id)].join(","))}">${tr("Compare →", "비교 →")}</button>
            </div>
          </article>
        `).join("") : `<p class="hint">${tr("No venues match this filter.", "필터 조건에 맞는 학회가 없습니다.")}</p>`}
      </div>
    `);
    mark("vsort", venueSort);
    const vf = $("ed-venue-filter");
    if (vf) {
      vf.oninput = e => {
        const pos = e.target.selectionStart;
        venueFilter = e.target.value;
        renderVenuesSubview(stats);
        const nf = $("ed-venue-filter");
        if (nf) { nf.focus(); try { nf.setSelectionRange(pos, pos); } catch {} }
      };
    }
  }

  function matrix() {
    $("ed-preview").hidden = true;
    mark("subview", subview);
    if (!titleData) {
      html("ed-topic-summary", "");
      html("ed-subview-body", `<p>${tr("Aggregating topics across paper titles…", "제목별 주제어를 집계하고 있습니다…")}</p>`);
      return;
    }
    const stats = computeScopeStats();
    renderInsightStrip(stats);
    if (subview === "trends") renderTrendsSubview(stats);
    else if (subview === "venues") renderVenuesSubview(stats);
    else renderMatrixSubview(stats);
    updateURL();
  }

  function addCustomKeywords(raw) {
    let added = false;
    for (const part of raw.split(",")) {
      const cleaned = part.trim().slice(0, 40);
      const nk = norm(cleaned);
      if (!cleaned || !nk) continue;
      if (customKws.some(k => norm(k) === nk)) continue;
      if (customKws.length >= 4) { toast(tr("You can add up to 4 custom keywords.", "사용자 키워드는 최대 4개까지 추가할 수 있습니다.")); break; }
      customKws.push(cleaned);
      added = true;
    }
    if (added) matrix();
    else if ($("ed-kw-input")) $("ed-kw-input").value = "";
  }

  function getPaperUrl(vid, idx) {
    const entry = linkData?.venues?.[vid]?.[idx];
    if (!entry) return "";
    if (Array.isArray(entry)) {
      const pref = linkData.prefixes?.[entry[0]] || "";
      const full = pref + entry[1];
      return /^https?:\/\//i.test(full) ? full : "";
    }
    return typeof entry === "string" && /^https?:\/\//i.test(entry) ? entry : "";
  }

  function linkBadge(url) {
    try {
      const host = new URL(url).hostname.toLowerCase();
      if (host.includes("openreview.net")) return "OpenReview";
      if (host.includes("arxiv.org")) return "arXiv";
      if (host.includes("doi.org")) return "DOI";
      if (host.includes("papercept.net")) return "Papercept";
      if (host.includes("ojs.aaai.org")) return "AAAI";
      if (host.includes("neurips.cc")) return "NeurIPS";
      if (host.includes("ecva.net")) return "ECCV";
      if (host.includes("thecvf.com")) return "CVF";
      if (host.includes("copernicus.org")) return "ISPRS";
      if (host.includes("bmva.org")) return "BMVC";
      if (host.includes("roboticsconference.org")) return "RSS";
      if (host.includes("icml.cc")) return "ICML";
      if (host.includes("ieee")) return "IEEE";
    } catch {}
    return tr("Paper", "원문");
  }

  function scholarUrl(title) {
    return `https://scholar.google.com/scholar?q=${encodeURIComponent('"' + title + '"')}`;
  }

  let proofIds = null;

  function showModal(title, detailHtml, listItems, exportName, isCross = false, trend = null) {
    $("ed-preview").hidden = true;
    currentIsCross = isCross;
    currentList = listItems;
    $("ed-dialog-title").textContent = title;
    $("ed-detail").innerHTML = detailHtml;
    proofIds = trend?.hits ? new Set(trend.hits) : null;
    if ($("ed-proof")) $("ed-proof").onchange = displayList;
    $("ed-detail").scrollTop = 0;
    $("ed-save").dataset.filename = exportName;
    renderedCount = 0;
    $("ed-in-list").value = "";
    displayList();
    $("ed-modal").showModal();
    $("ed-modal").scrollTop = 0;
    if (!linkData && linkPromise) {
      linkPromise.then(() => { if ($("ed-modal").open) displayList(); });
    }
  }

  function openList(id, kind, category) {
    const v = chosen.find(x => x.id === id);
    if (!v || !titleData) return;
    currentVenue = v;
    const t = v.team;
    const bands = teamBands();
    const teamSummary = t ? `<p>${tr(
      `Author count across venue: mean ${t.mean} · median ${t.median} · ${fmt(t.n)} papers<br>${bands.map((l, i) => l + ": " + fmt(t.bins[i])).join(" · ")}`,
      `학회 전체 저자 수 평균 ${t.mean}명 · 중앙값 ${t.median}명 · 저자 수록 ${fmt(t.n)}건<br>${bands.map((l, i) => l + " " + fmt(t.bins[i]) + "건").join(" · ")}`
    )}</p>` : "";
    const links = `<p>${external(v.explorer, tr("Open Explorer", "Explorer 열기"))} &nbsp; ${external(v.source, tr("Source data", "수록 원자료"))} ${v.official ? " &nbsp; " + external(v.official[3], tr("Acceptance stats", "채택 통계")) : ""}</p>`;

    if (kind === "unclassified") {
      const cov = venueCovered.get(v.id);
      const idx = [];
      for (let i = 0; i < cov.length; i++) if (cov[i] === 0) idx.push(i);
      const items = idx.map(i => ({venue: id, idx: i, title: titleData[id][i]}));
      showModal(
        tr(`${venueLabel(id)} · Untagged titles · ${fmt(idx.length)}`, `${venueLabel(id)} · 미분류 제목 · ${fmt(idx.length)}건`),
        trendBlock(v, "untagged", idx.length) +
        summaryBlock(venueNoteForCell(v, "untagged", idx.length), tr("Examples from untagged titles", "미분류 제목 요약")) +
        `<p>${tr(`Titles that did not pass the threshold for any of the 40 semantic topics (${pct(idx.length, v.count)} of ${fmt(v.count)}).`, `40개 의미 주제 중 임계값 이상으로 분류되지 않은 제목입니다. (${fmt(v.count)}건 중 ${pct(idx.length, v.count)})`)}</p>${links}`,
        items, `${id}-${editions.get(id)}-unclassified`, false, trendFor(v, "untagged", idx.length)
      );
      return;
    }

    if (kind === "kw") {
      const idx = kwIndices(id, category);
      const items = idx.map(i => ({venue: id, idx: i, title: titleData[id][i]}));
      showModal(
        tr(`${venueLabel(id)} · Keyword “${category}” · ${fmt(idx.length)}`, `${venueLabel(id)} · 키워드 “${category}” · ${fmt(idx.length)}건`),
        summaryBlock(keywordNote([v], category), tr("Keyword matches", "키워드 검색 결과")) + links,
        items, `${id}-${editions.get(id)}-kw`, false
      );
      return;
    }

    const dg = kind === "rank" && metric === "dgist";
    const label = kind === "rank" && metric === "titles" ? topic : category || "";
    const q = kind === "rank" && metric === "titles" ? term : "";
    const idx = dg ? v.dgist : matching(v, label, q);
    const items = idx.map(i => ({venue: id, idx: i, title: titleData[id][i]}));
    const displayLabel = label ? topicLabel(label) : "";
    const subtitle = [dg ? "DGIST" : displayLabel, q].filter(Boolean).join(" · ");
    showModal(
      tr(`${venueLabel(id)}${subtitle ? " · " + subtitle : ""} · ${fmt(idx.length)}`, `${venueLabel(id)}${subtitle ? " · " + subtitle : ""} · ${fmt(idx.length)}건`),
      label && !q && !dg && topicMap.has(label)
        ? trendBlock(v, label, idx.length) + summaryBlock(venueNoteForCell(v, label, idx.length),
            tr(`Title-based summary · ${fmt(idx.length)} of ${fmt(v.count)} (${pct(idx.length, v.count)})`,
               `제목 기반 요약 · 학회 전체 ${fmt(v.count)}건 중 ${fmt(idx.length)}건 (${pct(idx.length, v.count)})`)) +
          `<details><summary>${tr("Venue scope and sources", "학회 집계 기준과 출처")}</summary><p>${safe(venueNote(v))}</p>${teamSummary}${links}</details>`
        : `<p>${safe(venueNote(v))}</p>${teamSummary}${links}`,
      items,
      `${id}-${editions.get(id)}-titles`,
      false, !q && !dg ? trendFor(v, label, idx.length) : null
    );
  }

  function openPhraseModal(vid, canon, label) {
    ensureVenuePhrases();
    const v = chosen.find(x => x.id === vid);
    if (!v || !titleData) return;
    currentVenue = v;
    const idx = venuePhraseIndices.get(vid)?.get(canon) || [];
    const items = idx.map(i => ({venue: vid, idx: i, title: titleData[vid][i]}));
    showModal(
      tr(`${venueLabel(vid)} · Phrase “${label}” · ${fmt(idx.length)}`, `${venueLabel(vid)} · 특징 구문 “${label}” · ${fmt(idx.length)}건`),
      `<p>${tr(`Distinctive bigram extracted by smoothed log-odds Z-score vs. the other ${snapshot.venues.length - 1} venues (singular/plural merged).`, `나머지 ${snapshot.venues.length - 1}개 학회 대비 평활화 로그-오즈 Z점수로 추출된 고유 구문입니다. (단·복수형 통합 매칭)`)}</p><p>${external(v.explorer, tr("Open Explorer", "Explorer 열기"))} &nbsp; ${external(v.source, tr("Source data", "수록 원자료"))}</p>`,
      items,
      `${vid}-${editions.get(vid)}-phrase`,
      false
    );
  }

  function openCrossExtra(kw) {
    const items = [];
    currentVenue = null;
    for (const v of chosen) {
      const idx = kw ? kwIndices(v.id, kw) : Array.from(venueCovered.get(v.id).keys()).filter(i => !venueCovered.get(v.id)[i]);
      for (const i of idx) items.push({venue: v.id, idx: i, title: titleData[v.id][i]});
    }
    const label = kw ? tr(`Keyword “${kw}”`, `키워드 “${kw}”`) : tr("Untagged titles", "미분류 제목");
    showModal(
      tr(`All selected · ${label} · ${fmt(items.length)}`, `선택 학회 전체 · ${label} · ${fmt(items.length)}건`),
      summaryBlock(kw ? keywordNote(chosen, kw) : selectionNote("untagged"),
        kw ? tr("Keyword matches", "키워드 검색 결과") : tr("Examples from venues with the most untagged titles", "미분류 제목이 많은 학회의 연구 예시")),
      items, `${kw ? "keyword" : "untagged"}-${rangeText()}`, true
    );
  }

  function openCrossTopicModal(label) {
    if (!titleData) return;
    const resolved = resolveTopic(label);
    if (!resolved) return;
    currentVenue = null;
    const items = [];
    const counts = [];
    for (const v of chosen) {
      const idx = hits.get(v.id + "/" + resolved) || [];
      if (!idx.length) continue;
      counts.push({id: v.id, n: idx.length});
      for (const i of idx) items.push({venue: v.id, idx: i, title: titleData[v.id][i]});
    }
    counts.sort((a, b) => b.n - a.n);
    const more = counts.length > 8 ? tr(` +${counts.length - 8} more`, ` 외 ${counts.length - 8}곳`) : "";
    const breakdown = counts.slice(0, 8).map(c => `${safe(venueLabel(c.id))} ${fmt(c.n)}`).join(" · ") + more;
    showModal(
      tr(`All selected · ${topicLabel(resolved)} · ${fmt(items.length)}`, `선택 학회 전체 · ${resolved} · ${fmt(items.length)}건`),
      summaryBlock(selectionNote(resolved), tr("Examples from venues with the most matches", "해당 주제의 제목이 많은 학회에서 뽑은 예시")) +
      `<p><b>${tr("By venue:", "학회별 분포:")}</b> ${breakdown || tr("None", "없음")}</p>`,
      items,
      `topics-${rangeText()}-${resolved.replace(/[^\w가-힣]+/g, "_")}`,
      true
    );
  }

  function openCrossPairModal(labelA, labelB) {
    if (!titleData) return;
    currentVenue = null;
    const items = [];
    const counts = [];
    for (const v of chosen) {
      const a = hits.get(v.id + "/" + labelA) || [];
      const b = hits.get(v.id + "/" + labelB) || [];
      const both = intersectSorted(a, b);
      if (!both.length) continue;
      counts.push({id: v.id, n: both.length});
      for (const i of both) items.push({venue: v.id, idx: i, title: titleData[v.id][i]});
    }
    counts.sort((a, b) => b.n - a.n);
    const more = counts.length > 8 ? tr(` +${counts.length - 8} more`, ` 외 ${counts.length - 8}곳`) : "";
    const breakdown = counts.slice(0, 8).map(c => `${safe(venueLabel(c.id))} ${fmt(c.n)}`).join(" · ") + more;
    showModal(
      tr(`Co-occurring · ${topicLabel(labelA)} × ${topicLabel(labelB)} · ${fmt(items.length)}`, `융합 주제 · ${labelA} × ${labelB} · ${fmt(items.length)}건`),
      `<p>${tr("Papers assigned both topics.", "두 주제가 제목에 동시에 매칭된 논문입니다.")} <b>${tr("By venue:", "학회별 분포:")}</b> ${breakdown || tr("None", "없음")}</p>`,
      items,
      `pair-${rangeText()}-intersection`,
      true
    );
  }

  function appendMoreTitles() {
    if (renderedCount >= selected.length) return;
    const ol = $("ed-title-ol");
    if (!ol) return;
    const batch = selected.slice(renderedCount, renderedCount + BATCH_SIZE);
    ol.insertAdjacentHTML("beforeend", batch.map(item => {
      const direct = getPaperUrl(item.venue, item.idx);
      const href = direct || scholarUrl(item.title);
      const tag = direct ? linkBadge(direct) : "Scholar";
      const badge = `<span class="ed-link-tag${direct ? "" : " search"}">${safe(tag)} ↗</span>`;
      const venuePill = currentIsCross ? `<span class="ed-modal-venue">${safe(venueLabel(item.venue))}</span>` : "";
      return `<li>${venuePill}<a class="ed-paper-link" href="${safe(href)}" target="_blank" rel="noopener">${safe(item.title)} ${badge}</a></li>`;
    }).join(""));
    renderedCount += batch.length;
    $("ed-page").textContent = renderedCount < selected.length
      ? tr(`Showing ${fmt(renderedCount)} / ${fmt(selected.length)} · scroll down to load more`, `${fmt(renderedCount)} / ${fmt(selected.length)}건 표시 중 · 아래로 스크롤하면 계속 불러옵니다`)
      : tr(`Total ${fmt(selected.length)}`, `전체 ${fmt(selected.length)}건`);
  }

  function displayList() {
    const q = norm($("ed-in-list").value);
    const proofOnly = proofIds && $("ed-proof")?.checked;
    selected = currentList.filter(item => {
      if (proofOnly && !proofIds.has(item.idx)) return false;
      if (!q) return true;
      return currentIsCross
        ? norm(item.venue + " " + item.title).includes(q)
        : norm(item.title).includes(q);
    });
    renderedCount = 0;
    $("ed-titles").scrollTop = 0;
    $("ed-top").hidden = true;
    $("ed-save").disabled = !selected.length;
    if (!selected.length) {
      html("ed-titles", `<p>${tr("No matching titles.", "일치하는 제목이 없습니다.")}</p>`);
      $("ed-page").textContent = tr("0 titles", "0건");
      return;
    }
    html("ed-titles", '<ol id="ed-title-ol"></ol>');
    appendMoreTitles();
  }

  function csv(filename, rows) {
    const encode = x => '"' + String(x ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
    const file = new Blob(["\ufeff" + rows.map(row => row.map(encode).join(",")).join("\r\n")], {type: "text/csv;charset=utf-8"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = filename + ".csv";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  function exportStats() {
    const modeDict = modes();
    const cols = isKo()
      ? ["학회", "분야", "개막일", "수록 건수", "중복 제외 제목", "투고", "채택", "채택률", "소속 수록", "DGIST 표기", "저자 수록", "저자 중앙값", "저자 평균", "1-2명", "3-5명", "6-9명", "10명 이상", "선택 지표", "검색 조건", "선택 지표 값", "집계 범위", "Explorer", "출처", "채택 출처", ...topics.map(([, l]) => l + " 제목 수")]
      : ["Venue", "Field", "Start Date", "Listed Rows", "Unique Titles", "Submitted", "Accepted", "Acceptance Rate", "With Affiliation", "DGIST Matches", "With Authors", "Median Authors", "Mean Authors", "1-2 Authors", "3-5 Authors", "6-9 Authors", "10+ Authors", "Active Metric", "Filter Query", "Active Metric Value", "Coverage Note", "Explorer", "Source", "Acceptance Source", ...topics.map(([, l]) => topicLabel(l) + " Count")];
    csv(`conference-eda-${rangeText()}`, [cols, ...chosen.map(v => {
      const t = v.team, o = v.official;
      return [v.id, fieldName(v.group), v.day, v.rows, v.count, o?.[0], o?.[1], o ? pct(o[1], o[0]) : "", v.withAff || "", v.withAff ? v.dgist.length : "", t?.n, t?.median, t?.mean, ...(t?.bins || ["", "", "", ""]), modeDict[metric], metric === "titles" ? [topic ? topicLabel(topic) : "", term].filter(Boolean).join(" · ") : "", ranked.find(r => r.v === v)?.n, venueNote(v), v.explorer, v.source, o?.[3], ...topics.map((_, idx) => venueTopicCounts.get(v.id)?.[idx] ?? 0)];
    })]);
  }

  let toastTimer;
  function toast(s) {
    $("ed-toast").textContent = s;
    $("ed-toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("ed-toast").hidden = true, 1800);
  }

  function setScope(next, ids = []) {
    if (next === field && custom.join(",") === ids.join(",")) return;
    updateURL();
    history.pushState(null, "", location.href);
    field = next;
    custom = ids.length === snapshot.venues.length ? [] : ids;
    overview();
  }

  function bindPicker() {
    const picker = $("ed-picker");
    const inputs = [...picker.querySelectorAll('input[type=checkbox]')];
    const current = () => inputs.filter(e => e.checked).map(e => e.value);
    function update() {
      const n = current().length;
      $("ed-picked").textContent = tr(`${n} selected`, `${n}곳 선택`);
      $("ed-apply").disabled = !n;
    }
    $("ed-choose").onclick = () => {
      const ids = field === "all" ? custom : chosen.map(v => v.id);
      inputs.forEach(e => e.checked = ids.includes(e.value));
      update();
      picker.showModal();
      $("ed-options").scrollTop = 0;
    };
    $("ed-options").onchange = update;
    $("ed-cancel").onclick = () => picker.close();
    $("ed-select-all").onclick = () => { inputs.forEach(e => e.checked = true); update(); };
    $("ed-select-none").onclick = () => { inputs.forEach(e => e.checked = false); update(); };
    $("ed-apply").onclick = () => {
      const ids = current();
      if (!ids.length) return;
      picker.close();
      setScope("all", ids);
    };
  }

  function bindControls() {
    // A different year also changes the reference population for topic and peer comparisons.
    $("ed-year").value = activeYear;
    $("ed-year").onchange = e => {
      const next = new URL(location.href);
      if (e.target.value) next.searchParams.set("year", e.target.value);
      else next.searchParams.delete("year");
      if (isKo()) next.searchParams.set("lang", "ko");
      else next.searchParams.delete("lang");
      const query = $("ed-query").value.trim().slice(0, 100);
      if (query) next.searchParams.set("q", query); else next.searchParams.delete("q");
      next.searchParams.delete("month");
      next.hash = "";
      location.assign(next.href);
    };
    bindPicker();
    $("ed-query").oninput = e => {
      term = e.target.value.trim();
      clearTimeout(filterTimer);
      filterTimer = setTimeout(ranking, 100);
    };
    $("ed-topic").onchange = e => { topic = e.target.value; ranking(); };
    $("ed-reset").onclick = () => {
      $("ed-query").value = term = ""; $("ed-topic").value = topic = "";
      rankBy = "number"; ranking();
    };
    $("ed-export").onclick = () => { ranking(); exportStats(); };
    $("ed-share").onclick = async () => {
      updateURL();
      try { await navigator.clipboard.writeText(location.href); toast(tr("Link copied with current filters.", "선택 조건을 담은 링크를 복사했습니다.")); }
      catch { prompt(tr("Copy link", "링크 복사"), location.href); }
    };
    $("ed-in-list").oninput = () => displayList();
    $("ed-close").onclick = () => $("ed-modal").close();
    $("ed-titles").addEventListener("scroll", () => {
      const el = $("ed-titles");
      $("ed-top").hidden = el.scrollTop < 240;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 280 && renderedCount < selected.length) {
        appendMoreTitles();
      }
    });
    $("ed-top").onclick = () => $("ed-titles").scrollTo({top: 0, behavior: "smooth"});
    $("ed-save").onclick = () => {
      const fname = $("ed-save").dataset.filename || "titles";
      const rows = selected.map(item => [item.venue, item.title, getPaperUrl(item.venue, item.idx) || scholarUrl(item.title)]);
      csv(fname, [isKo() ? ["학회", "제목", "링크"] : ["Venue", "Title", "Link"], ...rows]);
    };
  }

  function wireOnce() {
    const hidePreview = () => { $("ed-preview").hidden = true; };
    window.addEventListener("scroll", hidePreview, {passive: true});
    window.addEventListener("resize", hidePreview);
    document.addEventListener("keydown", e => { if (e.key === "Escape") hidePreview(); });
    document.addEventListener("pointerdown", hidePreview);
    window.addEventListener("pageshow", () => {
      const el = $("ed-year");
      if (el) el.value = activeYear;
    });
    window.addEventListener("popstate", () => {
      const qLang = new URLSearchParams(location.search).get("lang");
      if (qLang === "ko" || qLang === "en") {
        window.APRL_LANG?.set(qLang, { updateUrl: false, dispatch: false });
      }
      if (page.search === location.search) return;
      for (const dialog of document.querySelectorAll("#eda dialog[open]")) dialog.close();
      clearTimeout(filterTimer);
      readURL();
      layout();
      bindControls();
      $("ed-export").disabled = !titleData;
      overview();
      if (titleData) renderTaxonomyDetails();
    });
    window.addEventListener("aprl:langchange", () => {
      for (const dialog of document.querySelectorAll("#eda dialog[open]")) dialog.close();
      clearTimeout(filterTimer);
      layout();
      bindControls();
      $("ed-export").disabled = !titleData;
      overview();
      if (titleData) renderTaxonomyDetails();
    });
    $("eda").addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      const d = b.dataset;
      if (d.field || d.group) {
        setScope(d.field || (field === d.group ? "all" : d.group));
      } else if (d.metric) {
        metric = d.metric; ranking();
        if (b.classList.contains("ed-dgist")) document.querySelector(".ed-volume").scrollIntoView();
      } else if (d.rank) { rankBy = d.rank; ranking(); }
      else if (d.month) { pickedMonth = +d.month; showMonth(pickedMonth); updateURL(); }
      else if (d.subview) { subview = d.subview; matrix(); }
      else if (d.family) { family = d.family; sortCol = ""; sortDir = "desc"; matrix(); }
      else if (d.unit) { measure = d.unit; matrix(); }
      else if (d.scale) { scaleMode = d.scale; matrix(); }
      else if (d.pair) { pairMode = d.pair; matrix(); }
      else if (d.tfam) { trendFamily = d.tfam; showAllTopics = false; matrix(); }
      else if (d.toggleAllTopics) { showAllTopics = !showAllTopics; matrix(); }
      else if (d.vsort) { venueSort = d.vsort; matrix(); }
      else if (d.kwDel) {
        const target = norm(d.kwDel);
        customKws = customKws.filter(k => norm(k) !== target);
        if (sortCol.startsWith("kw:") && norm(sortCol.slice(3)) === target) { sortCol = ""; sortDir = "desc"; }
        matrix();
      } else if ("column" in d) {
        const scroller = $("ed-matrix").querySelector(".ed-scroll");
        const x = scroller ? scroller.scrollLeft : 0;
        const col = d.column;
        if (sortCol !== col) {
          sortCol = col;
          sortDir = col === "__name__" ? "asc" : "desc";
        } else if ((col === "__name__" && sortDir === "asc") || (col !== "__name__" && sortDir === "desc")) {
          sortDir = col === "__name__" ? "desc" : "asc";
        } else {
          sortCol = "";
          sortDir = "desc";
        }
        matrix();
        const nextScroller = $("ed-matrix").querySelector(".ed-scroll");
        if (nextScroller) nextScroller.scrollLeft = x;
      } else if (d.compare) {
        const ids = d.compare.split(",").filter(Boolean);
        setScope("all", ids);
        $("ed-matrix").scrollIntoView();
      } else if (d.crossTopic) openCrossTopicModal(d.crossTopic);
      else if (d.crossKw || "crossUntagged" in d) openCrossExtra(d.crossKw);
      else if (d.pairA && d.pairB) openCrossPairModal(d.pairA, d.pairB);
      else if (d.phraseVenue) openPhraseModal(d.phraseVenue, d.phraseCanon, d.phraseLabel);
      else if (d.unclass) openList(d.unclass, "unclassified");
      else if (d.kwCell) openList(d.kwCell, "kw", d.kw);
      else if (d.cell) openList(d.cell, "cell", d.label);
      else if (d.all) openList(d.all, "team");
      else if (d.open) openList(d.open, "rank");
    });
  }

  function renderTaxonomyDetails() {
    const semDesc = new Map((semanticData?.topics || []).map(t => [t.label, t.desc]));
    const usingSem = !!semanticData?.venues && snapshot.venues.some(v => semanticData.venues[v.id]?.length === v.count);
    const modelName = semanticData?.model || "Qwen/Qwen3-Embedding-4B";
    const emb = semanticData?.embeddings;
    const embList = semanticData?.embeddingsList || [];
    const emb06b = embList.find(e => String(e.model || "").includes("0.6B")) || null;
    const embUrl = emb?.url || DEFAULT_EMB_URL;
    const emb06bUrl = emb06b?.url || DEFAULT_EMB_06B_URL;
    const embSize = emb?.sizeMB ? `${emb.sizeMB} MB` : "231.2 MB";
    const emb06bSize = emb06b?.sizeMB ? `${emb06b.sizeMB} MB` : "95.8 MB";
    const embDim = emb?.dim || 2560;
    const embCount = emb?.count || 51851;
    const embBtn = $("ed-emb-btn");
    if (embBtn) {
      embBtn.href = embUrl;
      embBtn.title = tr(
        `${modelName} embeddings for ${fmt(embCount)} unique titles · ${fmt(embDim)}-dim ${emb?.dtype || "float16"} (.npz · ${embSize})`,
        `${modelName} 전체 ${fmt(embCount)}개 고유 제목 임베딩 · ${fmt(embDim)}차원 ${emb?.dtype || "float16"} (.npz · ${embSize})`
      );
    }
    const embFoot = $("ed-emb-footer");
    if (embFoot) embFoot.href = embUrl;
    const embFoot06b = $("ed-emb-footer-06b");
    if (embFoot06b) embFoot06b.href = emb06bUrl;
    const famDict = topicFamilies();
    html("ed-taxonomy-body", `
      <div class="ed-emb-box">
        <div class="ed-flex between">
          <div>
            <b>${tr("Download embeddings &amp; topic tags", "임베딩 · 분류 파일 내려받기")}</b>
            <small>${tr(`${fmt(embCount)} unique titles · L2-normalized, pickle-free (.npz) · 4B (${fmt(embDim)}-dim) &amp; 0.6B (1,024-dim)`, `전체 ${fmt(embCount)}개 고유 제목 · L2 정규화, pickle-free (.npz) · 4B (${fmt(embDim)}차원) &amp; 0.6B (1,024차원)`)}</small>
          </div>
          <div class="ed-flex">
            <a class="ed-dl-btn primary" href="${safe(embUrl)}" target="_blank" rel="noopener">${tr(`4B (.npz · ${fmt(embDim)}d · ${safe(embSize)}) ↓`, `4B 임베딩 (.npz · ${fmt(embDim)}d · ${safe(embSize)}) ↓`)}</a>
            <a class="ed-dl-btn" href="${safe(emb06bUrl)}" target="_blank" rel="noopener">${tr(`0.6B (.npz · 1,024d · ${safe(emb06bSize)}) ↓`, `0.6B 임베딩 (.npz · 1,024d · ${safe(emb06bSize)}) ↓`)}</a>
            <a class="ed-dl-btn" href="eda/topics.json" download="topics.json">${tr("Topic JSON ↓", "주제 분류 JSON ↓")}</a>
          </div>
        </div>
        <pre><code>import numpy as np
data = np.load("${safe(emb?.file || "conference-embeddings-qwen3-4b-fp16.npz")}", allow_pickle=False)
embs = data["embeddings"].astype(np.float32)  # (${embCount}, ${embDim})
# Matryoshka slice: embs_1024 = embs[:, :1024]; embs_1024 /= np.linalg.norm(embs_1024, axis=1, keepdims=True)
titles, topics = data["titles"], data["topic_matrix"]  # (${embCount}, 40)</code></pre>
      </div>
      <div class="ed-method-notes">
        <p>${tr(
          `<b>① Semantic embedding classification (${safe(usingSem ? modelName : "regex fallback")})</b> · Each title is embedded into a ${fmt(embDim)}-dim vector and scored by max cosine similarity against <b>multi-prototype</b> positive anchors per topic. To curb homonym false positives (e.g., <code>Contrastive/Spatial Alignment</code> or <code>Control Barrier Functions</code> matching AI Alignment, or <code>AR</code> for autoregressive matching XR), <b>contrastive negative confounders</b> and hard vetoes are applied.`,
          `<b>① 의미 임베딩 분류 (${safe(usingSem ? modelName : "정규식 대체")})</b> · 단순 키워드 일치 대신 각 논문 제목을 ${fmt(embDim)}차원 의미 벡터로 임베딩하고, 주제별 <b>다중 프로토타입</b>(긍정 정의)과의 최대 코사인 유사도를 계산합니다. <code>Contrastive/Spatial Alignment</code>나 <code>Control Barrier Functions</code>가 <code>AI 정렬·안전·해석</code>에 섞이거나, <code>AR</code>(Autoregressive)·<code>Multi-Head Attention</code>이 <code>XR·가상환경</code>에 섞이는 동음이의어 오탐을 막기 위해 <b>대조 제외(Negative Confounder)</b> 프로토타입과 하드 거부(Veto)를 함께 적용합니다.`
        )}</p>
        <p>${tr(
          `<b>② Per-topic Z-score calibration &amp; multi-label</b> · Similarity scores are standardized per topic across the corpus; up to <b>3 topics per paper</b> are kept when passing both absolute similarity floors and competition margins. Unlisted venues fall back to regex rules.`,
          `<b>② 주제별 Z-점수 보정 &amp; 다중 라벨</b> · 주제마다 유사도 분포가 다르므로 전체 코퍼스 기준 Z-점수로 표준화한 뒤, 절대 유사도 하한과 경쟁 마진을 통과한 주제만 <b>논문당 최대 3개</b>까지 부여합니다. 사전 미포함 학회는 정규식 규칙으로 자동 대체합니다.`
        )}</p>
        <p>${tr(
          `<b>③ Lift (distinctiveness)</b> · <code>(topic share in venue) ÷ (baseline topic share)</code>. Baseline is the selected venues' average when ≥2 venues are chosen, or all ${snapshot.venues.length} venues otherwise. 1.0× equals average; ≥2.0× indicates strong specialization. Cells with fewer than 3 papers are dimmed to reduce noise.`,
          `<b>③ 특화도 (Lift)</b> · <code>(학회 내 주제 비중) ÷ (기준 전체 주제 비중)</code>입니다. 선택 학회가 2곳 이상이면 선택 학회 전체 평균을, 1곳이면 전체 ${snapshot.venues.length}개 학회 평균을 기준으로 삼습니다. 1.0×는 평균, 2.0× 이상은 해당 학회에 강하게 집중된 주제입니다. 표본이 3건 미만이면 색 강도를 낮춰 과장을 줄입니다.`
        )}</p>
        <p>${tr(
          `<b>④ Co-occurrence, key phrases &amp; similarity</b> · Topic pairs measure co-assignment counts and lift relative to independence. Distinctive venue phrases are bigrams ranked by <b>smoothed log-odds Z-score</b> against the other ${snapshot.venues.length - 1} venues. Similar venues use <b>cosine similarity</b> over 40-topic share vectors.`,
          `<b>④ 주제 융합 · 특징 구문 · 유사 학회</b> · 융합 조합은 같은 제목에 두 의미 주제가 함께 부여된 빈도와 기대값 대비 Lift입니다. 학회별 특징 구문은 나머지 ${snapshot.venues.length - 1}개 학회 대비 <b>평활화 로그-오즈 Z점수</b>로 자동 추출한 2단어 구문이며, 유사 학회는 40개 주제 비중 벡터의 <b>코사인 유사도</b>입니다.`
        )}</p>
      </div>
      <div class="ed-taxonomy-list">
        ${familyOrder.map(fk => `
          <div class="ed-tax-group">
            <h3>${swatch(fk === "ai" ? "ml" : fk === "robot" ? "robotics" : fk === "space" ? "geospatial" : fk)}${safe(famDict[fk])}</h3>
            ${topics.filter(t => t[0] === fk).map(([, key, pos, neg]) => {
              const label = topicLabel(key);
              const desc = topicDesc(key, semDesc);
              return desc && usingSem
                ? `<p><b>${safe(label)}</b> · ${safe(desc)}</p>`
                : `<p><b>${safe(label)}</b> <code>${safe(pos.source)}</code>${neg ? `<span class="ed-neg-tag">${tr("Exclude", "제외")}</span> <code class="ed-neg-code">${safe(neg.source)}</code>` : ""}</p>`;
            }).join("")}
          </div>
        `).join("")}
      </div>
    `);
  }

  async function getJSON(name, ver = "20261227-41") {
    const r = await fetch("eda/" + name + ".json?v=" + ver);
    if (!r.ok) throw Error(r.status);
    return r.json();
  }

  async function init() {
    snapshot = await getJSON("summary");
    editions = new Map(snapshot.venues.map(v => [v.id, v.day.slice(0, 4)]));
    years = [...new Set(editions.values())].sort().reverse();
    const requestedYear = new URLSearchParams(location.search).get("year");
    activeYear = years.includes(requestedYear) ? requestedYear : "";
    if (activeYear) snapshot.venues = snapshot.venues.filter(v => editions.get(v.id) === activeYear);
    readURL();
    layout(); bindControls(); wireOnce();
    $("ed-export").disabled = true;
    overview();
    const [trends, notes, loadedTitles, loadedTopics] = await Promise.all([
      getJSON("cell-trends", "20261227-v2").catch(() => null),
      getJSON("cell-summaries", "20261227-1").catch(() => null),
      getJSON("titles"),
      getJSON("topics", "20261227-sem4b").catch(() => null)
    ]);
    titleData = loadedTitles;
    semanticData = loadedTopics;
    if (notes && notes.asOf === snapshot.asOf && notes.asOf === semanticData?.asOf && notes.model === semanticData.model) {
      cellNotes = notes;
      if (trends?.asOf === notes.asOf && trends.model === notes.model) cellTrends = trends;
    }
    for (const v of snapshot.venues) {
      if (titleData[v.id]?.length !== v.count) throw Error("Data mismatch");
      titleKeys.set(v.id, titleData[v.id].map(norm));
    }
    buildIndex();
    renderTaxonomyDetails();
    $("ed-export").disabled = false;
    ranking();
    matrix();
    linkPromise = getJSON("links", "20261227-1").then(d => { linkData = d; }).catch(() => null);
    if (["ed-accept", "ed-team", "ed-matrix"].includes(jumpTo)) {
      $(jumpTo).scrollIntoView({behavior: params.has("cell") ? "instant" : "auto"});
    }
    // A shared cell link opens once. Closing it leaves a normal comparison URL.
    if (params.has("cell")) {
      const [vid, tid] = params.get("cell").split(",");
      const v = chosen.find(v => v.id === vid);
      const tag = /^\d+$/.test(tid) ? topics[Number(tid)]?.[1] : "";
      const untagged = tid === "-1" || tid === "untagged";
      if (v && (untagged || tag)) {
        openList(v.id, untagged ? "unclassified" : "cell", tag);
        $("ed-modal").addEventListener("close", () => {
          params.delete("cell");
          updateURL();
        }, {once: true});
      }
    }
  }

  init().catch(e => {
    console.error(e);
    const homeHref = isKo() ? "./?lang=ko" : "./";
    const retryHref = isKo() ? "?view=eda&lang=ko" : "?view=eda";
    html("eda", `<p class="loading">${tr("Failed to load statistics.", "통계를 불러오지 못했습니다.")} <a href="${retryHref}">${tr("Reload", "새로고침")}</a> · <a href="${homeHref}">${tr("Conference list", "학회 목록")}</a></p>`);
  });
})();
