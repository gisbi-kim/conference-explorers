/* Bilingual (EN / KO) dictionary for APRL Conference Explorers EDA view. */
(() => {
  "use strict";

  window.EDA_I18N = {
    fields: {
      en: {
        all: "All",
        core: "Core 4 Robotics",
        robotics: "Robotics",
        control: "Control & Systems",
        mobility: "Mobility & Nav",
        vision: "Computer Vision",
        graphics: "Graphics & XR",
        geospatial: "Geospatial",
        ml: "Machine Learning"
      },
      ko: {
        all: "전체",
        core: "로봇 주요 4개",
        robotics: "로보틱스",
        control: "제어·시스템",
        mobility: "이동·항법·교통",
        vision: "컴퓨터 비전",
        graphics: "그래픽스·XR",
        geospatial: "공간정보",
        ml: "머신러닝"
      }
    },
    modes: {
      en: {
        titles: "Unique titles",
        rows: "Listed rows",
        official: "Accepted",
        dgist: "DGIST affil."
      },
      ko: {
        titles: "제목 수",
        rows: "수록 건수",
        official: "채택 수",
        dgist: "DGIST 소속"
      }
    },
    rankModes: {
      en: { number: "By count", share: "By share" },
      ko: { number: "건수순", share: "비중순" }
    },
    topicFamilies: {
      en: {
        top: "Top topics",
        ai: "AI & Foundation",
        vision: "Vision, Gen & Sci",
        robot: "Robotics & Embodied",
        control: "Control & Driving",
        space: "Spatial, Graphics & XR"
      },
      ko: {
        top: "핵심 상위",
        ai: "AI·파운데이션",
        vision: "비전·생성·과학",
        robot: "로봇·임바디드",
        control: "제어·자율주행",
        space: "공간·그래픽스·XR"
      }
    },
    topicsEn: {
      // AI & Foundation (8)
      "LLM": {
        label: "LLM",
        desc: "Large language models (LLMs), pretraining, tokenizers, context extension, decoding, and prompting"
      },
      "VLM·멀티모달": {
        label: "VLM & Multimodal",
        desc: "Vision-language models (VLM/MLLM), multimodal understanding, and cross-modal representation learning"
      },
      "추론·CoT": {
        label: "Reasoning & CoT",
        desc: "Step-by-step reasoning (CoT), math/logic/visual reasoning, and test-time thinking models"
      },
      "에이전트": {
        label: "Agents",
        desc: "LLM agents, tool use, multiagent systems, game theory, and mechanism design"
      },
      "강화학습": {
        label: "Reinforcement Learning",
        desc: "Reinforcement learning (RL), RLHF/GRPO/PPO, offline RL, multiagent RL, and bandits"
      },
      "확산·Flow": {
        label: "Diffusion & Flow",
        desc: "Generative diffusion models (Diffusion/DDPM), flow matching, and score-based generation"
      },
      "AI 정렬·안전·해석": {
        label: "Alignment & Safety",
        desc: "AI/LLM alignment, jailbreak and adversarial defense, privacy, interpretability, and hallucination checks"
      },
      "효율·적응": {
        label: "Efficiency & Adaptation",
        desc: "Compression, quantization, pruning, distillation, LoRA fine-tuning, KV cache, RAG, and adaptation"
      },

      // Vision, Gen & Sci (8)
      "이미지·비디오 생성": {
        label: "Image/Video Gen.",
        desc: "Text-to-image/video generation, editing, inpainting, and synthetic media"
      },
      "비디오 이해": {
        label: "Video Understanding",
        desc: "Video understanding, action recognition, egocentric video, and temporal video QA"
      },
      "탐지·세그멘테이션": {
        label: "Detection & Seg.",
        desc: "Object detection, 3D detection, semantic/instance/panoptic segmentation, and anomaly detection"
      },
      "자세·깊이·추적": {
        label: "Pose, Depth & Tracking",
        desc: "6DoF/human pose estimation, depth estimation, optical/scene flow, and multi-object tracking"
      },
      "복원·화질개선": {
        label: "Restoration & Enh.",
        desc: "Super-resolution, denoising, deblurring, low-light enhancement, compression, and imaging restoration"
      },
      "3D·Gaussian": {
        label: "3D & Gaussian",
        desc: "3D/4D Gaussian Splatting, NeRF, 3D scene/surface reconstruction, and geometric representations"
      },
      "의료·바이오·과학": {
        label: "Medical, Bio & Sci",
        desc: "Medical imaging, molecules/proteins/drug discovery, neuroscience/EEG, climate, and scientific AI (PDE)"
      },
      "시계열·그래프": {
        label: "Time Series & Graphs",
        desc: "Time-series forecasting, graph neural networks (GNNs), knowledge graphs, causality, federated learning, and tabular"
      },

      // Robotics & Embodied (8)
      "조작·파지": {
        label: "Manipulation & Grasp",
        desc: "Robotic manipulation, grasping, bimanual/dexterous hands, tactile sensing, and deformable/articulated objects"
      },
      "VLA·임바디드": {
        label: "VLA & Embodied",
        desc: "VLAs, robot foundation models, world models, embodied AI, and action chunking"
      },
      "휴머노이드·보행": {
        label: "Humanoids & Locomotion",
        desc: "Humanoids, bipedal/quadrupedal locomotion, whole-body control, exoskeletons, and gait dynamics"
      },
      "모방·정책학습": {
        label: "Imitation & Policy",
        desc: "Imitation learning, behavior cloning, teleoperation data collection, and sim-to-real policy transfer"
      },
      "내비게이션·경로": {
        label: "Navigation & Planning",
        desc: "Robot navigation, VLN, path/motion/trajectory planning, TAMP, obstacle avoidance, and exploration"
      },
      "SLAM·위치추정": {
        label: "SLAM & Localization",
        desc: "SLAM, visual/LiDAR/inertial odometry (VIO/LIO), place recognition, GNSS/PNT, and UWB"
      },
      "드론·특수로봇": {
        label: "Aerial, Marine & Field",
        desc: "Drones/UAVs, marine/underwater robots (AUV/ROV/OCEANS), space, soft, surgical, and disaster robots"
      },
      "HRI·협업로봇": {
        label: "HRI & Cobots",
        desc: "Human-robot interaction (HRI), social/assistive robots, cobots, rehabilitation, haptics, and trust"
      },

      // Control & Driving (8)
      "예측·최적제어": {
        label: "MPC & Optimal Ctrl",
        desc: "Model predictive control (MPC), optimal control (LQR/LQG/DDP), trajectory optimization, and receding horizon"
      },
      "비선형·강인·적응": {
        label: "Nonlinear & Robust Ctrl",
        desc: "Nonlinear, sliding-mode, adaptive, and robust control, Lyapunov stability, impedance, and PID"
      },
      "안전제어·CBF": {
        label: "Safe Control & CBF",
        desc: "Control barrier functions (CBF), safety filters, reachability, formal verification, and fault diagnosis"
      },
      "분산·네트워크제어": {
        label: "Distributed & MAS Ctrl",
        desc: "Distributed control, consensus, formation/swarm, event-triggered control, and cyber-physical systems (CPS)"
      },
      "상태추정·시스템식별": {
        label: "State Est. & SysID",
        desc: "State estimation, Kalman filters (EKF/UKF), observers, system identification, and sensor fusion"
      },
      "자율주행": {
        label: "Autonomous Driving",
        desc: "Autonomous driving (E2E/ADAS), autonomous racing, V2X cooperative driving, and driving decisions"
      },
      "교통·궤적예측": {
        label: "Traffic & Motion Pred.",
        desc: "Traffic flow/signal control, intersections/lanes, pedestrian/vehicle trajectory prediction, and risk assessment"
      },
      "에너지·산업시스템": {
        label: "Energy & Industrial",
        desc: "Industrial automation/scheduling (CASE), mechatronics (AIM), power grids, batteries, and digital twins"
      },

      // Spatial, Graphics & XR (8)
      "LiDAR·포인트클라우드": {
        label: "LiDAR & Point Clouds",
        desc: "LiDAR, point clouds, laser scanning, RGB-D, and 4D radar point clouds"
      },
      "원격탐사·위성": {
        label: "Remote Sensing",
        desc: "Remote sensing, satellite/aerial imagery, hyperspectral/SAR, land cover, and agriculture/disaster monitoring"
      },
      "사진측량·도시매핑": {
        label: "Photogrammetry & GIS",
        desc: "Photogrammetry, 3D city models, GIS/geospatial, BIM, cultural heritage, and infrastructure mapping"
      },
      "XR·가상환경": {
        label: "XR & Virtual Env.",
        desc: "VR/AR/MR/XR, HMDs/headsets, immersive spatial computing, and redirected walking"
      },
      "렌더링·조명·재질": {
        label: "Rendering & Lighting",
        desc: "Ray/path tracing, physically based rendering, shading, materials (BRDF), lighting, and relighting"
      },
      "애니메이션·아바타": {
        label: "Animation & Avatars",
        desc: "Digital humans, avatars, human motion generation/retargeting, and cloth/fluid physics simulation"
      },
      "시각화·인터랙션": {
        label: "Viz & Interaction",
        desc: "Data/scientific visualization, eye-tracking/gesture UI, user studies, and immersive interfaces"
      },
      "데이터·벤치마크": {
        label: "Data & Benchmarks",
        desc: "Large-scale datasets, benchmarks, evaluation suites, surveys, and reproducibility/leaderboards"
      }
    },
    subviews: {
      en: {
        matrix: "Venue × Topic Matrix",
        trends: "Topic Ranking & Co-occurrence",
        venues: "Venue Signatures"
      },
      ko: {
        matrix: "학회 × 주제 행렬",
        trends: "주제 랭킹 · 융합",
        venues: "학회별 시그니처"
      }
    },
    unitLabels: {
      en: { pct: "Share", n: "Count", lift: "Lift" },
      ko: { pct: "비중", n: "건수", lift: "특화도" }
    },
    scaleLabels: {
      en: { col: "Per column", global: "Whole table" },
      ko: { col: "열별 기준", global: "표 전체 기준" }
    },
    pairModes: {
      en: { count: "By co-occurrence", lift: "By lift" },
      ko: { count: "동시 출현 건수순", lift: "결합 강도순 (Lift)" }
    },
    venueSorts: {
      en: { size: "Size", cov: "Coverage", lift: "Distinctiveness" },
      ko: { size: "규모순", cov: "분류율순", lift: "특화 집중도순" }
    },
    teamBands: {
      en: ["1–2", "3–5", "6–9", "10+"],
      ko: ["1–2명", "3–5명", "6–9명", "10명 이상"]
    },
    monthNames: {
      en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      ko: ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"]
    },
    venueNotesEn: {
      "3DV": "All 22 oral papers were also presented as posters. Each paper is counted once via poster sessions.",
      "AAAI": "Includes 4,149 Main Track, 106 AI Alignment, and 162 AI for Social Impact papers. Side events and senior talks are excluded.",
      "AAMAS": "647 entries including 338 full papers and 185 extended abstracts. One title shared by a full paper and doctoral consortium entry is merged in title stats and excluded from team-size stats.",
      "ACCV": "409 main-conference oral and poster slots consolidated into 373 papers by ID. All 36 orals also had poster presentations.",
      "AIM": "442 presentations across 83 sessions with 2 repeated papers counted once. Includes 20 journal presentations.",
      "BMVC": "404 of 405 listed papers have schedules. Acceptance rate is omitted because organizer announcements and society figures differ.",
      "CVPR": "The paper list indexed in the Explorer differs in snapshot timing and scope from the conference's final acceptance report.",
      "CoRL": "780 presentation slots merged into 687 unique paper IDs.",
      "ECCV": "Titles extracted from the public listing saved on August 21.",
      "HRI": "Includes reports, demos, videos, and student works. 3 titles appearing in both paper and video tracks were merged.",
      "Humanoids": "24 oral and 126 interactive presentations based on the tentative programme.",
      "ICCAS": "269 oral and 345 poster presentations from the tentative programme.",
      "ICCV": "Accepted main-conference papers for 2025. Every paper, including 64 orals, is counted once by poster session.",
      "ICLR": "The public listing contains 5,356 papers, differing by 1 from the official acceptance count.",
      "ICML": "Public listing containing 6,346 regular papers, 213 position papers, and 75 journal presentations.",
      "ICRA": "Includes additional presentations and Late-Breaking entries beyond regular accepted submissions.",
      "ICROS": "Author-indexed entries grouped by paper ID. Includes Korean-language titles.",
      "IEEE CASE": "318 regular-session, 190 special-session, and 16 best-paper-session entries. Best-paper session placement does not imply an award.",
      "IEEE VR": "228 unified-review acceptances (160 TVCG special issue, 68 conference proceedings) plus 19 separate journal presentations (247 total).",
      "IFAC": "Merged 422 pairs listed separately as short talks and posters. Includes invited presentations.",
      "ION GNSS+": "262 papers from main proceedings pages 1–3,647: 190 in-person, 34 alternates, and 38 on-demand.",
      "IROS": "Indexes the full programme, which differs in scope from regular-submission acceptances.",
      "ISMAR": "78 conference-proceedings papers, 120 TVCG special-issue papers, and 18 other TVCG presentations. Workshops and posters are excluded.",
      "ISPRS": "345 Annals and 576 Archives papers across 10 Toronto Congress volumes. 10 prefaces are excluded.",
      "ISRR": "47 presentations across 9 main technical paper sessions.",
      "ITSC": "Includes 131 online-replay entries. Some listings show presenters only, so it is excluded from author-count comparisons.",
      "IV": "321 programme entries and 29 workshop papers, including 12 journal presentations. Excluded from author-count comparisons due to incomplete presenter lists.",
      "MFI": "53 paper presentations from the official programme. Tutorials and keynotes are excluded.",
      "NeurIPS": "Uses the official listing snapshot from October 19, excluding 2,416 records only in earlier snapshots. Distinct from December main-conference acceptance totals.",
      "OCEANS Monterey": "222 oral talks, 147 regular posters, and 22 student posters. Student posters presented on two days are counted once.",
      "OCEANS Sanya": "411 oral talks and 55 posters. Team-size stats include only the 452 papers with verified published author lists.",
      "ROBIO": "316 posters and 140 oral talks. The 20 award-session talks are included in the oral count.",
      "RSS": "Public accepted-papers list.",
      "RiTA": "Covers 7 technical paper sessions. 4 keynote and invited talks are excluded.",
      "RoboSoft": "140 regular papers, 18 transferred papers, and 192 extended abstracts. 168 combined oral/exhibition entries are counted once.",
      "SIGGRAPH Asia": "339 technical papers presented across 55 sessions. Includes rollover and journal talks, differing from the 228 conference + 94 journal newly accepted total.",
      "SSRR": "Accepted presentations across 7 paper sessions.",
      "UR": "Includes regular/award sessions, work-in-progress, and late-breaking results.",
      "WACV": "All 85 oral talks were also presented as posters and are deduplicated by DOI.",
      "WAFR": "Presentations from 10 official paper sessions.",
      "iSpaRo": "Preliminary joint programme with 98 iSpaRo and 126 i-SAIRAS entries. Presenter-only metadata, so excluded from author-count comparisons."
    },
    officialKindsEn: {
      "ICCV": "2025 valid submissions",
      "IEEE VR": "Unified review · VRSJ report",
      "RoboSoft": "Regular submissions only",
      "SIGGRAPH Asia": "Total incl. 2 withdrawn",
      "3DV": "Valid regular submissions",
      "ACCV": "As of Nov 18",
      "WACV": "Valid (both rounds)",
      "ECCV": "Publisher proceedings",
      "ICRA": "Regular submissions",
      "IROS": "Regular submissions",
      "CoRL": "Valid submissions",
      "ICLR": "Compliant submissions",
      "ICML": "Conference presentations",
      "CVPR": "Reviewed submissions",
      "NeurIPS": "Main-track valid"
    }
  };
})();
