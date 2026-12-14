import { useEffect, useState } from "react";
import { SmoothScrollProvider } from "./components/SmoothScrollProvider";
import { ScrollLiftCard, ScrollAwareHeader } from "./components/ScrollMotionPrimitives";
import "./styles.css";

const PRESETS = {
  all: { label: "All Students", jd: "", cgpa: 0.0, backlogs: 10, branches: null },
  structural: {
    label: "Structural Engineering",
    jd: "Seeking a Smart Infrastructure & Structural BIM Engineer proficient in ETABS, STAAD.Pro, Autodesk Revit 4D BIM, QGIS flood modeling, and sustainable concrete materials.",
    cgpa: 0.0,
    backlogs: 0,
    branches: ["Civil Engineering"],
  },
  embedded: {
    label: "Embedded IoT & TinyML",
    jd: "Looking for an Embedded IoT and Edge AI engineer experienced with STM32 or ESP32 firmware, RTOS, MQTT telemetry, KiCad PCB design, and TinyML or computer vision deployment on edge devices.",
    cgpa: 5.0,
    backlogs: 0,
    branches: [
      "Electronics and Communication Engineering",
      "Electrical and Computer Engineering",
      "Electrical and Electronics Engineering",
    ],
  },
  fullstack: {
    label: "Full-Stack & Cloud Backend",
    jd: "Hiring a Full-Stack & Cloud Backend Engineer proficient in Python FastAPI, React TypeScript, PostgreSQL, Redis, Docker, and Kubernetes for scalable SaaS microservices.",
    cgpa: 5.0,
    backlogs: 0,
    branches: [
      "Computer Science and Engineering",
      "Computer Science and Engineering (Artificial Intelligence)",
      "Electrical and Computer Engineering",
    ],
  },
  genai: {
    label: "Applied AI / RAG / Vision",
    jd: "Seeking an Applied AI / ML Engineer with hands-on PyTorch, Hugging Face Transformers, RAG pipelines, ONNX/TensorRT optimization, and evaluation harnesses for NLP or computer vision.",
    cgpa: 5.5,
    backlogs: 0,
    branches: [
      "Computer Science and Engineering (Artificial Intelligence)",
      "Computer Science and Engineering",
    ],
  },
};

export default function App() {
  const [activePreset, setActivePreset] = useState("all");
  const [jd, setJd] = useState("");
  const [minCgpa, setMinCgpa] = useState(0);
  const [maxBacklogs, setMaxBacklogs] = useState(10);
  const [branches, setBranches] = useState([]);
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [stats, setStats] = useState({ total: 0, unplaced: 0, qualified: 0, engine: "Domain + Merit" });
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/metadata")
      .then((r) => r.json())
      .then((data) => {
        const list = data.branches || [];
        setBranches(list);
        setSelectedBranches(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!branches.length) return;
    const timer = setTimeout(() => {
      runSearch();
    }, 180);
    return () => clearTimeout(timer);
  }, [jd, minCgpa, maxBacklogs, selectedBranches, branches.length]);

  async function runSearch() {
    setLoading(true);
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_description: jd,
          min_cgpa: Number(minCgpa),
          max_live_backlogs: Number(maxBacklogs),
          allowed_branches: selectedBranches,
          top_k: 0,
        }),
      });
      const data = await res.json();
      setStats({
        total: data.total_students ?? 0,
        unplaced: data.unplaced_students ?? 0,
        qualified: data.eligible_students ?? 0,
        engine: data.cloud_llm_configured ? "Cloud LLM" : "Domain + Merit",
      });
      setCandidates(data.candidates || []);
    } finally {
      setLoading(false);
    }
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    setActivePreset(key);
    setJd(p.jd);
    setMinCgpa(p.cgpa);
    setMaxBacklogs(p.backlogs);
    setSelectedBranches(
      p.branches
        ? branches.filter((b) => p.branches.includes(b.replace("B.Tech - ", "")))
        : branches
    );
  }

  return (
    <SmoothScrollProvider>
      <ScrollAwareHeader>
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">PX</div>
            <div>
              <h1 className="brand-title">Podex</h1>
              <p className="brand-sub">MBCET Pod.ai Reverse Recruitment &amp; Bias-Free Discovery</p>
            </div>
          </div>
          <span className="status-pill">
            <span className="status-dot" />
            {stats.engine}
          </span>
        </div>
      </ScrollAwareHeader>

      <main className="container">
        <ScrollLiftCard className="hero-card" travel={20}>
          <div className="hero-eyebrow">Reverse Recruitment Engine</div>
          <h2 className="hero-title">
            Discover Pre-Screened, Anonymized B.Tech Talent by Engineering Depth
          </h2>
          <div className="prompt-row">
            <textarea
              className="jd-textarea"
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              placeholder="Describe the engineering role, stack, or domain..."
            />
            <button className="btn-primary" onClick={runSearch} disabled={loading}>
              {loading ? "Matching..." : "Run Podex"}
            </button>
          </div>
          <div className="preset-row">
            <span className="preset-label">Quick Presets:</span>
            {Object.entries(PRESETS).map(([key, p]) => (
              <button
                key={key}
                type="button"
                className={`preset-chip ${activePreset === key ? "active" : ""}`}
                onClick={() => applyPreset(key)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </ScrollLiftCard>

        <div className="funnel-strip">
          {[
            { num: stats.total, label: "Pod Batch Profiles" },
            { num: stats.unplaced, label: "Unplaced Eligible Pool" },
            { num: stats.qualified, label: "Filter Qualified" },
            { num: stats.engine, label: "Ranking Engine" },
          ].map((item) => (
            <ScrollLiftCard key={item.label} className="funnel-box" travel={18}>
              <div className="funnel-num">{item.num}</div>
              <div className="funnel-label">{item.label}</div>
            </ScrollLiftCard>
          ))}
        </div>

        <div className="candidates-list">
          {candidates.map((c, idx) => (
            <ScrollLiftCard
              key={c.student_id || idx}
              className={`candidate-card ${idx < 5 ? "top-rank" : ""}`}
              travel={26}
            >
              <div className="candidate-top">
                <div>
                  <div className="candidate-id-row">
                    <span className={`rank-pill ${idx < 5 ? "top" : ""}`}>#{idx + 1}</span>
                    <span className="pod-id mono">{c.student_id}</span>
                    <span className="branch-tag">{String(c.branch || "").replace("B.Tech - ", "")}</span>
                  </div>
                  <div className="metrics-row">
                    <span className="metric-chip">CGPA: <strong>{Number(c.cgpa || 0).toFixed(2)}</strong></span>
                    <span className="metric-chip">Live BL: <strong>{c.live_backlogs ?? 0}</strong></span>
                  </div>
                </div>
                <div className="score-circle" style={{ "--pct": Math.round(c.match_score ?? 0) }}>
                  <div className="score-circle-inner">{Math.round(c.match_score ?? 0)}%</div>
                </div>
              </div>
              <div className="skills-row">
                {(c.skills || []).map((s) => (
                  <span key={s} className="skill-pill">{s}</span>
                ))}
              </div>
            </ScrollLiftCard>
          ))}
        </div>
      </main>
    </SmoothScrollProvider>
  );
}
