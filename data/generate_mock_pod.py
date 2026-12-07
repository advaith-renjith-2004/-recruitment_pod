"""Generate 50 anonymized, realistic B.Tech student profiles modeled on MBCET's Pod.ai portal.

Output: data/mock_pod_students.json
"""

from __future__ import annotations

import json
import random
from collections import Counter
from pathlib import Path
from typing import Any

SEED = 2027
OUTPUT_PATH = Path(__file__).resolve().parent / "mock_pod_students.json"

BRANCHES = [
    "B.Tech - Computer Science and Engineering",
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
    "B.Tech - Electronics and Communication Engineering",
    "B.Tech - Electrical and Computer Engineering",
    "B.Tech - Electrical and Electronics Engineering",
    "B.Tech - Mechanical Engineering",
    "B.Tech - Civil Engineering",
]

# Realistic MBCET batch distribution across 50 students
BRANCH_COUNTS = {
    "B.Tech - Computer Science and Engineering": 11,
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": 8,
    "B.Tech - Electronics and Communication Engineering": 9,
    "B.Tech - Electrical and Computer Engineering": 6,
    "B.Tech - Electrical and Electronics Engineering": 6,
    "B.Tech - Mechanical Engineering": 6,
    "B.Tech - Civil Engineering": 4,
}

HONORS_MINORS_BY_BRANCH = {
    "B.Tech - Computer Science and Engineering": [
        "Honors in Machine Learning",
        "Honors in Cybersecurity & Cloud Systems",
        "Minor in Financial Engineering",
    ],
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": [
        "Honors in Deep Learning & Computer Vision",
        "Honors in Natural Language Processing",
        "Minor in Computational Neuroscience",
    ],
    "B.Tech - Electronics and Communication Engineering": [
        "Honors in VLSI & Microelectronics",
        "Minor in Robotics & Automation",
        "Honors in Embedded Edge Systems",
    ],
    "B.Tech - Electrical and Computer Engineering": [
        "Honors in Edge AI & Cyber-Physical Systems",
        "Minor in Industrial Automation",
    ],
    "B.Tech - Electrical and Electronics Engineering": [
        "Honors in Electric Vehicle Powertrains",
        "Minor in Smart Grids & Renewable Energy",
    ],
    "B.Tech - Mechanical Engineering": [
        "Minor in Robotics & Automation",
        "Honors in Computational Fluid Dynamics",
        "Minor in Mechatronics",
    ],
    "B.Tech - Civil Engineering": [
        "Honors in Sustainable Structural Engineering",
        "Minor in GIS & Smart Infrastructure",
    ],
}

SKILLS_BY_BRANCH = {
    "B.Tech - Computer Science and Engineering": [
        "Python", "Java", "TypeScript", "React", "Node.js", "FastAPI",
        "PostgreSQL", "Docker", "Kubernetes", "Redis", "GraphQL", "AWS", "Git", "Linux",
    ],
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": [
        "Python", "PyTorch", "TensorFlow", "Scikit-learn", "Hugging Face Transformers",
        "LangChain", "FastAPI", "PostgreSQL", "Docker", "ONNX", "OpenCV", "Pandas", "MLflow",
    ],
    "B.Tech - Electronics and Communication Engineering": [
        "Embedded C", "C++", "Verilog", "VHDL", "ESP32", "STM32", "RTOS",
        "MATLAB", "Simulink", "MQTT", "KiCad", "Python", "FPGA (Xilinx Vivado)", "I2C/SPI/UART",
    ],
    "B.Tech - Electrical and Computer Engineering": [
        "Python", "C++", "Embedded C", "ESP32", "ROS2", "TensorFlow Lite",
        "React", "MQTT", "Docker", "PLC/SCADA", "MATLAB", "PostgreSQL", "Linux",
    ],
    "B.Tech - Electrical and Electronics Engineering": [
        "MATLAB", "Simulink", "PSCAD", "ETAP", "PLC/SCADA", "Embedded C",
        "STM32", "Power Electronics", "Altium Designer", "Python", "LabVIEW", "CAN Bus",
    ],
    "B.Tech - Mechanical Engineering": [
        "SolidWorks", "AutoCAD", "ANSYS Fluent", "ANSYS Mechanical", "CATIA",
        "Fusion 360", "MATLAB", "Python", "ROS2", "CNC G-Code", "GD&T", "Arduino",
    ],
    "B.Tech - Civil Engineering": [
        "AutoCAD", "STAAD.Pro", "ETABS", "Revit BIM", "Primavera P6",
        "QGIS", "Python", "HEC-RAS", "MX Road", "Civil 3D", "MS Project",
    ],
}

CERTIFICATIONS_BY_BRANCH = {
    "B.Tech - Computer Science and Engineering": [
        "AWS Certified Cloud Practitioner",
        "Meta Back-End Developer Specialization (Coursera)",
        "Docker & Kubernetes Hands-On Workshop — IEEE MBCET",
        "NPTEL Elite: Design and Analysis of Algorithms",
        "Postman API Fundamentals Student Expert",
    ],
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": [
        "DeepLearning.AI Machine Learning Specialization",
        "NVIDIA DLI: Fundamentals of Deep Learning",
        "Hugging Face NLP Course Certification",
        "NPTEL Elite+Silver: Deep Learning for Computer Vision",
        "Kaggle Machine Learning & Feature Engineering Track",
    ],
    "B.Tech - Electronics and Communication Engineering": [
        "Arm Accredited MCU Engineer — Embedded Systems",
        "NPTEL Elite: VLSI Physical Design with Verilog",
        "PCB Design & KiCad Fabrication Bootcamp — IEDC MBCET",
        "TI Precision Labs: Mixed-Signal & Sensor Interfacing",
        "Edge Impulse TinyML Workshop",
    ],
    "B.Tech - Electrical and Computer Engineering": [
        "ROS2 Robotics Middleware Intensive — FabLab Kerala",
        "Industrial IoT & MQTT Architecture Workshop",
        "NPTEL Elite: Introduction to Internet of Things",
        "AWS IoT Core Foundations",
        "Embedded Linux & Yocto Project Primer",
    ],
    "B.Tech - Electrical and Electronics Engineering": [
        "MathWorks Certified MATLAB & Simulink Associate",
        "EV Battery Management Systems (BMS) Certification — SAE",
        "Siemens TIA Portal PLC Programming Workshop",
        "NPTEL Elite: Power Electronics and Drives",
        "ETAP Power System Analysis Bootcamp",
    ],
    "B.Tech - Mechanical Engineering": [
        "Certified SolidWorks Associate (CSWA)",
        "ANSYS CFD Thermal & Aerodynamic Simulation Workshop",
        "Additive Manufacturing & DfAM Bootcamp — FabLab",
        "NPTEL Elite: Robotics and Mechatronics",
        "ASME GD&T Geometric Dimensioning Certificate",
    ],
    "B.Tech - Civil Engineering": [
        "Autodesk Certified Professional: Revit for Structural Design",
        "Bentley STAAD.Pro Seismic Analysis Workshop",
        "NPTEL Elite: Sustainable Construction Materials",
        "QGIS Spatial Hydrology & Flood Mapping Certificate",
        "IGBC Green Building & Net-Zero Campus Workshop",
    ],
}

PROJECT_POOLS: dict[str, list[dict[str, str]]] = {
    "B.Tech - Computer Science and Engineering": [
        {
            "title": "CampusBus Telemetry & Dynamic ETA Platform",
            "domain": "Full-Stack Web",
            "description": (
                "Built a real-time college transit tracking portal using React, FastAPI, WebSockets, and PostGIS "
                "to ingest GPS streams from 18 campus buses. Reduced student wait-time uncertainty by computing "
                "traffic-adjusted arrival windows with under 350ms broadcast latency."
            ),
        },
        {
            "title": "Zero-Trust Campus API Gateway & Rate Limiter",
            "domain": "Cloud & DevOps",
            "description": (
                "Engineered a reverse proxy and token-bucket rate limiter in Go and Redis supporting JWT rotation "
                "and anomaly alerts for student microservices. Load-tested at 4,500 requests/second with 99.94% "
                "uptime in Dockerized Kubernetes deployments."
            ),
        },
        {
            "title": "CodePulse Automated PR Security & Complexity Auditor",
            "domain": "Developer Tooling",
            "description": (
                "Developed a GitHub App webhook service in Python and FastAPI that parses AST diffs for OWASP "
                "vulnerabilities and cyclomatic complexity spikes. Flagged 92% of seeded injection flaws across "
                "30 student repositories in benchmark evaluations."
            ),
        },
        {
            "title": "MedVault FHIR-Compliant Clinic Records System",
            "domain": "Full-Stack Web",
            "description": (
                "Designed a role-based outpatient health record platform with TypeScript, Node.js, PostgreSQL, "
                "and field-level AES-256 encryption. Cut prescription retrieval latency by 64% using indexed "
                "composite queries and server-side pagination."
            ),
        },
        {
            "title": "ShardKV Distributed Key-Value Store with Raft Consensus",
            "domain": "Distributed Systems",
            "description": (
                "Implemented a fault-tolerant 5-node key-value cluster in Python and gRPC featuring leader election, "
                "log compaction, and snapshot recovery. Verified linearizable reads during simulated network "
                "partitions with sub-second failover recovery."
            ),
        },
        {
            "title": "FinLedger Real-Time UPI Fraud Rule Engine",
            "domain": "FinTech & Backend",
            "description": (
                "Constructed an event-driven transaction scoring pipeline using Kafka, FastAPI, and PostgreSQL "
                "materialized views to evaluate velocity anomalies. Achieved 12ms p95 rule evaluation across "
                "100,000 synthetic payment events."
            ),
        },
        {
            "title": "DocuGraph Collaborative Markdown & Knowledge Wiki",
            "domain": "Full-Stack Web",
            "description": (
                "Built a multi-user technical documentation workspace powered by React, Yjs CRDT conflict resolution, "
                "and PostgreSQL full-text search. Supported 40 concurrent editors with zero merge conflicts during "
                "department hackathon trials."
            ),
        },
        {
            "title": "KubeScale Predictive Pod Autoscaler for Burst Workloads",
            "domain": "Cloud & DevOps",
            "description": (
                "Created a custom Kubernetes Horizontal Pod Autoscaler controller in Python consuming Prometheus "
                "time-series metrics to pre-warm replicas before exam portal traffic spikes. Reduced cold-start "
                "HTTP 503 errors by 78% under Locust load tests."
            ),
        },
        {
            "title": "ExamSeat Constraint-Satisfied Hall Allocation Engine",
            "domain": "Algorithms & Backend",
            "description": (
                "Developed a graph-coloring and backtracking solver in Java and Spring Boot to assign 1,800+ "
                "students across classrooms while preventing adjacent branch seating. Shrunk manual timetable "
                "preparation from 6 hours to 14 seconds."
            ),
        },
        {
            "title": "PacketLens Lightweight eBPF Network Anomaly Monitor",
            "domain": "Cybersecurity & Systems",
            "description": (
                "Wrote a Linux socket telemetry collector and FastAPI dashboard visualizing port-scan bursts and "
                "DNS tunneling heuristics in real time. Detected simulated exfiltration traffic within 2.5 seconds "
                "at under 3% host CPU overhead."
            ),
        },
        {
            "title": "SkillForge Interactive SQL & Query Plan Sandbox",
            "domain": "EdTech & Full-Stack",
            "description": (
                "Built an isolated Dockerized PostgreSQL playground with React and EXPLAIN ANALYZE tree visualizations "
                "for database lab courses. Served 220 sophomore students with sandboxed read-only containers and "
                "automated query grading."
            ),
        },
        {
            "title": "GreenRoute Multi-Stop Parcel Delivery Optimizer",
            "domain": "Algorithms & Backend",
            "description": (
                "Implemented a Vehicle Routing Problem solver using OR-Tools, FastAPI, and OpenStreetMap road graphs "
                "for local cold-chain logistics. Improved simulated route fuel efficiency by 17.4% across 35 urban "
                "delivery nodes."
            ),
        },
    ],
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": [
        {
            "title": "Malayalam-English Code-Mixed Helpdesk RAG Assistant",
            "domain": "NLP & Generative AI",
            "description": (
                "Built a Retrieval-Augmented Generation pipeline using Hugging Face multilingual embeddings, Qdrant, "
                "and quantized Llama-3.2 inference for university academic regulations. Improved answer faithfulness "
                "by 31% over keyword search on a 250-question evaluation set."
            ),
        },
        {
            "title": "RetinaScan Diabetic Retinopathy Triage Classifier",
            "domain": "Computer Vision",
            "description": (
                "Fine-tuned an EfficientNet-B3 model in PyTorch with Grad-CAM interpretability overlays to grade "
                "fundus images across five severity stages. Reached 0.91 macro ROC-AUC and exported the model to "
                "ONNX for sub-80ms CPU inference."
            ),
        },
        {
            "title": "WaferDefect Vision Inspection Pipeline on Edge GPU",
            "domain": "Computer Vision",
            "description": (
                "Trained a YOLOv8-nano detector with synthetic MixUp augmentation to localize micro-scratches and "
                "solder bridges on PCB assemblies. Achieved 94.2% mAP@0.5 at 48 FPS using TensorRT FP16 quantization."
            ),
        },
        {
            "title": "ChurnGuard Tabular Explainability & Retention Scorer",
            "domain": "Machine Learning",
            "description": (
                "Engineered an XGBoost and SHAP-based subscription churn predictor with automated drift monitoring "
                "in MLflow and FastAPI. Increased top-decile recall to 86% while surfacing per-customer retention "
                "drivers for product teams."
            ),
        },
        {
            "title": "AudioGuard Acoustic Anomaly Detector for Industrial Pumps",
            "domain": "Audio ML & Signal Processing",
            "description": (
                "Developed a Mel-spectrogram autoencoder in PyTorch trained solely on normal bearing vibration audio "
                "to flag cavitation and misalignment early. Attained 0.89 F1-score across noisy factory test clips "
                "with 18ms sliding-window latency."
            ),
        },
        {
            "title": "LegalBrief Summarizer & Clause Risk Extractor",
            "domain": "NLP & Generative AI",
            "description": (
                "Created a long-document transformer pipeline combining DeBERTa clause classification and LoRA-tuned "
                "extractive summarization for SaaS vendor contracts. Reduced manual contract review time by 55% in "
                "benchmark user trials."
            ),
        },
        {
            "title": "SignBridge Real-Time ISL Gesture-to-Speech Translator",
            "domain": "Computer Vision",
            "description": (
                "Combined MediaPipe skeletal keypoints with a temporal Bi-GRU sequence network in PyTorch to classify "
                "65 Indian Sign Language phrases at 30 FPS. Packaged as a browser-accessible FastAPI + WebRTC demo "
                "achieving 91.5% test accuracy."
            ),
        },
        {
            "title": "GridCast Solar Irradiance & Microgrid Load Forecaster",
            "domain": "Time-Series ML",
            "description": (
                "Trained a Temporal Fusion Transformer and LightGBM ensemble on weather telemetry and rooftop PV "
                "inverter logs to forecast 24-hour net campus demand. Lowered RMSE by 22% compared to ARIMA baselines."
            ),
        },
        {
            "title": "ResumeAudit Bias-Free Candidate Representation Bench",
            "domain": "Responsible AI",
            "description": (
                "Evaluated embedding similarity fairness across anonymized technical resumes using counterfactual "
                "perturbation tests in Scikit-learn and Sentence-Transformers. Demonstrated demographic parity gap "
                "reduction from 11.4% to 1.8% after feature masking."
            ),
        },
        {
            "title": "CropPulse Satellite NDVI & Pest Outbreak Early Warning",
            "domain": "Geospatial ML",
            "description": (
                "Fused Sentinel-2 multispectral patches with U-Net segmentation in PyTorch to identify paddy stress "
                "zones across Kerala agricultural blocks. Produced weekly GeoJSON risk heatmaps with 88% IoU accuracy."
            ),
        },
    ],
    "B.Tech - Electronics and Communication Engineering": [
        {
            "title": "LoRaWAN Cold-Chain Vaccine Telemetry Node",
            "domain": "Embedded & IoT",
            "description": (
                "Designed a custom 2-layer KiCad PCB around an STM32L0 MCU, SX1276 LoRa transceiver, and high-accuracy "
                "PT1000 RTD front-end for rural clinic cold boxes. Achieved 14-month projected coin-cell autonomy "
                "using deep-sleep duty cycling and MQTT gateway bridging."
            ),
        },
        {
            "title": "RISC-V 5-Stage Pipelined Core with Hazard Forwarding",
            "domain": "VLSI & Signal Processing",
            "description": (
                "Implemented an RV32I 5-stage pipelined processor in Verilog with branch prediction and data hazard "
                "forwarding, synthesized on a Xilinx Artix-7 FPGA in Vivado. Passed 100% of custom assembly testbenches "
                "at 100 MHz clock closure."
            ),
        },
        {
            "title": "EdgeWake Keyword Spotting on ESP32-S3 with TinyML",
            "domain": "Embedded & IoT",
            "description": (
                "Quantized a depthwise-separable CNN to int8 TFLite Micro and deployed it on an ESP32-S3 with an I2S "
                "MEMS microphone for offline voice actuation. Achieved 93.4% wake-word accuracy within 95 KB SRAM "
                "and 42ms inference time."
            ),
        },
        {
            "title": "BLE 5.3 Multi-Parameter Wearable ECG & SpO2 Patch",
            "domain": "Biomedical Embedded",
            "description": (
                "Interfaced an ADS1292R analog front-end and MAX30102 optical sensor with nRF52840 under Zephyr RTOS "
                "to stream filtered PPG/ECG packets. Implemented real-time IIR notch filtering onboard, cutting motion "
                "artifact false alarms by 41%."
            ),
        },
        {
            "title": "FPGA-Accelerated Sobel & Canny Real-Time Video Filter",
            "domain": "VLSI & Signal Processing",
            "description": (
                "Architected a streaming line-buffer Sobel and Canny edge-detection pipeline in Verilog over AXI4-Stream "
                "for 720p@60fps HDMI input. Utilized under 18% of Zynq-7000 LUTs while achieving 16x speedup over "
                "embedded ARM software execution."
            ),
        },
        {
            "title": "uWave 2.4 GHz Microstrip Patch Antenna Array for UAV Links",
            "domain": "RF & Communications",
            "description": (
                "Simulated and fabricated a 2x2 inset-fed microstrip patch array on FR4 substrate using Ansys HFSS "
                "and VNA S-parameter testing. Measured -21 dB return loss at 2.44 GHz with 9.2 dBi directional gain."
            ),
        },
        {
            "title": "CAN-FD Vehicle Diagnostic Gateway & Anomaly Sniffer",
            "domain": "Embedded & Automotive",
            "description": (
                "Developed an STM32F4 CAN-FD bus monitor with FreeRTOS tasks logging powertrain frames to microSD and "
                "streaming J1939 alerts over Wi-Fi. Detected injected arbitration-ID spoofing frames in under 8ms."
            ),
        },
        {
            "title": "SDR Spectrum Occupancy Scanner for Cognitive Radio",
            "domain": "RF & Communications",
            "description": (
                "Built an RTL-SDR + GNU Radio wideband energy detector in Python/C++ scanning 400–900 MHz bands "
                "with adaptive noise-floor thresholding. Logged real-time spectrogram heatmaps and achieved 95% "
                "occupied-channel detection at -5 dB SNR."
            ),
        },
        {
            "title": "Smart-Agri Soil NPK & Automated Drip Valve Controller",
            "domain": "Embedded & IoT",
            "description": (
                "Built an RS-485 Modbus soil nutrient and moisture controller on ESP32 driving latching solenoid "
                "valves via solar-charged LiFePO4 packs. Reduced simulated irrigation water consumption by 34% across "
                "a 14-day greenhouse pilot."
            ),
        },
        {
            "title": "Low-Power 8-Bit SAR ADC Layout in 180nm CMOS",
            "domain": "VLSI & Signal Processing",
            "description": (
                "Designed and simulated a charge-redistribution 8-bit SAR ADC schematic and DRC/LVS-clean layout in "
                "Cadence Virtuoso at 1.8V supply. Achieved 7.6 ENOB and 145 uW power dissipation at 1 MS/s."
            ),
        },
    ],
    "B.Tech - Electrical and Computer Engineering": [
        {
            "title": "ROS2 Autonomous Warehouse AMR with LiDAR SLAM",
            "domain": "Robotics & Cyber-Physical",
            "description": (
                "Integrated a Raspberry Pi 5 running ROS2 Humble, RPLiDAR A1, and STM32 differential-drive motor "
                "PID controllers for indoor Cartographer SLAM. Navigated dynamic obstacle corridors at 0.8 m/s with "
                "under 4cm waypoint repeatability."
            ),
        },
        {
            "title": "Smart Substation Thermal & Partial-Discharge Edge Monitor",
            "domain": "Industrial IoT",
            "description": (
                "Combined MLX90640 IR thermal arrays and ultrasonic sensors on an ESP32-S3 with MQTT alerts to a "
                "React/FastAPI operator console. Flagged simulated busbar hotspot anomalies 12 minutes earlier than "
                "threshold relays."
            ),
        },
        {
            "title": "PLC-to-Cloud OPC-UA Digital Twin for Bottle Sorting Line",
            "domain": "Industrial Automation",
            "description": (
                "Connected a Siemens S7-1200 PLC ladder workflow to an Edge Python OPC-UA bridge and live WebGL "
                "dashboard. Synchronized conveyor cycle telemetry at 10 Hz and tracked OEE downtime automatically."
            ),
        },
        {
            "title": "Edge-AI Helmet & PPE Compliance Camera for Lab Floors",
            "domain": "Edge AI & Embedded",
            "description": (
                "Deployed a pruned MobileNet-SSD model on Jetson Orin Nano with GPIO relay interlocks for CNC "
                "workshop safety zones. Achieved 92.8% PPE detection precision at 32 FPS with zero cloud dependency."
            ),
        },
        {
            "title": "Bidirectional Smart Meter & Time-of-Use Tariff Optimizer",
            "domain": "Smart Grid & IoT",
            "description": (
                "Engineered an ADE7953 energy-metering node on ESP32 paired with a FastAPI scheduling backend that "
                "shifts EV charger loads to off-peak slots. Reduced simulated monthly peak demand charges by 19%."
            ),
        },
        {
            "title": "Drone-Mounted LiFePO4 Acoustic Line Fault Locator",
            "domain": "Cyber-Physical Systems",
            "description": (
                "Built an onboard STM32 + GPS acoustic corona-discharge logger synced to MAVLink telemetry for "
                "11 kV overhead distribution inspections. Automated fault geo-tagging within a 3-meter radius."
            ),
        },
        {
            "title": "Modbus-TCP Microgrid SCADA Historian & Anomaly Alerter",
            "domain": "Industrial IoT",
            "description": (
                "Developed an asynchronous Python Modbus-TCP poller storing inverter voltage/THD metrics in TimescaleDB "
                "with React alert timelines. Sustained 500ms polling across 12 virtualized DER nodes."
            ),
        },
    ],
    "B.Tech - Electrical and Electronics Engineering": [
        {
            "title": "Active Cell-Balancing Li-Ion BMS for Two-Wheeler EV",
            "domain": "Power Systems & EV",
            "description": (
                "Designed a 13S 48V Battery Management System around TI BQ76940 and STM32 implementing Coulomb-counting "
                "EKF SoC estimation and flyback active balancing. Reduced inter-cell voltage drift below 18mV over "
                "25 charge-discharge test cycles."
            ),
        },
        {
            "title": "Field-Oriented Control (FOC) BLDC Drive in Simulink & DSP",
            "domain": "Power Systems & EV",
            "description": (
                "Modeled and validated a sensorless FOC inverter with Space Vector PWM in MATLAB/Simulink and TI "
                "C2000 LaunchPad. Lowered phase current THD by 28% and achieved smooth torque response down to 80 RPM."
            ),
        },
        {
            "title": "MPPT Solar Hybrid Inverter with Bidirectional DC-DC Stage",
            "domain": "Renewable Energy",
            "description": (
                "Built a 1 kW Perturb-and-Observe MPPT boost converter coupled with a single-phase full-bridge "
                "inverter simulated in PSCAD and tested on bench hardware. Achieved 96.1% conversion efficiency at "
                "rated irradiance."
            ),
        },
        {
            "title": "IEEE 14-Bus IEEE Fault & Relay Coordination Study in ETAP",
            "domain": "Power Systems & EV",
            "description": (
                "Performed short-circuit, load-flow, and IDMT overcurrent relay coordination simulations for a "
                "campus 11 kV ring-main network in ETAP. Eliminated sympathetic tripping across 6 feeder zones."
            ),
        },
        {
            "title": "Automated Power Factor Correction via Thyristor-Switched Caps",
            "domain": "Power Electronics",
            "description": (
                "Constructed a zero-crossing triac/thyristor capacitor bank controller on Arduino Mega measuring "
                "reactive power via zero-cross phase detection. Improved inductive motor bench PF from 0.71 to 0.98 "
                "within 2 grid cycles."
            ),
        },
        {
            "title": "Solid-State DC Circuit Breaker for 400V Microgrids",
            "domain": "Power Electronics",
            "description": (
                "Simulated and prototyped a SiC MOSFET hybrid DC breaker with MOV energy absorption in LTSpice "
                "and Altium Designer. Interrupted 40A fault surges in under 12 microseconds without contact arcing."
            ),
        },
        {
            "title": "PLC-Controlled Automated Substation Capacitor & Tap Changer",
            "domain": "Industrial Automation",
            "description": (
                "Programmed an Allen-Bradley MicroLogix ladder sequence with HMI SCADA screens for automated feeder "
                "voltage regulation. Kept simulated busbar voltage within +-2% across 30% step load swings."
            ),
        },
    ],
    "B.Tech - Mechanical Engineering": [
        {
            "title": "6-DOF Collaborative Pick-and-Place Robotic Arm Kinematics",
            "domain": "CAD & Robotics",
            "description": (
                "Modeled a 6-DOF articulated manipulator in SolidWorks and implemented inverse kinematics with "
                "MoveIt2 in ROS2 Gazebo. Verified collision-free pick trajectories with +-1.2mm end-effector accuracy."
            ),
        },
        {
            "title": "Liquid-Cooled EV Battery Pack Cold Plate CFD Optimization",
            "domain": "Thermal & CFD",
            "description": (
                "Designed serpentine and pin-fin aluminum cold plates in SolidWorks and ran conjugate heat-transfer "
                "CFD simulations in ANSYS Fluent at 3C discharge rates. Lowered peak cell temperature by 6.8 C and "
                "pressure drop by 19%."
            ),
        },
        {
            "title": "Topology-Optimized FSAE Upright & Hub Assembly",
            "domain": "CAD & Structural FEA",
            "description": (
                "Performed static and fatigue FEA on a CNC-machinable 7075-T6 aluminum wheel upright in ANSYS "
                "Mechanical under 3G cornering and braking loads. Cut component mass by 31% while maintaining a "
                "minimum 2.1 safety factor."
            ),
        },
        {
            "title": "Automated Pneumatic Sheet-Metal Bending & Vision Counter",
            "domain": "Mechatronics",
            "description": (
                "Integrated double-acting pneumatic cylinders, proximity sensors, and an Arduino + OpenCV part "
                "counter for a small-batch fabrication jig. Doubled cycle repeatability and cut operator fatigue."
            ),
        },
        {
            "title": "Vertical-Axis Savonius-Darrieus Hybrid Micro-Wind Rotor",
            "domain": "Thermal & CFD",
            "description": (
                "Simulated unsteady sliding-mesh aerodynamics of a 3-blade hybrid VAWT in ANSYS Fluent and "
                "3D-printed a wind-tunnel test scale model. Improved low-wind self-starting torque by 24% at 4 m/s."
            ),
        },
        {
            "title": "3-Axis Desktop CNC PCB Milling & Engraving Retrofit",
            "domain": "Manufacturing & CNC",
            "description": (
                "Assembled a NEMA-17 ball-screw gantry frame in Fusion 360 driven by GRBL firmware and custom "
                "G-code post-processors. Achieved 0.08mm trace isolation repeatability on FR4 copper-clad boards."
            ),
        },
        {
            "title": "Regenerative Electromagnetic Shock Absorber Prototype",
            "domain": "Automotive & Mechatronics",
            "description": (
                "Designed a rack-and-pinion rotary generator damper in CATIA coupled with a buck-boost energy "
                "harvesting circuit. Recovered 14.5W average electrical power on a simulated ISO Class-C road rig."
            ),
        },
    ],
    "B.Tech - Civil Engineering": [
        {
            "title": "Seismic Base-Isolation Analysis of G+10 Hospital Frame",
            "domain": "Structural Engineering",
            "description": (
                "Modeled a G+10 reinforced concrete hospital building in ETABS comparing fixed-base vs. lead-rubber "
                "bearing isolation under IS 1893 Zone-III response spectra. Reduced inter-story drift by 52% and "
                "base shear by 41%."
            ),
        },
        {
            "title": "GIS-Based Urban Flash-Flood Susceptibility & Culvert Sizing",
            "domain": "Water Resources & GIS",
            "description": (
                "Processed 12.5m ALOS DEM terrain and IMD rainfall curves in QGIS and HEC-RAS to map stormwater "
                "bottlenecks across a 28 sq km urban watershed. Proposed detention basin upgrades reducing peak "
                "runoff overflow by 29%."
            ),
        },
        {
            "title": "Pervious Geopolymer Concrete Mix Using Industrial Fly Ash",
            "domain": "Sustainable Materials",
            "description": (
                "Formulated and cured 18 trial geopolymer concrete mixes replacing 100% OPC with fly ash and GGBFS "
                "activated by alkaline solutions. Attained 34.6 MPa 28-day compressive strength with 18% lower "
                "embodied carbon."
            ),
        },
        {
            "title": "4D BIM Schedule & Clash-Detection Workflow for Campus Block",
            "domain": "BIM & Construction Mgmt",
            "description": (
                "Integrated architectural, structural, and MEP models in Autodesk Revit with Primavera P6 activity "
                "timelines to simulate construction sequencing. Resolved 37 critical MEP-beam clashes prior to "
                "tender estimation."
            ),
        },
        {
            "title": "Smart Pavement Strain & Axle-Load Monitoring Testbed",
            "domain": "Smart Infrastructure",
            "description": (
                "Embedded piezoelectric strain gauges and ESP32 data loggers inside asphalt test slabs to classify "
                "axle overload events. Correlated peak micro-strain signatures with fatigue life degradation models."
            ),
        },
    ],
}

INTERNSHIP_TEMPLATES: dict[str, list[dict[str, Any]]] = {
    "B.Tech - Computer Science and Engineering": [
        {
            "role": "Backend Software Engineering Intern",
            "company_type": "Technopark IT Firm",
            "duration_months": 2,
            "summary": "Developed REST endpoints in FastAPI and PostgreSQL, adding Redis query caching that cut dashboard API latency by 38%.",
        },
        {
            "role": "Full-Stack Developer Intern",
            "company_type": "Early-Stage SaaS Startup",
            "duration_months": 3,
            "summary": "Shipped React TypeScript analytics views and automated Playwright end-to-end tests across CI/CD pull requests.",
        },
        {
            "role": "Cloud & DevOps Intern",
            "company_type": "Mid-Size Product Engineering Co.",
            "duration_months": 2,
            "summary": "Containerized three Python microservices with multi-stage Dockerfiles and configured GitHub Actions staging deploys.",
        },
    ],
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": [
        {
            "role": "Applied AI / ML Intern",
            "company_type": "Early-Stage SaaS Startup",
            "duration_months": 3,
            "summary": "Built document chunking and vector retrieval evaluation harnesses in Python and Sentence-Transformers for enterprise search.",
        },
        {
            "role": "Computer Vision Intern",
            "company_type": "Technopark IT Firm",
            "duration_months": 2,
            "summary": "Annotated and trained defect-detection models in PyTorch and OpenCV, improving precision on glare-heavy inspection frames by 9%.",
        },
        {
            "role": "Data Science Intern",
            "company_type": "FinTech Analytics Firm",
            "duration_months": 2,
            "summary": "Engineered feature pipelines in Pandas and Scikit-learn to score merchant onboarding risk with calibrated probabilities.",
        },
    ],
    "B.Tech - Electronics and Communication Engineering": [
        {
            "role": "Embedded Firmware Intern",
            "company_type": "IoT Hardware Startup",
            "duration_months": 2,
            "summary": "Wrote I2C/SPI sensor drivers in Embedded C on STM32CubeIDE and reduced sleep-mode current draw by 45%.",
        },
        {
            "role": "VLSI Verification Trainee",
            "company_type": "Semiconductor Design House",
            "duration_months": 3,
            "summary": "Created SystemVerilog testbenches and functional coverage assertions for AMBA APB peripheral IP blocks.",
        },
        {
            "role": "RF & Telemetry Project Intern",
            "company_type": "Core Engineering PSU/R&D",
            "duration_months": 2,
            "summary": "Assisted with S-parameter bench characterization and automated Python VISA instrument data capture.",
        },
    ],
    "B.Tech - Electrical and Computer Engineering": [
        {
            "role": "Industrial IoT Engineering Intern",
            "company_type": "Automation & Controls Integrator",
            "duration_months": 2,
            "summary": "Implemented MQTT telemetry bridges between field ESP32 gateways and cloud time-series dashboards.",
        },
        {
            "role": "Robotics Software Intern",
            "company_type": "Early-Stage Robotics Startup",
            "duration_months": 3,
            "summary": "Tuned ROS2 Nav2 costmap parameters and wrote C++ sensor fusion nodes for indoor mobile robots.",
        },
    ],
    "B.Tech - Electrical and Electronics Engineering": [
        {
            "role": "EV Powertrain & BMS Intern",
            "company_type": "EV Mobility Startup",
            "duration_months": 2,
            "summary": "Tested cell characterization curves and calibrated CAN-bus fault thresholds on 48V Li-ion pack prototypes.",
        },
        {
            "role": "Power Systems Engineering Trainee",
            "company_type": "Core Engineering PSU/R&D",
            "duration_months": 2,
            "summary": "Assisted substation protection engineers with ETAP load-flow modeling and transformer oil-dissolved gas logs.",
        },
    ],
    "B.Tech - Mechanical Engineering": [
        {
            "role": "CAD & Product Design Intern",
            "company_type": "Automotive Tier-1 Supplier",
            "duration_months": 2,
            "summary": "Created parametric SolidWorks sheet-metal bracket assemblies and GD&T manufacturing drawings for tooling review.",
        },
        {
            "role": "CFD & Thermal Simulation Intern",
            "company_type": "Core Engineering PSU/R&D",
            "duration_months": 3,
            "summary": "Generated hex-dominant meshes in ANSYS Fluent to evaluate heat-exchanger fin pressure drops.",
        },
    ],
    "B.Tech - Civil Engineering": [
        {
            "role": "Structural Design & BIM Intern",
            "company_type": "Infrastructure Consultancy",
            "duration_months": 2,
            "summary": "Drafted reinforced concrete framing schedules in AutoCAD/Revit and assisted STAAD.Pro wind-load checks.",
        },
        {
            "role": "Site & Planning Engineering Intern",
            "company_type": "Smart Cities EPC Contractor",
            "duration_months": 2,
            "summary": "Tracked BOQ quantities, concrete cube slump tests, and Primavera P6 weekly progress baselines on site.",
        },
    ],
}

PUBLICATION_TEMPLATES: dict[str, list[dict[str, Any]]] = {
    "B.Tech - Computer Science and Engineering": [
        {"title": "Low-Overhead Token-Bucket Rate Limiting for Microservice Gateways", "venue": "IEEE INDICON Student Symposium", "year": 2026},
        {"title": "Comparative Latency Study of CRDT Synchronization in Collaborative Web Editors", "venue": "Springer ICACCI Workshop", "year": 2026},
    ],
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": [
        {"title": "Quantized Retrieval-Augmented Generation for Code-Mixed Academic Corpora", "venue": "IEEE CONECCT Conference", "year": 2026},
        {"title": "Fairness-Aware Tabular Representations in Campus Placement Scoring", "venue": "ACM India Compute Student Track", "year": 2026},
        {"title": "Lightweight Vision Transformers for Real-Time PCB Micro-Defect Inspection", "venue": "IEEE TENCON", "year": 2025},
    ],
    "B.Tech - Electronics and Communication Engineering": [
        {"title": "Sub-100KB Int8 TinyML Keyword Spotting on Dual-Core RISC/Xtensa MCUs", "venue": "IEEE VLSID Student Forum", "year": 2026},
        {"title": "Compact 2x2 Microstrip Array Design for Beyond-Visual-Line-of-Sight UAV Telemetry", "venue": "IEEE APSAR Workshop", "year": 2025},
    ],
    "B.Tech - Electrical and Computer Engineering": [
        {"title": "Hybrid LiDAR-Inertial Localization for Cluttered Indoor Warehouse AMRs", "venue": "IEEE ICRA Workshop on Field Robotics", "year": 2026},
    ],
    "B.Tech - Electrical and Electronics Engineering": [
        {"title": "Extended Kalman Filter SoC Estimation with Active Flyback Balancing for 48V Packs", "venue": "IEEE PEDES", "year": 2026},
    ],
    "B.Tech - Mechanical Engineering": [
        {"title": "Conjugate Heat-Transfer Optimization of Pin-Fin EV Cold Plates under Fast Discharge", "venue": "ASME IMECE Student Paper", "year": 2026},
    ],
    "B.Tech - Civil Engineering": [
        {"title": "Mechanical & Carbon-Footprint Evaluation of Fly-Ash Geopolymer Pervious Concrete", "venue": "Elsevier Materials Today: Proceedings", "year": 2026},
    ],
}


def generate_semester_cgpas(target_cgpa: float, rng: random.Random, archetype: str) -> list[float]:
    """Generate 6 realistic semester GPAs (Sem I to Sem VI) consistent with overall CGPA."""
    offsets = [rng.uniform(-0.35, 0.35) for _ in range(6)]
    if archetype == "rising_builder":
        # Hands-on builders often dip slightly early and climb in Sem IV-VI
        offsets = [-0.32, -0.22, -0.08, 0.12, 0.22, 0.28]
        offsets = [o + rng.uniform(-0.08, 0.08) for o in offsets]
    mean_offset = sum(offsets) / 6.0
    semesters = [round(min(9.95, max(5.50, target_cgpa + (o - mean_offset))), 2) for o in offsets]
    # Fine-tune Sem VI so exact average matches target_cgpa within <= 0.01
    diff = round(target_cgpa * 6 - sum(semesters[:-1]), 2)
    if 5.50 <= diff <= 9.95:
        semesters[-1] = round(diff, 2)
    return semesters


def build_students() -> list[dict[str, Any]]:
    rng = random.Random(SEED)

    # Exact branch list of length 50
    branch_list: list[str] = []
    for branch, count in BRANCH_COUNTS.items():
        branch_list.extend([branch] * count)
    assert len(branch_list) == 50
    rng.shuffle(branch_list)

    # Placement status: 37 Unplaced - Eligible (74%), 8 Placed - Standard, 5 Placed - Dream
    placement_statuses = (
        ["Unplaced - Eligible"] * 37
        + ["Placed - Standard"] * 8
        + ["Placed - Dream"] * 5
    )
    rng.shuffle(placement_statuses)

    # Live backlogs: 41 with 0 (82%), 9 with 1..3 (18%), placed on unplaced students
    unplaced_indices = [i for i, st in enumerate(placement_statuses) if st == "Unplaced - Eligible"]
    backlog_holders = set(rng.sample(unplaced_indices, 9))
    backlog_counts = [1, 1, 1, 1, 1, 2, 2, 2, 3]
    rng.shuffle(backlog_counts)
    live_backlog_map = {idx: cnt for idx, cnt in zip(backlog_holders, backlog_counts)}

    # Honors/Minor flags: 15 True (30%), 35 False
    honors_flags = [True] * 15 + [False] * 35
    rng.shuffle(honors_flags)

    # Publications flags: 10 True (20%), 40 False
    pub_flags = [True] * 10 + [False] * 40
    rng.shuffle(pub_flags)

    # Track project indices per branch to guarantee distinct non-repetitive sets
    branch_proj_cursors: dict[str, int] = {b: 0 for b in BRANCHES}
    branch_pub_cursors: dict[str, int] = {b: 0 for b in BRANCHES}

    students: list[dict[str, Any]] = []
    for idx in range(50):
        student_id = f"POD-2027-{idx + 1:03d}"
        branch = branch_list[idx]
        live_backlogs = live_backlog_map.get(idx, 0)
        placement_status = placement_statuses[idx]

        # Archetype diversity
        if honors_flags[idx] or pub_flags[idx]:
            archetype = "researcher"
            cgpa = round(rng.uniform(8.20, 9.65), 2)
        elif live_backlogs > 0:
            archetype = "rising_builder"
            cgpa = round(rng.uniform(6.20, 7.65), 2)
        else:
            archetype = rng.choice(["balanced", "rising_builder", "high_achiever"])
            if archetype == "high_achiever":
                cgpa = round(rng.uniform(8.35, 9.55), 2)
            elif archetype == "rising_builder":
                cgpa = round(rng.uniform(6.75, 8.15), 2)
            else:
                cgpa = round(rng.uniform(7.25, 8.70), 2)

        if placement_status == "Placed - Dream" and cgpa < 7.80:
            cgpa = round(rng.uniform(8.10, 9.45), 2)

        semester_cgpa = generate_semester_cgpas(cgpa, rng, archetype)
        cgpa = round(sum(semester_cgpa) / 6.0, 2)
        cgpa = min(9.65, max(6.20, cgpa))

        closed_backlogs = 0 if cgpa >= 8.40 else rng.choices([0, 1, 2, 3], weights=[55, 25, 13, 7])[0]

        honors_or_minor = None
        if honors_flags[idx] and cgpa >= 7.50:
            honors_or_minor = rng.choice(HONORS_MINORS_BY_BRANCH[branch])

        # Skills: 5 to 10 concrete skills
        branch_skills = SKILLS_BY_BRANCH[branch]
        n_skills = rng.randint(6, min(10, len(branch_skills)))
        skills = rng.sample(branch_skills, n_skills)

        # Projects: 2 or 3 distinct engineering projects
        pool = PROJECT_POOLS[branch]
        n_projects = 3 if archetype in ("rising_builder", "high_achiever", "researcher") and rng.random() > 0.35 else 2
        start_c = branch_proj_cursors[branch]
        projects = []
        for p_i in range(n_projects):
            proj = pool[(start_c + p_i) % len(pool)]
            projects.append(dict(proj))
        branch_proj_cursors[branch] = (start_c + n_projects) % len(pool)

        # Internships: 0 to 2
        intern_pool = INTERNSHIP_TEMPLATES[branch]
        if archetype == "rising_builder" or placement_status != "Unplaced - Eligible":
            n_interns = rng.choices([1, 2], weights=[65, 35])[0]
        else:
            n_interns = rng.choices([0, 1, 2], weights=[25, 55, 20])[0]
        internships = [dict(x) for x in rng.sample(intern_pool, min(n_interns, len(intern_pool)))]

        # Publications: 0 or 1 (~20%)
        publications = []
        if pub_flags[idx]:
            pub_pool = PUBLICATION_TEMPLATES[branch]
            p_cur = branch_pub_cursors[branch]
            publications.append(dict(pub_pool[p_cur % len(pub_pool)]))
            branch_pub_cursors[branch] += 1

        # Certifications & workshops: 1 to 3
        cert_pool = CERTIFICATIONS_BY_BRANCH[branch]
        certifications_and_workshops = rng.sample(cert_pool, rng.randint(1, min(3, len(cert_pool))))

        students.append(
            {
                "student_id": student_id,
                "branch": branch,
                "honors_or_minor": honors_or_minor,
                "cgpa": cgpa,
                "semester_cgpa": semester_cgpa,
                "live_backlogs": live_backlogs,
                "closed_backlogs": closed_backlogs,
                "skills": skills,
                "projects": projects,
                "internships": internships,
                "publications": publications,
                "certifications_and_workshops": certifications_and_workshops,
                "placement_status": placement_status,
            }
        )

    return students


def validate_students(students: list[dict[str, Any]]) -> None:
    required_keys = {
        "student_id",
        "branch",
        "honors_or_minor",
        "cgpa",
        "semester_cgpa",
        "live_backlogs",
        "closed_backlogs",
        "skills",
        "projects",
        "internships",
        "publications",
        "certifications_and_workshops",
        "placement_status",
    }
    assert len(students) == 50, f"Expected 50 students, got {len(students)}"
    ids = [s["student_id"] for s in students]
    assert len(set(ids)) == 50, "Duplicate student_ids detected"
    for s in students:
        missing = required_keys - set(s.keys())
        assert not missing, f"Missing keys in {s.get('student_id')}: {missing}"
        assert s["branch"] in BRANCHES, f"Invalid branch: {s['branch']}"
        assert 6.20 <= s["cgpa"] <= 9.65, f"CGPA out of range: {s['cgpa']}"
        assert len(s["semester_cgpa"]) == 6, "semester_cgpa must have 6 values"
        assert 0 <= s["live_backlogs"] <= 3
        assert 0 <= s["closed_backlogs"] <= 3
        assert 5 <= len(s["skills"]) <= 10
        assert 2 <= len(s["projects"]) <= 3
        for p in s["projects"]:
            assert {"title", "domain", "description"} <= set(p.keys())
        assert 0 <= len(s["internships"]) <= 2
        assert 0 <= len(s["publications"]) <= 1
        assert 1 <= len(s["certifications_and_workshops"]) <= 3
        assert s["placement_status"] in {
            "Unplaced - Eligible",
            "Placed - Standard",
            "Placed - Dream",
        }


def main() -> None:
    students = build_students()
    validate_students(students)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(students, f, indent=2, ensure_ascii=False)

    branch_summary = Counter(s["branch"] for s in students)
    placement_summary = Counter(s["placement_status"] for s in students)
    zero_backlogs = sum(1 for s in students if s["live_backlogs"] == 0)
    with_honors = sum(1 for s in students if s["honors_or_minor"] is not None)
    with_pubs = sum(1 for s in students if len(s["publications"]) > 0)

    print(f"Generated {len(students)} valid student profiles -> {OUTPUT_PATH}")
    print("\n--- Branch Breakdown ---")
    for b, c in sorted(branch_summary.items()):
        print(f"  {b}: {c}")
    print("\n--- Placement Status Breakdown ---")
    for status, c in sorted(placement_summary.items()):
        print(f"  {status}: {c}")
    print(
        f"\nCohorts stats: zero live backlogs={zero_backlogs}/50 ({zero_backlogs*2}%), "
        f"honors/minor={with_honors}/50, publications={with_pubs}/50"
    )


if __name__ == "__main__":
    main()
