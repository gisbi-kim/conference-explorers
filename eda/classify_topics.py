"""Semantic multi-label topic classifier for Conference Explorers EDA.

Uses Qwen/Qwen3-Embedding-0.6B with multi-prototype positive definitions,
contrastive negative confounders for polysemous topics, per-topic z-score
calibration, and multi-label competition margins (up to 3 topics per title).

Outputs compact eda/topics.json indexed identically to eda/titles.json.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import numpy as np

HERE = Path(__file__).resolve().parent
MODEL_ID = "Qwen/Qwen3-Embedding-0.6B"
DEFAULT_LOCAL_SNAPSHOT = (
    Path.home()
    / ".cache"
    / "huggingface"
    / "hub"
    / "models--Qwen--Qwen3-Embedding-0.6B"
    / "snapshots"
    / "97b0c614be4d77ee51c0cef4e5f07c00f9eb65b3"
)

QUERY_INSTRUCT = (
    "Instruct: Given a research topic definition, retrieve academic paper titles "
    "whose core contribution belongs to this research topic, ignoring unrelated "
    "homonyms from other domains\nQuery: "
)

# 40 semantic topics: 5 families x 8 topics
# Each entry: dict(family, label, desc, pos=[...], neg=[...])
TOPICS: list[dict[str, Any]] = [
    # ==================== AI·파운데이션 (0..7) ====================
    {
        "family": "ai",
        "label": "LLM",
        "desc": "거대언어모델(LLM)·사전학습·토크나이저·컨텍스트 확장·디코딩·프롬프팅",
        "pos": [
            "Large language models (LLMs), autoregressive language modeling, pretraining, scaling laws, and next-token prediction",
            "LLM prompting, instruction tuning, in-context learning, long-context memory, decoding, and text generation",
            "Small language models, multilingual language models, code LLMs, and Transformer language architectures",
        ],
        "neg": [
            "Vision-language-action policies for robotic manipulation and motor control",
            "Image generation, 3D Gaussian splatting, or video synthesis without language modeling",
        ],
    },
    {
        "family": "ai",
        "label": "VLM·멀티모달",
        "desc": "비전-언어 모델(VLM/MLLM)·멀티모달 이해·교차모달 표현 학습",
        "pos": [
            "Vision-language models (VLMs), multimodal large language models (MLLMs), visual question answering, and image captioning",
            "Cross-modal representation learning, vision-language pretraining, CLIP-style contrastive multimodal alignment, and audio-visual understanding",
            "Omni-modal and video-language foundation models combining text, images, audio, and 3D perception",
        ],
        "neg": [
            "Multi-sensor LiDAR-radar-camera fusion for autonomous vehicle odometry or tracking",
            "Vision-language-action (VLA) robotic arm manipulation and physical robot execution",
        ],
    },
    {
        "family": "ai",
        "label": "추론·CoT",
        "desc": "단계적 추론(CoT)·수학/논리/시각 추론·테스트타임 사고 모델",
        "pos": [
            "Chain-of-thought (CoT) reasoning, step-by-step logical deduction, mathematical theorem proving, and complex problem solving in AI",
            "Reasoning language models, test-time compute scaling, tree search over thoughts, self-reflection, and verification for reasoning",
            "Visual reasoning, spatial reasoning, scientific reasoning, and neuro-symbolic logical inference benchmarks",
        ],
        "neg": [
            "Fast inference latency optimization, GPU kernel speedup, or quantization throughput without reasoning tasks",
        ],
    },
    {
        "family": "ai",
        "label": "에이전트",
        "desc": "LLM 에이전트·도구 사용·멀티에이전트 시스템·게임이론·메커니즘 설계",
        "pos": [
            "Autonomous LLM agents, tool-use agents, coding agents, web/GUI agents, agentic workflows, and planning with memory",
            "Multi-agent systems (MAS), cooperative and competitive multi-agent coordination, communication protocols, and negotiation",
            "Algorithmic game theory, Nash equilibrium, mechanism design, auction theory, social choice, and coalition formation",
        ],
        "neg": [
            "Chemical agents, contrast agents, therapeutic agents, or biological infectious agents in medicine",
            "Single-robot physical SLAM, grasping hardware, or mechanical actuator design",
        ],
    },
    {
        "family": "ai",
        "label": "강화학습",
        "desc": "강화학습(RL)·RLHF/GRPO/PPO·오프라인 RL·다중에이전트 RL·밴딧",
        "pos": [
            "Reinforcement learning (RL), Markov decision processes, policy gradient, PPO, GRPO, Q-learning, and actor-critic algorithms",
            "Offline reinforcement learning, model-based RL, multi-agent reinforcement learning (MARL), exploration, and reward shaping",
            "Multi-armed bandits, regret minimization, sample complexity, and theoretical RL foundations",
        ],
        "neg": [
            "Pure supervised imitation learning or behavioral cloning without reward optimization",
        ],
    },
    {
        "family": "ai",
        "label": "확산·Flow",
        "desc": "생성형 확산 모델(Diffusion/DDPM)·Flow Matching·스코어 기반 생성",
        "pos": [
            "Generative diffusion models, latent diffusion, masked or discrete diffusion, diffusion transformers (DiT), DDPM, and DDIM",
            "Flow matching, rectified flow, continuous normalizing flows, consistency models, and score-based generative modeling",
            "Diffusion policies and flow-based generative trajectory sampling",
        ],
        "neg": [
            "Diffusion MRI, diffusion tensor imaging (DTI), or medical tractography",
            "Physical heat diffusion, thermal diffusion, reaction-diffusion PDEs, molecular/chemical diffusion, or opinion diffusion in networks",
        ],
    },
    {
        "family": "ai",
        "label": "AI 정렬·안전·해석",
        "desc": "AI/LLM 가치 정렬·탈옥/적대적 방어·프라이버시·설명가능성·환각 검증",
        "pos": [
            "Large language model alignment, RLHF, human preference alignment, value alignment, reward modeling, and helpful-harmless AI alignment",
            "AI safety, LLM jailbreak defense, red teaming, adversarial attacks, backdoor defense, machine unlearning, watermarking, and differential privacy in ML",
            "LLM factual hallucination detection, faithfulness, mechanistic interpretability, explainable AI (XAI), circuit discovery, bias and fairness auditing",
        ],
        "neg": [
            "Feature alignment, spatial alignment, temporal alignment, cross-modal representation alignment, contrastive alignment, image registration, sequence alignment",
            "Robot physical safety, control barrier functions (CBF), safe sets, safety filtering, collision avoidance, safe trajectory planning, safety-critical control, traffic safety",
            "Panoramic view hallucination, 3D scene hallucination, novel view synthesis, image and video generation",
        ],
    },
    {
        "family": "ai",
        "label": "효율·적응",
        "desc": "경량화·양자화·프루닝·지식증류·LoRA 파인튜닝·KV 캐시·RAG·적응",
        "pos": [
            "Model compression, neural network quantization, pruning, sparsity, knowledge distillation, and efficient inference acceleration",
            "Parameter-efficient fine-tuning (LoRA), post-training, model merging, domain adaptation, continual learning, and test-time adaptation",
            "KV cache compression, speculative decoding, token pruning, efficient attention, and retrieval-augmented generation (RAG)",
        ],
        "neg": [
            "Adaptive nonlinear control laws, adaptive PID, or sliding mode observers in physical dynamical systems",
        ],
    },

    # ==================== 비전·생성·과학 (8..15) ====================
    {
        "family": "vision",
        "label": "이미지·비디오 생성",
        "desc": "텍스트→이미지/비디오 생성·편집·인페인팅·합성 미디어",
        "pos": [
            "Text-to-image generation, image synthesis, image editing, stylization, personalization, and controllable visual generation",
            "Text-to-video generation, image-to-video synthesis, video editing, long video generation, and talking head or portrait animation",
            "Novel view synthesis, panoramic street-view generation, outpainting, and generative visual content creation",
        ],
        "neg": [
            "Motion trajectory generation for robot arms or collision-free manipulator path planning",
            "Synthetic dataset generation solely for robotics control policies",
        ],
    },
    {
        "family": "vision",
        "label": "비디오 이해",
        "desc": "비디오 이해·행동 인식·1인칭(Egocentric) 영상·시계열 영상 QA",
        "pos": [
            "Video understanding, video question answering, long-video comprehension, streaming video analysis, and temporal reasoning in video",
            "Action recognition, temporal action detection, event understanding, and egocentric first-person video perception",
            "Video captioning, video retrieval, video summarization, and dynamic scene understanding over time",
        ],
        "neg": [
            "Text-to-video generation or video diffusion synthesis without video understanding",
            "Video restoration, super-resolution, or video compression codec hardware",
        ],
    },
    {
        "family": "vision",
        "label": "탐지·세그멘테이션",
        "desc": "객체 탐지·3D 검출·시맨틱/인스턴스/파놉틱 세그멘테이션·이상 탐지",
        "pos": [
            "Object detection, 3D object detection, open-vocabulary detection, small object detection, and visual recognition",
            "Semantic segmentation, instance segmentation, panoptic segmentation, referring segmentation, and interactive image segmentation",
            "Visual anomaly detection, defect inspection, industrial surface defect detection, and change detection in imagery",
        ],
        "neg": [
            "Fault diagnosis in motors, cyber-attack detection in control networks, or radar target tracking filters",
        ],
    },
    {
        "family": "vision",
        "label": "자세·깊이·추적",
        "desc": "자세 추정(6DoF/인체)·깊이 추정·광학/씬 플로우·다중 객체 추적",
        "pos": [
            "6DoF object pose estimation, human pose estimation, hand pose estimation, and camera pose calibration",
            "Monocular depth estimation, stereo matching, multi-view depth prediction, optical flow, and 3D scene flow estimation",
            "Multi-object tracking (MOT), single-object visual tracking, feature matching, image correspondence, and keypoint extraction",
        ],
        "neg": [
            "Robot trajectory tracking control, reference signal tracking, or Lyapunov path-following control",
        ],
    },
    {
        "family": "vision",
        "label": "복원·화질개선",
        "desc": "초해상도·디노이징·디블러·저조도 보정·영상 압축·이미징 센서 복원",
        "pos": [
            "Image and video restoration, super-resolution, denoising, deblurring, dehazing, deraining, and low-light enhancement",
            "Image inpainting, artifact removal, high dynamic range (HDR) imaging, colorization, white balance, and computational photography",
            "Event camera reconstruction, image/video compression codecs, MRI reconstruction, and inverse imaging problems",
        ],
        "neg": [
            "3D mesh or scene geometry reconstruction from multi-view images or LiDAR point clouds",
        ],
    },
    {
        "family": "vision",
        "label": "3D·Gaussian",
        "desc": "3D/4D Gaussian Splatting·NeRF·3D 장면/표면 재구성·기하 표현",
        "pos": [
            "3D Gaussian Splatting (3DGS), 4D Gaussian Splatting, 2DGS, Neural Radiance Fields (NeRF), and neural implicit scene representations",
            "3D scene reconstruction, surface reconstruction, multi-view 3D reconstruction, mesh generation, and geometric deep learning",
            "3D object generation, shape completion, point-based radiance fields, and feed-forward 3D foundation models",
        ],
        "neg": [
            "Pure 2D image editing or Gaussian process regression in statistics and machine learning",
        ],
    },
    {
        "family": "vision",
        "label": "의료·바이오·과학",
        "desc": "의료 영상·분자/단백질/신약·뇌과학/EEG·기후/물리 과학 AI(PDE)",
        "pos": [
            "Medical image analysis, MRI, CT, X-ray, ultrasound, digital pathology, histopathology, clinical diagnosis, and radiology AI",
            "Computational biology, protein folding and design, molecular generation, drug discovery, genomics, and single-cell analysis",
            "AI for science, weather and climate forecasting, PDE neural operators, physics-informed neural networks (PINNs), neuroscience, EEG, and fMRI",
        ],
        "neg": [
            "Non-medical autonomous driving, industrial robot assembly, or VR entertainment",
        ],
    },
    {
        "family": "vision",
        "label": "시계열·그래프",
        "desc": "시계열 예측·그래프 신경망(GNN)·지식그래프·인과추론·연합학습·테이블",
        "pos": [
            "Time series forecasting, multivariate time series anomaly detection, and temporal sequence modeling",
            "Graph neural networks (GNNs), graph representation learning, node/link prediction, hypergraphs, and knowledge graphs",
            "Causal inference, causal discovery, tabular data learning, federated learning, and privacy-preserving distributed ML",
        ],
        "neg": [
            "Video understanding, optical flow, or robot trajectory tracking over time",
        ],
    },

    # ==================== 로봇·임바디드 (16..23) ====================
    {
        "family": "robot",
        "label": "조작·파지",
        "desc": "로봇 조작·파지(Grasping)·양팔/다관절 손·촉각·변형체/관절체 조작",
        "pos": [
            "Robotic manipulation, dexterous grasping, bimanual robot arm control, gripper design, pick-and-place, and mobile manipulation",
            "Visuomotor manipulation policies, tactile sensing for robotic hands, contact-rich insertion/assembly, and affordance-based manipulation",
            "Articulated object manipulation, deformable object handling (cloth, cable, rope), and in-hand object reorientation",
        ],
        "neg": [
            "Pure visual scene editing, 3D indoor room editing, or photo manipulation",
            "Image manipulation, photo editing, face manipulation, deepfake detection, data manipulation, leaderboard manipulation, market or preference manipulation",
        ],
    },
    {
        "family": "robot",
        "label": "VLA·임바디드",
        "desc": "VLA·로봇 파운데이션 모델·월드 모델·임바디드 AI·액션 청킹",
        "pos": [
            "Vision-language-action (VLA) models, robot foundation models, generalist robotic policies, and cross-embodiment learning",
            "Embodied AI, embodied reasoning, grounded task planning, and instruction-following embodied agents",
            "World models, predictive video world modeling, latent action models, and action-conditioned environment simulation",
        ],
        "neg": [
            "Pure text-only LLM chatbots or static image captioning without physical actions or world dynamics",
        ],
    },
    {
        "family": "robot",
        "label": "휴머노이드·보행",
        "desc": "휴머노이드·이족/사족 보행·전신 제어(Whole-body)·외골격·보행 동역학",
        "pos": [
            "Humanoid robots, bipedal locomotion, quadrupedal robots, legged robot walking/running/jumping, and parkour",
            "Whole-body control (WBC), loco-manipulation, motion retargeting for humanoids, balance recovery, and gait optimization",
            "Powered exoskeletons, wearable lower-limb assistive robots, and biomechanical locomotion control",
        ],
        "neg": [
            "Human avatar animation solely for CGI movies or virtual reality games without robotics dynamics",
        ],
    },
    {
        "family": "robot",
        "label": "모방·정책학습",
        "desc": "모방학습·행동 복제·원격조작 데이터 수집·Sim-to-Real 정책 전이",
        "pos": [
            "Imitation learning, behavior cloning, learning from demonstrations (LfD), inverse reinforcement learning, and teleoperation data collection",
            "Sim-to-real transfer, domain randomization, robotic skill learning, policy distillation, and real-world robot policy deployment",
            "Action chunking policies, residual policy learning, and human-in-the-loop robot policy refinement",
        ],
        "neg": [
            "LLM preference tuning or RLHF solely on text datasets",
        ],
    },
    {
        "family": "robot",
        "label": "내비게이션·경로",
        "desc": "로봇 내비게이션·VLN·경로/모션/궤적 계획·TAMP·장애물 회피·탐사",
        "pos": [
            "Robot navigation, visual navigation, vision-language navigation (VLN), object-goal navigation, crowd and social navigation, and autonomous exploration",
            "Path planning, motion planning, trajectory planning, task and motion planning (TAMP), RRT/A*/MPC planning, and coverage planning",
            "Obstacle avoidance, collision avoidance, dynamic replanning, and traversability-aware mobile robot navigation",
        ],
        "neg": [
            "Web browser navigation, GUI navigation, latent space navigation, molecular space navigation, or document collection navigation",
        ],
    },
    {
        "family": "robot",
        "label": "SLAM·위치추정",
        "desc": "SLAM·비주얼/라이다/관성 오도메트리(VIO/LIO)·장소인식·GNSS/PNT·UWB",
        "pos": [
            "SLAM (simultaneous localization and mapping), visual/LiDAR/inertial odometry (VIO, LIO), bundle adjustment, loop closure, and visual place recognition",
            "Robot and vehicle spatial localization, indoor/outdoor 6DoF camera relocalization, floorplan localization, and mapping",
            "GNSS, GPS, satellite positioning, PNT (positioning, navigation, and timing), RTK, anti-jamming/spoofing GNSS, UWB, and acoustic localization",
        ],
        "neg": [
            "Image tampering or forgery localization, protein subcellular localization, software code bug localization, temporal action localization in video, medical lesion or defect localization",
        ],
    },
    {
        "family": "robot",
        "label": "드론·특수로봇",
        "desc": "드론/UAV·해양/수중 로봇(AUV/ROV/OCEANS)·우주/탐사·소프트·수술/재난 로봇",
        "pos": [
            "Unmanned aerial vehicles (UAVs), drones, quadrotors, multirotors, agile aerial flight, and aerial robotics",
            "Underwater robots, AUVs, ROVs, autonomous surface vessels (USVs), ocean acoustics, sonar, marine sensing, and underwater robotics",
            "Soft robots, continuum manipulators, bio-inspired/biomimetic robots, space/lunar/planetary rovers, surgical robots, and rescue/disaster robots",
        ],
        "neg": [
            "Standard wheeled tabletop robot arms or pure NLP language models",
        ],
    },
    {
        "family": "robot",
        "label": "HRI·협업로봇",
        "desc": "인간-로봇 상호작용(HRI)·소셜/보조 로봇·협동로봇·재활·햅틱·신뢰도",
        "pos": [
            "Human-robot interaction (HRI), human-robot collaboration (HRC), social robots, assistive robots, and eldercare/educational robots",
            "Collaborative robots (cobots), shared autonomy, trust in robots, intent recognition, ergonomics, and natural human-robot communication",
            "Haptic feedback, prosthetics, rehabilitation robotics, and brain-computer interfaces (BCI) for assistive control",
        ],
        "neg": [
            "VR headset UI studies with no physical robot or human-robot collaboration",
        ],
    },

    # ==================== 제어·자율주행 (24..31) ====================
    {
        "family": "control",
        "label": "예측·최적제어",
        "desc": "모델예측제어(MPC)·최적제어(LQR/LQG/DDP)·궤적 최적화·리시딩 호라이즌",
        "pos": [
            "Model predictive control (MPC), nonlinear MPC, stochastic MPC, Tube MPC, and receding horizon optimization",
            "Optimal control, LQR, LQG, trajectory optimization, differential dynamic programming (DDP), iLQR, and Pontryagin/Bellman optimality",
            "Data-driven predictive control (DeePC), convex optimization for control, and real-time optimal controller synthesis",
        ],
        "neg": [
            "Pure machine learning hyperparameter optimization or LLM fine-tuning optimizers like AdamW",
        ],
    },
    {
        "family": "control",
        "label": "비선형·강인·적응",
        "desc": "비선형/슬라이딩모드/적응/강인 제어·안정성(Lyapunov)·임피던스/PID",
        "pos": [
            "Nonlinear control systems, sliding mode control, backstepping, feedback linearization, passivity-based control, and Lyapunov stability",
            "Adaptive control, robust control, H-infinity control, disturbance rejection, PID tuning, and fractional-order control",
            "Impedance control, admittance control, force/torque compliance control, and mechanical vibration suppression",
        ],
        "neg": [
            "Test-time domain adaptation for image classification or LLM adaptation",
        ],
    },
    {
        "family": "control",
        "label": "안전제어·CBF",
        "desc": "제어 장벽 함수(CBF)·안전 집합/필터·도달성 분석·형식 검증·고장 진단",
        "pos": [
            "Control barrier functions (CBF), safety-critical control, safety filters, safe sets, maximal safe sets, safety margins, and safe deployment for robots",
            "Reachability analysis, Hamilton-Jacobi reachability, barrier certificates, formal verification, signal temporal logic (STL), and safe autonomy guarantees",
            "Fault detection, fault diagnosis, fault-tolerant control (FTC), anomaly isolation in physical/dynamical systems, and resilient control",
        ],
        "neg": [
            "LLM jailbreak defense, RLHF human value alignment, toxic text moderation, or differential privacy in machine learning",
        ],
    },
    {
        "family": "control",
        "label": "분산·네트워크제어",
        "desc": "분산 제어·합의(Consensus)·편대/군집·이벤트 트리거·사이버물리(CPS)",
        "pos": [
            "Distributed control, consensus protocols, synchronization, formation control, swarming, and cooperative control of multi-agent dynamical systems",
            "Event-triggered control, self-triggered control, networked control systems (NCS), time-delay systems, and quantized communication control",
            "Cyber-physical systems (CPS), decentralized optimization, platooning, and graph-based multi-vehicle coordination",
        ],
        "neg": [
            "Distributed GPU model training, federated learning for image classifiers, or LLM multi-agent chat systems",
        ],
    },
    {
        "family": "control",
        "label": "상태추정·시스템식별",
        "desc": "상태 추정·칼만 필터(EKF/UKF)·관측기·시스템 식별·센서 융합",
        "pos": [
            "State estimation, Kalman filtering, Extended/Unscented Kalman Filter (EKF, UKF), particle filters, and nonlinear observers",
            "System identification, parameter estimation, Koopman operator modeling, sparse identification of dynamics, and subspace identification",
            "Multi-sensor fusion (LiDAR-camera-radar-IMU fusion), Bayesian filtering, and uncertainty-aware tracking estimation",
        ],
        "neg": [
            "Vision-language multimodal reasoning or text-image CLIP alignment",
        ],
    },
    {
        "family": "control",
        "label": "자율주행",
        "desc": "자율주행(E2E/ADAS)·자율 레이싱·V2X 협력 주행·주행 의사결정",
        "pos": [
            "Autonomous driving, self-driving cars, automated vehicles (AVs), end-to-end autonomous driving, and driving foundation models",
            "Advanced driver assistance systems (ADAS), autonomous racing, vehicle-to-everything (V2X) connected vehicles, and cooperative driving",
            "Autonomous driving perception, planning, decision-making, BEV representation, and closed-loop driving simulation",
        ],
        "neg": [
            "Indoor mobile robot vacuum navigation or marine vessel hydrography",
        ],
    },
    {
        "family": "control",
        "label": "교통·궤적예측",
        "desc": "교통 흐름/신호 제어·교차로/차선·보행자/차량 궤적 예측·위험도 평가",
        "pos": [
            "Traffic flow modeling, traffic signal control, adaptive intersections, highway merging, lane changing, and urban mobility systems",
            "Vehicle and pedestrian trajectory prediction, motion forecasting, driver behavior modeling, and human driving intent prediction",
            "Road safety, traffic conflict analysis, crash risk assessment, and microscopic traffic simulation",
        ],
        "neg": [
            "General financial time-series forecasting or robot arm joint trajectory control",
        ],
    },
    {
        "family": "control",
        "label": "에너지·산업시스템",
        "desc": "산업 자동화/제조/스케줄링(CASE)·메카트로닉스(AIM)·전력망·배터리·디지털트윈",
        "pos": [
            "Smart grids, power systems, microgrids, battery management systems (BMS), electric vehicle (EV) charging, wind/solar renewable energy, and HVAC control",
            "Industrial automation, smart manufacturing, assembly lines, job-shop scheduling, semiconductor fab automation, supply chains, and logistics optimization",
            "Digital twins for industrial systems, mechatronics, actuators, motors, soft/piezo drives, process control, and predictive maintenance",
        ],
        "neg": [
            "Pure software code synthesis or abstract LLM reasoning benchmarks",
        ],
    },

    # ==================== 공간·그래픽스·XR (32..39) ====================
    {
        "family": "space",
        "label": "LiDAR·포인트클라우드",
        "desc": "LiDAR·포인트클라우드(점군)·레이저 스캐닝·RGB-D·4D 레이더 점군",
        "pos": [
            "LiDAR perception, 3D point cloud processing, airborne/terrestrial/mobile laser scanning (ALS, TLS, MLS), and point cloud registration",
            "Point cloud segmentation, classification, completion, upsampling, compression, and sparse 3D convolution on point clouds",
            "4D imaging radar point clouds, depth sensors, RGB-D scanning, and dense geometric scanning hardware",
        ],
        "neg": [
            "Gaussian Splatting rendering without LiDAR or point cloud sensing",
        ],
    },
    {
        "family": "space",
        "label": "원격탐사·위성",
        "desc": "원격탐사·위성/항공 영상·초분광/SAR·토지피복·산림/농업/재해 관측",
        "pos": [
            "Remote sensing, Earth observation, satellite imagery, synthetic aperture radar (SAR), hyperspectral and multispectral imaging",
            "Land cover classification, land use mapping, crop/precision agriculture monitoring, forestry biomass estimation, and ecological mapping",
            "Flood mapping, wildfire monitoring, coastal erosion, glacier/ocean remote sensing, and environmental change detection from space",
        ],
        "neg": [
            "Ground-level indoor vision or tabletop object segmentation",
        ],
    },
    {
        "family": "space",
        "label": "사진측량·도시매핑",
        "desc": "사진측량·3D 도시 모델·GIS/공간정보·건축(BIM)·문화유산·인프라 매핑",
        "pos": [
            "Photogrammetry, aerial triangulation, orthophoto generation, digital elevation models (DEM/DSM), and topographic cartography",
            "3D city modeling, urban mapping, building footprint extraction, road network extraction, cadastral mapping, and GIS geospatial analytics",
            "Building Information Modeling (BIM), cultural heritage 3D digitization, bridge/infrastructure inspection, and spatial data standards",
        ],
        "neg": [
            "Indoor robot manipulation or abstract graph neural networks",
        ],
    },
    {
        "family": "space",
        "label": "XR·가상환경",
        "desc": "VR/AR/MR/XR·HMD 헤드셋·몰입형 공간컴퓨팅·리다이렉티드 워킹",
        "pos": [
            "Virtual reality (VR), augmented reality (AR), mixed reality (MR), extended reality (XR), and immersive virtual environments",
            "Head-mounted displays (HMDs), VR headsets, optical see-through AR glasses, spatial computing, redirected walking, and passthrough mixed reality",
            "VR presence, avatar embodiment in VR, cybersickness, collaborative XR workspaces, and VR/AR training or education",
        ],
        "neg": [
            "Autoregressive sequence generation models for images, video, or text",
            "Video restoration, video super-resolution, and denoising networks",
            "Magnetic resonance imaging, MRI scans, and medical radiology",
            "Multi-robot fleet coordination and retrieval augmented generation",
            "Multi-head attention, cross-head attention, transformer attention heads, and self-attention layers",
            "Robot manipulator motion planning, signed distance fields, configuration space, and collision avoidance",
        ],
    },
    {
        "family": "space",
        "label": "렌더링·조명·재질",
        "desc": "레이/패스 트레이싱·물리기반 렌더링·쉐이딩·재질(BRDF)·조명/리라이팅",
        "pos": [
            "Computer graphics rendering, ray tracing, path tracing, Monte Carlo integration, global illumination, and real-time GPU rasterization",
            "Differentiable rendering, inverse rendering, physically-based shading, BRDF material modeling, relighting, and reflectance capture",
            "Texture synthesis, shadow rendering, participating media, volumetric rendering, and caustics or optics simulation",
        ],
        "neg": [
            "Haptic force rendering for robotics or mechanical impedance rendering",
        ],
    },
    {
        "family": "space",
        "label": "애니메이션·아바타",
        "desc": "디지털 휴먼·아바타·인체 모션 생성/리타겟팅·천/유체 물리 시뮬레이션",
        "pos": [
            "3D digital humans, animatable avatars, facial animation, expression synthesis, hair/cloth simulation, and character rigging/skinning",
            "Human motion generation, motion capture (MoCap), motion synthesis, character animation, and crowd animation",
            "Physics-based graphics simulation of fluids, smoke, fire, soft/elastic bodies, fracture, and granular materials",
        ],
        "neg": [
            "Physical bipedal humanoid robot hardware control or real-world robot locomotion",
        ],
    },
    {
        "family": "space",
        "label": "시각화·인터랙션",
        "desc": "데이터/과학 시각화·시선추적/제스처 UI·사용자 연구·몰입형 인터페이스",
        "pos": [
            "Information visualization, scientific visualization, volumetric data visualization, and interactive visual analytics",
            "User interfaces, eye tracking, gaze interaction, hand gestures, touch/haptic interaction techniques, and multimodal UX design",
            "Human-computer interaction (HCI) user studies, usability, ergonomics, accessibility, and cognitive load evaluation",
        ],
        "neg": [
            "Autonomous robot control without human user interface or visualization",
        ],
    },
    {
        "family": "space",
        "label": "데이터·벤치마크",
        "desc": "대규모 데이터셋·벤치마크·평가 체계·서베이·재현성/리더보드 연구",
        "pos": [
            "Comprehensive benchmark suites, evaluation frameworks, curated datasets, data corpora, and standardized leaderboards for AI/vision/robotics",
            "Survey papers, systematic literature reviews, taxonomies, empirical studies, evaluation metrics, and reproducibility analyses",
            "Dataset construction, synthetic data curation, annotation protocols, and data quality auditing",
        ],
        "neg": [
            "Single narrow algorithm paper mentioning one benchmark only in passing",
        ],
    },
]

# Simple LaTeX macro unwrapper that preserves title casing & semantics
LATEX_MACRO_RE = re.compile(r"\\(?:text|textbf|textit|texttt|mathbf|mathrm|mathcal|mathbb|emph|textsc)\{([^{}]*)\}")


def clean_title_for_embed(title: str) -> str:
    s = title
    for _ in range(3):
        ns = LATEX_MACRO_RE.sub(r"\1", s)
        if ns == s:
            break
        s = ns
    s = s.replace("$", " ").replace("{", "").replace("}", "")
    return " ".join(s.split())


def load_qwen(model_path: str, device: str = "cuda", local_files_only: bool = True):
    import torch
    from transformers import AutoModel, AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(
        model_path, padding_side="left", local_files_only=local_files_only
    )
    model = AutoModel.from_pretrained(
        model_path,
        dtype=torch.bfloat16 if device == "cuda" else torch.float32,
        use_kernels=False,
        local_files_only=local_files_only,
    )
    model.eval().to(device)
    return tokenizer, model


def encode_texts(
    texts: list[str],
    tokenizer,
    model,
    device: str = "cuda",
    batch_size: int = 256,
    max_length: int = 128,
    sort_by_len: bool = True,
    verbose: bool = True,
) -> np.ndarray:
    import torch
    import torch.nn.functional as F

    n = len(texts)
    if sort_by_len:
        order = sorted(range(n), key=lambda i: len(texts[i]))
    else:
        order = list(range(n))

    embs = np.empty((n, model.config.hidden_size), dtype=np.float16)
    t0 = time.time()
    last_log = t0

    with torch.inference_mode():
        for start in range(0, n, batch_size):
            idxs = order[start : start + batch_size]
            batch = [texts[i] for i in idxs]
            toks = tokenizer(
                batch,
                padding=True,
                truncation=True,
                max_length=max_length,
                return_tensors="pt",
            )
            toks = {k: v.to(device, non_blocking=True) for k, v in toks.items()}
            out = model(**toks)
            # Left padding -> last token is always index -1
            pooled = out.last_hidden_state[:, -1]
            pooled = F.normalize(pooled.float(), p=2, dim=-1)
            embs[idxs] = pooled.cpu().numpy().astype(np.float16)
            now = time.time()
            if verbose and (now - last_log >= 5.0 or start + batch_size >= n):
                done = min(start + batch_size, n)
                rate = done / max(now - t0, 1e-6)
                print(f"  Embedded {done:,}/{n:,} ({rate:.0f} titles/s, {now - t0:.1f}s)", flush=True)
                last_log = now
    return embs


def build_prototype_embeddings(tokenizer, model, device: str = "cuda"):
    pos_texts = []
    pos_owner = []
    neg_texts = []
    neg_owner = []
    for ti, t in enumerate(TOPICS):
        for p in t["pos"]:
            pos_texts.append(QUERY_INSTRUCT + p)
            pos_owner.append(ti)
        for ng in t.get("neg", []):
            neg_texts.append(QUERY_INSTRUCT + ng)
            neg_owner.append(ti)
    print(f"Embedding {len(pos_texts)} positive + {len(neg_texts)} negative topic prototypes...", flush=True)
    pos_embs = encode_texts(pos_texts, tokenizer, model, device=device, batch_size=64, max_length=192, sort_by_len=False, verbose=False)
    neg_embs = encode_texts(neg_texts, tokenizer, model, device=device, batch_size=64, max_length=192, sort_by_len=False, verbose=False) if neg_texts else np.empty((0, pos_embs.shape[1]), dtype=np.float16)
    return pos_embs, np.array(pos_owner, dtype=np.int32), neg_embs, np.array(neg_owner, dtype=np.int32)


def score_and_assign(
    title_embs: np.ndarray,
    pos_embs: np.ndarray,
    pos_owner: np.ndarray,
    neg_embs: np.ndarray,
    neg_owner: np.ndarray,
    *,
    abs_floor: float = 0.45,
    neg_margin: float = 0.03,
    neg_penalty: float = 0.90,
    neg_hard_diff: float = 0.03,
    z_primary: float = 1.65,
    z_secondary: float = 1.95,
    z_margin: float = 0.95,
    sim_margin: float = 0.065,
    max_topics: int = 3,
):
    N = title_embs.shape[0]
    T = len(TOPICS)
    E = title_embs.astype(np.float32)
    P = pos_embs.astype(np.float32)
    G = neg_embs.astype(np.float32)

    pos_all = E @ P.T  # (N, n_pos)
    pos_sim = np.full((N, T), -1.0, dtype=np.float32)
    for ti in range(T):
        cols = np.where(pos_owner == ti)[0]
        pos_sim[:, ti] = pos_all[:, cols].max(axis=1)

    neg_sim = np.full((N, T), -1.0, dtype=np.float32)
    has_neg = np.zeros(T, dtype=bool)
    if G.shape[0] > 0:
        neg_all = E @ G.T
        for ti in range(T):
            cols = np.where(neg_owner == ti)[0]
            if len(cols) > 0:
                neg_sim[:, ti] = neg_all[:, cols].max(axis=1)
                has_neg[ti] = True

    penalized = pos_sim.copy()
    veto = np.zeros((N, T), dtype=bool)
    for ti in range(T):
        if has_neg[ti]:
            diff = neg_sim[:, ti] - pos_sim[:, ti]
            # Smooth contrastive penalty when negative confounder approaches positive
            penalized[:, ti] = pos_sim[:, ti] - neg_penalty * np.maximum(0.0, diff + neg_margin)
            # Hard veto if confounder clearly beats the positive definition
            veto[:, ti] = diff > neg_hard_diff

    mu = penalized.mean(axis=0)
    sigma = penalized.std(axis=0) + 1e-6
    z = (penalized - mu) / sigma

    # Fast top-k assignment per row
    assigned: list[list[int]] = []
    # Mask ineligible candidates
    eligible_mask = (pos_sim >= abs_floor) & (penalized >= abs_floor - 0.025) & (~veto)
    z_masked = np.where(eligible_mask, z, -1e9)
    # Grab top max_topics + 1 indices per row
    top_idx = np.argpartition(-z_masked, kth=max_topics, axis=1)[:, : max_topics + 1]

    for i in range(N):
        cand = top_idx[i]
        cand = cand[z_masked[i, cand] > -1e8]
        if cand.size == 0:
            assigned.append([])
            continue
        # Sort by z score descending
        cand = cand[np.argsort(-z[i, cand])]
        best_t = int(cand[0])
        best_z = float(z[i, best_t])
        if best_z < z_primary:
            assigned.append([])
            continue
        picks = [best_t]
        best_sim = float(penalized[i, best_t])
        for t in cand[1:]:
            if len(picks) >= max_topics:
                break
            ti = int(t)
            zt = float(z[i, ti])
            st = float(penalized[i, ti])
            if (
                zt >= z_secondary
                and (best_z - zt) <= z_margin
                and (best_sim - st) <= sim_margin
            ):
                picks.append(ti)
        assigned.append(picks)

    return assigned, pos_sim, neg_sim, penalized, z


SCREENSHOT_ICRA_TITLES = [
    "Learning Maximal Safe Sets Using Hypernetworks for MPC-Based Local Trajectory Planning in Unknown Environments",
    "Hallucinating 360°: Panoramic Street-View Generation Via Local Scenes Diffusion and Probabilistic Prompting",
    "Autoregressive End-To-End Planning with Time-Invariant Spatial Alignment and Multi-Objective Policy Refinement",
    "CLAR: Learning 3D Representations for Robotic Manipulation by Fusing Masked Reconstruction with Multi-Level Contrastive Alignment",
    "From Demonstrations to Safe Deployment: Path-Consistent Safety Filtering for Diffusion Policies",
    "Control Barrier Corridors: From Safety Functions to Safe Goal Sets",
    "An HMDP-MPC Decision-Making Framework with Adaptive Safety Margins and Hysteresis for Autonomous Driving",
    "Safety-Critical Dynamic Motion Generation for Manipulators Using Differentiable Distance Fields in Configuration Space",
    "Safe Robotics Control with Directional Projection Control Barrier Functions Via Differentiable Optimization",
]


def run_audit(
    summary: dict[str, Any],
    titles_by_venue: dict[str, list[str]],
    unique_titles: list[str],
    title_to_uid: dict[str, int],
    assigned: list[list[int]],
    pos_sim: np.ndarray,
    neg_sim: np.ndarray,
    penalized: np.ndarray,
    z: np.ndarray,
):
    label_to_id = {t["label"]: i for i, t in enumerate(TOPICS)}
    id_to_label = [t["label"] for t in TOPICS]

    total = 0
    covered = 0
    sum_labels = 0
    topic_counts = Counter()
    venue_stats = []
    venue_topic_titles: dict[tuple[str, str], list[tuple[float, float, float, str]]] = defaultdict(list)

    for v in summary["venues"]:
        vid = v["id"]
        ts = titles_by_venue[vid]
        vcov = 0
        vsum = 0
        for t in ts:
            uid = title_to_uid[t]
            picks = assigned[uid]
            total += 1
            if picks:
                covered += 1
                vcov += 1
            sum_labels += len(picks)
            vsum += len(picks)
            for tid in picks:
                topic_counts[tid] += 1
                lbl = id_to_label[tid]
                venue_topic_titles[(vid, lbl)].append(
                    (float(z[uid, tid]), float(pos_sim[uid, tid]), float(neg_sim[uid, tid]), t)
                )
        venue_stats.append((vid, vcov, len(ts), vcov / len(ts) * 100, vsum / len(ts)))

    print(f"\n=== OVERALL SEMANTIC COVERAGE ===")
    print(f"Covered: {covered:,}/{total:,} ({covered / total * 100:.1f}%) | Avg topics/paper: {sum_labels / total:.2f}")
    venue_stats.sort(key=lambda x: x[3])
    print("Lowest 6 venues:", ", ".join(f"{a} {d:.1f}%({b}/{c})" for a, b, c, d, _ in venue_stats[:6]))
    print("Highest 6 venues:", ", ".join(f"{a} {d:.1f}%({b}/{c})" for a, b, c, d, _ in venue_stats[-6:]))

    print("\n=== TOPIC COUNTS ===")
    for tid in range(len(TOPICS)):
        t = TOPICS[tid]
        c = topic_counts[tid]
        print(f"  [{t['family']:7s}] {t['label']:14s}: {c:5d} ({c / total * 100:4.2f}%)")

    print("\n=== USER SCREENSHOT 9 ICRA TITLES ===")
    ai_safety_id = label_to_id["AI 정렬·안전·해석"]
    leaks = 0
    for st in SCREENSHOT_ICRA_TITLES:
        uid = title_to_uid.get(st)
        if uid is None:
            print(f"  [NOT FOUND] {st}")
            continue
        picks = assigned[uid]
        lbls = [f"{id_to_label[tid]}(p={pos_sim[uid,tid]:.2f},z={z[uid,tid]:.2f})" for tid in picks]
        if ai_safety_id in picks:
            leaks += 1
            flag = " [LEAK!]"
        else:
            flag = " [CLEAN]"
        print(f"{flag} {st[:88]}...")
        print(f"         -> {', '.join(lbls) or '(미분류)'} | AI안전 p={pos_sim[uid,ai_safety_id]:.2f} n={neg_sim[uid,ai_safety_id]:.2f} z={z[uid,ai_safety_id]:.2f}")
    print(f"Screenshot leaks into 'AI 정렬·안전·해석': {leaks}/9")

    # Inspect key audit slices
    slices = [
        ("ICRA", "AI 정렬·안전·해석", 15),
        ("CoRL", "AI 정렬·안전·해석", 10),
        ("CVPR", "AI 정렬·안전·해석", 10),
        ("NeurIPS", "AI 정렬·안전·해석", 8),
        ("NeurIPS", "XR·가상환경", 8),
        ("ICLR", "SLAM·위치추정", 8),
        ("CVPR", "조작·파지", 8),
        ("ICROS", "SLAM·위치추정", 6),
        ("ION GNSS+", "SLAM·위치추정", 6),
        ("OCEANS Sanya", "드론·특수로봇", 6),
        ("AAMAS", "에이전트", 6),
        ("IEEE VR", "XR·가상환경", 6),
    ]
    for vid, lbl, k in slices:
        items = venue_topic_titles.get((vid, lbl), [])
        items_sorted_low = sorted(items, key=lambda x: x[0])  # borderline first
        items_sorted_hi = sorted(items, key=lambda x: -x[0])  # strongest first
        print(f"\n--- {vid} · {lbl}: {len(items)} hits ---")
        if items:
            print("  [Strongest]:")
            for zv, pv, nv, title in items_sorted_hi[: max(1, k // 2)]:
                print(f"    (z={zv:.2f} p={pv:.2f} n={nv:.2f}) {title}")
            if len(items) > k // 2:
                print("  [Borderline]:")
                for zv, pv, nv, title in items_sorted_low[: k - k // 2]:
                    print(f"    (z={zv:.2f} p={pv:.2f} n={nv:.2f}) {title}")


def export_embeddings_npz(
    summary: dict[str, Any],
    titles_by_venue: dict[str, list[str]],
    unique_titles: list[str],
    title_to_uid: dict[str, int],
    title_embs: np.ndarray,
    assigned: list[list[int]],
    out_path: Path,
    model_id: str = MODEL_ID,
) -> float:
    venue_ids: list[str] = []
    entry_title_idx: list[int] = []
    for v in summary["venues"]:
        vid = v["id"]
        for t in titles_by_venue[vid]:
            venue_ids.append(vid)
            entry_title_idx.append(title_to_uid[t])

    topic_matrix = np.zeros((len(unique_titles), len(TOPICS)), dtype=np.uint8)
    for uid, tids in enumerate(assigned):
        for tid in tids:
            topic_matrix[uid, tid] = 1

    out_path.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        out_path,
        embeddings=title_embs.astype(np.float16),
        titles=np.array(unique_titles, dtype=str),
        venue_ids=np.array(venue_ids, dtype=str),
        entry_title_idx=np.array(entry_title_idx, dtype=np.int32),
        topic_labels=np.array([t["label"] for t in TOPICS], dtype=str),
        topic_families=np.array([t["family"] for t in TOPICS], dtype=str),
        topic_matrix=topic_matrix,
        model=np.array(model_id),
        as_of=np.array(summary["asOf"]),
    )
    size_mb = out_path.stat().st_size / (1024 * 1024)
    print(f"Wrote {out_path} ({size_mb:.2f} MB)", flush=True)
    return size_mb


def write_topics_json(
    summary: dict[str, Any],
    titles_by_venue: dict[str, list[str]],
    title_to_uid: dict[str, int],
    assigned: list[list[int]],
    out_path: Path,
    model_id: str = MODEL_ID,
    embeddings_meta: dict[str, Any] | None = None,
    embeddings_list: list[dict[str, Any]] | None = None,
):
    venues_out = {}
    for v in summary["venues"]:
        vid = v["id"]
        venues_out[vid] = [assigned[title_to_uid[t]] for t in titles_by_venue[vid]]
    payload: dict[str, Any] = {
        "model": model_id,
        "method": "multi-prototype semantic cosine similarity with contrastive confounders and competition margin (max 3 topics/title)",
        "asOf": summary["asOf"],
        "topics": [
            {"id": i, "family": t["family"], "label": t["label"], "desc": t["desc"]}
            for i, t in enumerate(TOPICS)
        ],
        "venues": venues_out,
    }
    if embeddings_meta:
        payload["embeddings"] = embeddings_meta
    if embeddings_list:
        payload["embeddingsList"] = embeddings_list
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"
    out_path.write_text(text, encoding="utf-8", newline="\n")
    print(f"\nWrote {out_path} ({len(text.encode('utf-8')) / 1024:.1f} KB)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache-dir", type=Path, required=True)
    parser.add_argument("--model-id", type=str, default=MODEL_ID, help="Model identifier stored in outputs")
    parser.add_argument("--model-path", type=str, default=str(DEFAULT_LOCAL_SNAPSHOT))
    parser.add_argument("--allow-download", action="store_true", help="Download model weights from HuggingFace if missing")
    parser.add_argument("--device", type=str, default="cuda")
    parser.add_argument("--batch-size", type=int, default=256)
    parser.add_argument("--rescore", action="store_true", help="Reuse cached title embeddings")
    parser.add_argument("--reuse-proto", action="store_true", help="Reuse cached prototype embeddings (fast threshold tuning)")
    parser.add_argument("--audit-only", action="store_true", help="Skip writing eda/topics.json")
    parser.add_argument("--export-npz", type=Path, default=None, help="Export pickle-free compressed NPZ embedding bundle")
    parser.add_argument("--embeddings-url", type=str, default=None, help="Public download URL for the NPZ bundle")
    parser.add_argument("--extra-embeddings-json", type=str, default=None, help="JSON array (or path to JSON file) of companion embedding entries")
    parser.add_argument("--abs-floor", type=float, default=0.455)
    parser.add_argument("--neg-margin", type=float, default=0.025)
    parser.add_argument("--neg-penalty", type=float, default=1.0)
    parser.add_argument("--neg-hard-diff", type=float, default=0.02)
    parser.add_argument("--z-primary", type=float, default=1.60)
    parser.add_argument("--z-secondary", type=float, default=1.95)
    parser.add_argument("--z-margin", type=float, default=0.90)
    parser.add_argument("--sim-margin", type=float, default=0.065)
    parser.add_argument("--max-topics", type=int, default=3)
    args = parser.parse_args()

    args.cache_dir.mkdir(parents=True, exist_ok=True)
    summary = json.loads((HERE / "summary.json").read_text("utf-8"))
    titles_by_venue = json.loads((HERE / "titles.json").read_text("utf-8"))

    # Deduplicate across venues to avoid embedding identical cross-venue titles twice
    unique_titles: list[str] = []
    title_to_uid: dict[str, int] = {}
    for v in summary["venues"]:
        for t in titles_by_venue[v["id"]]:
            if t not in title_to_uid:
                title_to_uid[t] = len(unique_titles)
                unique_titles.append(t)
    print(f"Loaded {len(summary['venues'])} venues, {len(unique_titles):,} unique titles", flush=True)

    title_emb_path = args.cache_dir / "title_embs.npy"
    title_list_path = args.cache_dir / "title_list.json"

    tokenizer = model = None
    need_title_embed = (not args.rescore) or (not title_emb_path.exists()) or (not title_list_path.exists())
    if not need_title_embed:
        cached_list = json.loads(title_list_path.read_text("utf-8"))
        if cached_list != unique_titles:
            print("Title list changed — recomputing title embeddings.", flush=True)
            need_title_embed = True

    if need_title_embed:
        tokenizer, model = load_qwen(args.model_path, device=args.device, local_files_only=not args.allow_download)
        clean_inputs = [clean_title_for_embed(t) for t in unique_titles]
        print(f"Embedding {len(clean_inputs):,} unique titles on {args.device} ({args.model_id}, bs={args.batch_size})...", flush=True)
        title_embs = encode_texts(clean_inputs, tokenizer, model, device=args.device, batch_size=args.batch_size)
        np.save(title_emb_path, title_embs)
        title_list_path.write_text(json.dumps(unique_titles, ensure_ascii=False), encoding="utf-8")
        if args.device == "cuda":
            import torch
            torch.cuda.empty_cache()
    else:
        title_embs = np.load(title_emb_path)
        print(f"Loaded cached title embeddings: {title_embs.shape} ({title_embs.dtype})", flush=True)

    proto_path = args.cache_dir / "proto_embs.npz"
    if args.reuse_proto and proto_path.exists():
        pz = np.load(proto_path)
        pos_embs, pos_owner, neg_embs, neg_owner = pz["pos_embs"], pz["pos_owner"], pz["neg_embs"], pz["neg_owner"]
        print(f"Loaded cached prototype embeddings: pos={pos_embs.shape}, neg={neg_embs.shape}", flush=True)
    else:
        if tokenizer is None:
            tokenizer, model = load_qwen(args.model_path, device=args.device, local_files_only=not args.allow_download)
        pos_embs, pos_owner, neg_embs, neg_owner = build_prototype_embeddings(tokenizer, model, device=args.device)
        np.savez(proto_path, pos_embs=pos_embs, pos_owner=pos_owner, neg_embs=neg_embs, neg_owner=neg_owner)

    assigned, pos_sim, neg_sim, penalized, z = score_and_assign(
        title_embs,
        pos_embs,
        pos_owner,
        neg_embs,
        neg_owner,
        abs_floor=args.abs_floor,
        neg_margin=args.neg_margin,
        neg_penalty=args.neg_penalty,
        neg_hard_diff=args.neg_hard_diff,
        z_primary=args.z_primary,
        z_secondary=args.z_secondary,
        z_margin=args.z_margin,
        sim_margin=args.sim_margin,
        max_topics=args.max_topics,
    )

    run_audit(summary, titles_by_venue, unique_titles, title_to_uid, assigned, pos_sim, neg_sim, penalized, z)

    embeddings_meta = None
    embeddings_list = None
    if args.export_npz is not None:
        size_mb = export_embeddings_npz(
            summary, titles_by_venue, unique_titles, title_to_uid, title_embs, assigned, args.export_npz, model_id=args.model_id
        )
        embeddings_meta = {
            "model": args.model_id,
            "url": args.embeddings_url or args.export_npz.name,
            "file": args.export_npz.name,
            "sizeMB": round(size_mb, 1),
            "count": int(title_embs.shape[0]),
            "entries": int(sum(len(titles_by_venue[v["id"]]) for v in summary["venues"])),
            "dim": int(title_embs.shape[1]),
            "dtype": "float16",
        }
        embeddings_list = [embeddings_meta]
        if args.extra_embeddings_json:
            raw_extra = args.extra_embeddings_json
            p = Path(raw_extra)
            extra = json.loads(p.read_text("utf-8")) if p.exists() else json.loads(raw_extra)
            if isinstance(extra, list):
                embeddings_list.extend(extra)
            elif isinstance(extra, dict):
                embeddings_list.append(extra)

    if not args.audit_only:
        write_topics_json(
            summary,
            titles_by_venue,
            title_to_uid,
            assigned,
            HERE / "topics.json",
            model_id=args.model_id,
            embeddings_meta=embeddings_meta,
            embeddings_list=embeddings_list,
        )


if __name__ == "__main__":
    main()
