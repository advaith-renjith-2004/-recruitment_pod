import { useEffect, useState } from "react";
import { SmoothScrollProvider } from "./components/SmoothScrollProvider";
import { Sidebar } from "./components/Sidebar";
import { LoginModal } from "./components/LoginModal";
import { LoginScreen } from "./components/LoginScreen";
import { AIChatDrawer } from "./components/AIChatDrawer";
import { RecruiterView, PRESETS } from "./components/RecruiterView";
import { AdminView } from "./components/AdminView";
import "./styles.css";

export default function App() {
  const [session, setSession] = useState(() => {
    try {
      const saved = localStorage.getItem("podex_session");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [activeView, setActiveView] = useState("recruiter"); // recruiter, admin
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [prefilledStudent, setPrefilledStudent] = useState(null);

  // Theme State (light | dark)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("podex_theme") || "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("podex_theme", theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  // Filter state
  const [activePreset, setActivePreset] = useState("all");
  const [jd, setJd] = useState("");
  const [minCgpa, setMinCgpa] = useState(0.0);
  const [maxBacklogs, setMaxBacklogs] = useState(10);
  const [topK, setTopK] = useState(0);
  const [branches, setBranches] = useState([]);
  const [selectedBranches, setSelectedBranches] = useState([]);

  // Data & loading state
  const [stats, setStats] = useState({ total: 0, unplaced: 0, qualified: 0, engine: "Domain + Merit Engine" });
  const [healthStatus, setHealthStatus] = useState({ ok: true, label: "Checking AI Engine..." });
  const [shortlist, setShortlist] = useState({});
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  // Persist session changes
  const handleLoginSuccess = (newSession) => {
    setSession(newSession);
    try {
      localStorage.setItem("podex_session", JSON.stringify(newSession));
    } catch {}

    if (newSession.role === "cgpu" || newSession.role === "admin") {
      setActiveView("admin");
    } else {
      setActiveView("recruiter");
    }
  };

  const handleSignOut = () => {
    setSession(null);
    try {
      localStorage.removeItem("podex_session");
    } catch {}
  };

  // Listen for PWA install prompt
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallClick = () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.then((choice) => {
      if (choice.outcome === "accepted") {
        setInstallPrompt(null);
      }
    });
  };

  // Fetch branch metadata & health status
  useEffect(() => {
    fetch("/api/metadata")
      .then((r) => r.json())
      .then((data) => {
        const list = data.branches || [];
        setBranches(list);
        setSelectedBranches(list);
      })
      .catch((err) => console.error("Failed to load metadata", err));

    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        const hasCloud = Boolean(data.cloud_llm_configured);
        const hasOllama = Boolean(data.ollama_available);
        const label = hasCloud
          ? `Cloud AI: ${data.cloud_model || "llama-3.3-70b"}`
          : hasOllama
          ? `Local AI: ${data.ollama_model || "Ollama"}`
          : "Domain + Merit Engine";
        setHealthStatus({ ok: true, label });
      })
      .catch(() => {
        setHealthStatus({ ok: false, label: "Engine Offline" });
      });
  }, []);

  // Auto run search when filters change
  useEffect(() => {
    if (!branches.length) return;
    const timer = setTimeout(() => {
      runSearch();
    }, 180);
    return () => clearTimeout(timer);
  }, [jd, minCgpa, maxBacklogs, topK, selectedBranches, branches.length]);

  const runSearch = async () => {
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
          top_k: Number(topK),
        }),
      });
      const data = await res.json();
      setStats({
        total: data.total_students ?? 0,
        unplaced: data.unplaced_students ?? 0,
        qualified: data.eligible_students ?? 0,
        engine: data.cloud_llm_configured ? "Cloud AI: llama-3.3-70b" : "Domain + Merit Engine",
      });
      setCandidates(data.candidates || []);
    } catch (err) {
      console.error("Match API error", err);
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (key) => {
    const p = PRESETS[key];
    if (!p) return;
    setActivePreset(key);
    setJd(p.jd);
    setMinCgpa(p.cgpa);
    setMaxBacklogs(p.backlogs);
    if (p.branches) {
      const matched = branches.filter((b) =>
        p.branches.some((name) => b.includes(name) || b.replace("B.Tech - ", "").includes(name))
      );
      setSelectedBranches(matched.length > 0 ? matched : branches);
    } else {
      setSelectedBranches(branches);
    }
  };

  const resetFilters = () => {
    setActivePreset("all");
    setJd("");
    setMinCgpa(0.0);
    setMaxBacklogs(10);
    setTopK(0);
    setSelectedBranches([...branches]);
  };

  const handleNavigateShortlist = () => {
    setActiveView("recruiter");
    setTimeout(() => {
      document.getElementById("shortlistBar")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const handleNavigateAdminSection = (section) => {
    setActiveView("admin");
    const targetId =
      section === "manage"
        ? "adminManageSection"
        : section === "roster"
        ? "adminRosterSection"
        : "adminOverviewSection";
    setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  const shortlistCount = Object.values(shortlist).filter(Boolean).length;

  if (!session) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <SmoothScrollProvider>
      <div className="portal-layout">
        <Sidebar
          session={session}
          activeView={activeView}
          onSelectView={setActiveView}
          onNavigateShortlist={handleNavigateShortlist}
          onNavigateAdminSection={handleNavigateAdminSection}
          shortlistCount={shortlistCount}
          activePreset={activePreset}
          applyPreset={applyPreset}
          minCgpa={minCgpa}
          setMinCgpa={setMinCgpa}
          maxBacklogs={maxBacklogs}
          setMaxBacklogs={setMaxBacklogs}
          topK={topK}
          setTopK={setTopK}
          branches={branches}
          selectedBranches={selectedBranches}
          setSelectedBranches={setSelectedBranches}
          resetFilters={resetFilters}
          healthStatus={healthStatus}
          installPrompt={installPrompt}
          onInstallClick={handleInstallClick}
          onOpenLogin={() => setIsLoginModalOpen(true)}
          onSignOut={handleSignOut}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main className="main-panel">
          {activeView === "recruiter" ? (
            <RecruiterView
              jd={jd}
              setJd={setJd}
              activePreset={activePreset}
              applyPreset={applyPreset}
              shortlist={shortlist}
              setShortlist={setShortlist}
              stats={stats}
              candidates={candidates}
              loading={loading}
              runSearch={runSearch}
              resetFilters={resetFilters}
              onOpenAIChat={() => setIsAIChatOpen(true)}
              userRole={session.role}
              onEditStudent={(student) => {
                setPrefilledStudent(student);
                setActiveView("admin");
              }}
            />
          ) : (
            <AdminView
              branches={branches}
              onRecordUpdated={runSearch}
              prefilledStudent={prefilledStudent}
              onClearPrefilled={() => setPrefilledStudent(null)}
            />
          )}
        </main>

        <AIChatDrawer
          isOpen={isAIChatOpen}
          onClose={() => setIsAIChatOpen(false)}
          minCgpa={minCgpa}
          maxBacklogs={maxBacklogs}
          onApplyFilter={(queryText) => {
            setJd(queryText);
          }}
        />

        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          activeRole={session.role}
          onSelectRole={(role) => {
            handleLoginSuccess({
              ...session,
              role: role,
            });
          }}
        />
      </div>
    </SmoothScrollProvider>
  );
}
