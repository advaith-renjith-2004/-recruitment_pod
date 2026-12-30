import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { LoginModal } from "./components/LoginModal";
import { LoginScreen } from "./components/LoginScreen";
import { LandingPage } from "./components/LandingPage";
import { AIChatDrawer } from "./components/AIChatDrawer";
import { HrTaskPanel } from "./components/HrTaskPanel";
import { HrCgpuChat } from "./components/HrCgpuChat";
import { RecruiterView, PRESETS } from "./components/RecruiterView";
import { AdminView } from "./components/AdminView";
import { getSubmittedCountsByTask, isTaskCompleted } from "./utils/hrTasks";
import { apiFetch, clearAuthToken } from "./utils/api";

const INITIAL_HR_CHAT = [
  {
    id: "MSG-1",
    senderRole: "cgpu",
    senderName: "Prof. Placement Coordinator",
    senderEmail: "cgpu.coord@college.edu",
    text: "Welcome to the College CGPU coordination channel. Feel free to reach out for interview slot scheduling or student verification.",
    timestamp: "09:30 AM",
  },
  {
    id: "MSG-2",
    senderRole: "hr",
    senderName: "Company HR Lead",
    senderEmail: "hr.lead@company.com",
    text: "Thanks! We have assigned our recruiter to shortlist 5 Full-Stack candidates and will share the approved list shortly.",
    timestamp: "09:42 AM",
  },
];

export default function App() {
  const [session, setSession] = useState(() => {
    try {
      const saved = localStorage.getItem("podex_session");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [activeView, setActiveView] = useState(() => {
    if (session?.role === "cgpu" || session?.role === "admin") return "admin";
    if (session?.role === "hr") return "hr-tasks";
    return "recruiter";
  });
  const [showLanding, setShowLanding] = useState(() => !session);
  const [loginScreenInit, setLoginScreenInit] = useState({ role: "hr", mode: "signin" });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [isHrChatOpen, setIsHrChatOpen] = useState(false);
  const [prefilledStudent, setPrefilledStudent] = useState(null);

  // HR Tasks, Recruiter Submissions, & HR-CGPU Chat State (tenant-scoped)
  const [hrTasks, setHrTasks] = useState([]);
  const [recruiterSubmissions, setRecruiterSubmissions] = useState([]);
  const [completedTaskIds, setCompletedTaskIds] = useState([]);

  const [hrChatMessages, setHrChatMessages] = useState(() => {
    try {
      const saved = localStorage.getItem("podex_hr_chat");
      return saved ? JSON.parse(saved) : INITIAL_HR_CHAT;
    } catch {
      return INITIAL_HR_CHAT;
    }
  });

  useEffect(() => {
    if (!session?.companyId) return;
    try {
      localStorage.setItem(
        `podex_completed_hr_tasks_${session.companyId}`,
        JSON.stringify(completedTaskIds)
      );
    } catch {}
  }, [completedTaskIds, session?.companyId]);

  const completedTaskIdSet = useMemo(() => new Set(completedTaskIds), [completedTaskIds]);

  const submittedCountsByTask = useMemo(
    () => getSubmittedCountsByTask(hrTasks, recruiterSubmissions),
    [hrTasks, recruiterSubmissions]
  );

  const activeHrTasks = useMemo(
    () => hrTasks.filter((t) => !isTaskCompleted(t, completedTaskIdSet, submittedCountsByTask)),
    [hrTasks, completedTaskIdSet, submittedCountsByTask]
  );

  useEffect(() => {
    try {
      localStorage.setItem("podex_hr_chat", JSON.stringify(hrChatMessages));
    } catch {}
  }, [hrChatMessages]);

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
  const matchAbortRef = useRef(null);
  const matchSeqRef = useRef(0);

  const normalizeCgpaValue = useCallback((val) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return 0.0;
    return Math.max(0.0, Math.min(10.0, num));
  }, []);

  const normalizeBacklogsValue = useCallback((val) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return 10;
    return Math.max(0, Math.min(30, Math.trunc(num)));
  }, []);

  const normalizeBranchList = useCallback(
    (inputBranches, availableBranches) => {
      const canonicalList = Array.isArray(availableBranches) ? availableBranches : [];
      if (!Array.isArray(inputBranches)) return [...canonicalList];
      const seen = new Set();
      const normalized = [];
      for (const raw of inputBranches) {
        const cleaned = String(raw || "").trim();
        if (!cleaned) continue;
        const match =
          canonicalList.find((b) => b === cleaned) ||
          canonicalList.find(
            (b) =>
              b.toLowerCase() === cleaned.toLowerCase() ||
              b.replace("B.Tech - ", "").toLowerCase() === cleaned.replace("B.Tech - ", "").toLowerCase()
          );
        const key = match || cleaned;
        if (!seen.has(key)) {
          seen.add(key);
          normalized.push(key);
        }
      }
      return normalized;
    },
    []
  );

  // Data & loading state
  const [stats, setStats] = useState({ total: 0, unplaced: 0, qualified: 0, engine: "Domain + Merit Engine" });
  const [healthStatus, setHealthStatus] = useState({ ok: true, label: "Checking AI Engine..." });
  const [shortlist, setShortlist] = useState({});
  const [submittedCandidateIds, setSubmittedCandidateIds] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showPwaGuide, setShowPwaGuide] = useState(false);
  const [isPwaInstalled, setIsPwaInstalled] = useState(() => {
    try {
      return (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true
      );
    } catch {
      return false;
    }
  });

  const resetWorkspaceState = () => {
    setShortlist({});
    setSubmittedCandidateIds([]);
    setCandidates([]);
    setHrTasks([]);
    setRecruiterSubmissions([]);
    setCompletedTaskIds([]);
    setActivePreset("all");
    setJd("");
    setMinCgpa(0.0);
    setMaxBacklogs(10);
    setTopK(0);
    setPrefilledStudent(null);
    setIsAIChatOpen(false);
    setIsHrChatOpen(false);
  };

  // Verify existing session on startup against server cookie/token
  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) throw new Error("unauthenticated");
        return res.json();
      })
      .then((data) => {
        if (cancelled || !data?.user) return;
        setSession((prev) => {
          const merged = {
            ...data.user,
            loginTime: prev?.loginTime || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          };
          try {
            localStorage.setItem("podex_session", JSON.stringify(merged));
          } catch {}
          return merged;
        });
      })
      .catch(() => {
        if (cancelled) return;
        clearAuthToken();
        setSession(null);
        try {
          localStorage.removeItem("podex_session");
        } catch {}
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load tenant-scoped tasks, submissions, and completed task IDs whenever company/user changes
  useEffect(() => {
    if (!session?.userId) return;
    let cancelled = false;

    let localSubmittedIds = [];
    try {
      const savedCompleted = localStorage.getItem(`podex_completed_hr_tasks_${session.companyId}`);
      setCompletedTaskIds(savedCompleted ? JSON.parse(savedCompleted) : []);
    } catch {
      setCompletedTaskIds([]);
    }
    try {
      const savedSubmitted = localStorage.getItem(`podex_submitted_candidate_ids_${session.companyId}`);
      const parsed = savedSubmitted ? JSON.parse(savedSubmitted) : [];
      localSubmittedIds = Array.isArray(parsed) ? parsed.map((id) => String(id).trim()).filter(Boolean) : [];
    } catch {
      localSubmittedIds = [];
    }
    setSubmittedCandidateIds(localSubmittedIds);

    Promise.all([apiFetch("/api/tasks"), apiFetch("/api/submissions")])
      .then(async ([tasksRes, subsRes]) => {
        if (cancelled) return;
        if (tasksRes.ok) {
          const tData = await tasksRes.json();
          setHrTasks(Array.isArray(tData.tasks) ? tData.tasks : []);
        } else {
          setHrTasks([]);
        }
        if (subsRes.ok) {
          const sData = await subsRes.json();
          const subsList = Array.isArray(sData.submissions) ? sData.submissions : [];
          setRecruiterSubmissions(subsList);
          const serverIds = [];
          for (const sub of subsList) {
            for (const cand of Array.isArray(sub?.candidates) ? sub.candidates : []) {
              const pid = String(cand?.student_id || cand?.pod_id || "").trim();
              if (pid) serverIds.push(pid);
            }
          }
          const mergedIds = Array.from(new Set([...localSubmittedIds, ...serverIds]));
          setSubmittedCandidateIds(mergedIds);
          try {
            localStorage.setItem(
              `podex_submitted_candidate_ids_${session.companyId}`,
              JSON.stringify(mergedIds)
            );
          } catch {}
        } else {
          setRecruiterSubmissions([]);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHrTasks([]);
          setRecruiterSubmissions([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session?.userId, session?.companyId]);

  // Persist session changes & clear previous role/shortlist state on account switch
  const handleLoginSuccess = (newSession) => {
    resetWorkspaceState();
    setSession(newSession);
    setShowLanding(false);
    try {
      localStorage.setItem("podex_session", JSON.stringify(newSession));
    } catch {}

    if (newSession.role === "cgpu" || newSession.role === "admin") {
      setActiveView("admin");
    } else if (newSession.role === "hr") {
      setActiveView("hr-tasks");
    } else {
      setActiveView("recruiter");
    }
  };

  const handleOpenLoginFromLanding = (role = "hr", mode = "signin") => {
    setLoginScreenInit({ role: role || "hr", mode: mode || "signin" });
    setShowLanding(false);
  };

  const handleSignOut = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {}
    clearAuthToken();
    resetWorkspaceState();
    setSession(null);
    setShowLanding(true);
    try {
      localStorage.removeItem("podex_session");
    } catch {}
  };

  // HR Task & Submission Handlers (server-persisted & tenant-scoped)
  const handleCreateHrTask = async (newTask) => {
    try {
      const res = await apiFetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newTask),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.task) {
          setHrTasks((prev) => [data.task, ...prev]);
          return;
        }
      }
    } catch {}
    setHrTasks((prev) => [newTask, ...prev]);
  };

  const handleSubmitShortlistToHr = async (submissionData) => {
    const submittedList = Array.isArray(submissionData.candidates)
      ? submissionData.candidates
      : [];
    const submittedCount = submittedList.length;
    const taskId = submissionData.taskId || null;

    try {
      const res = await apiFetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId,
          taskTitle: submissionData.taskTitle,
          candidates: submittedList,
          note: submissionData.note,
        }),
      });
      if (!res.ok) {
        let detail = `Submission failed (HTTP ${res.status}).`;
        try {
          const errData = await res.json();
          if (errData?.detail) detail = errData.detail;
        } catch {}
        return { ok: false, error: detail };
      }

      const data = await res.json();
      if (data.submission) {
        setRecruiterSubmissions((prev) => [data.submission, ...prev]);
      }

      const newlySubmittedIds = submittedList
        .map((c) => String(c?.student_id || c?.pod_id || "").trim())
        .filter(Boolean);

      if (newlySubmittedIds.length > 0) {
        setSubmittedCandidateIds((prev) => {
          const merged = Array.from(new Set([...prev, ...newlySubmittedIds]));
          if (session?.companyId) {
            try {
              localStorage.setItem(
                `podex_submitted_candidate_ids_${session.companyId}`,
                JSON.stringify(merged)
              );
            } catch {}
          }
          return merged;
        });
      }

      // Immediately clear active shortlist selection so the shortlist bar resets to 0
      setShortlist({});

      if (taskId) {
        setCompletedTaskIds((prev) => (prev.includes(taskId) ? prev : [...prev, taskId]));
        setHrTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: "Completed",
                  completed: true,
                  submittedCount: (Number(t.submittedCount) || 0) + submittedCount,
                }
              : t
          )
        );
      }

      return { ok: true, submission: data.submission };
    } catch {
      return { ok: false, error: "Unable to reach server to submit shortlist. Please try again." };
    }
  };

  const handleApproveSubmission = async (subId) => {
    const targetSub = recruiterSubmissions.find((s) => s.id === subId);
    try {
      await apiFetch(`/api/submissions/${encodeURIComponent(subId)}/approve`, {
        method: "POST",
      });
    } catch {}

    setRecruiterSubmissions((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, status: "Approved by HR" } : s))
    );
    const matchedTask = targetSub?.taskId
      ? hrTasks.find((t) => t.id === targetSub.taskId)
      : hrTasks.find((t) => t.title === targetSub?.taskTitle);
    if (matchedTask) {
      setCompletedTaskIds((prev) =>
        prev.includes(matchedTask.id) ? prev : [...prev, matchedTask.id]
      );
      setHrTasks((prev) =>
        prev.map((t) =>
          t.id === matchedTask.id ? { ...t, status: "Completed", completed: true } : t
        )
      );
    }
  };

  const handleSendHrChatMessage = (msg) => {
    setHrChatMessages((prev) => [...prev, msg]);
  };

  const handleApplyTaskToSearch = useCallback(
    (task) => {
      if (!task) return;
      setActivePreset("custom");
      setJd(String(task.jd || "").trim());
      const nextCgpa = normalizeCgpaValue(task.minCgpa ?? 0);
      const nextBacklogs = normalizeBacklogsValue(task.maxBacklogs ?? 10);
      setMinCgpa(nextCgpa);
      setMaxBacklogs(nextBacklogs);
      setTopK(0);
      const taskBranches = task.allowedBranches ?? task.branches ?? null;
      if (Array.isArray(taskBranches) && taskBranches.length > 0) {
        setSelectedBranches(normalizeBranchList(taskBranches, branches));
      } else {
        setSelectedBranches([...branches]);
      }
      setActiveView("recruiter");
    },
    [branches, normalizeBacklogsValue, normalizeBranchList, normalizeCgpaValue]
  );

  // Listen for PWA install prompt & installed event
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const installedHandler = () => {
      setInstallPrompt(null);
      setIsPwaInstalled(true);
      setShowPwaGuide(false);
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installedHandler);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);

  const handleInstallClick = () => {
    if (installPrompt) {
      installPrompt.prompt();
      installPrompt.userChoice.then((choice) => {
        if (choice.outcome === "accepted") {
          setInstallPrompt(null);
          setIsPwaInstalled(true);
        }
      });
      return;
    }
    setShowPwaGuide(true);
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

  const runSearch = useCallback(async () => {
    if (!session?.userId) return;

    if (matchAbortRef.current) {
      matchAbortRef.current.abort();
    }
    const controller = new AbortController();
    matchAbortRef.current = controller;
    const reqSeq = ++matchSeqRef.current;

    const cleanQuery = String(jd || "").trim();
    const safeMinCgpa = normalizeCgpaValue(minCgpa);
    const safeMaxBacklogs = normalizeBacklogsValue(maxBacklogs);
    const safeBranches = normalizeBranchList(selectedBranches, branches);
    const safeTopK = Number.isFinite(Number(topK)) ? Math.max(0, Math.trunc(Number(topK))) : 0;

    setLoading(true);
    try {
      const res = await apiFetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          job_description: cleanQuery,
          min_cgpa: safeMinCgpa,
          max_live_backlogs: safeMaxBacklogs,
          allowed_branches: safeBranches,
          top_k: safeTopK,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (reqSeq !== matchSeqRef.current) return;

      setStats({
        total: data.total_students ?? 0,
        unplaced: data.unplaced_students ?? 0,
        qualified: data.eligible_students ?? 0,
        engine: data.cloud_llm_configured ? "Cloud AI: llama-3.3-70b" : "Domain + Merit Engine",
      });
      setCandidates(Array.isArray(data.candidates) ? data.candidates : []);
    } catch (err) {
      if (err?.name === "AbortError") return;
      console.error("Match API error", err);
    } finally {
      if (reqSeq === matchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    branches,
    jd,
    maxBacklogs,
    minCgpa,
    normalizeBacklogsValue,
    normalizeBranchList,
    normalizeCgpaValue,
    selectedBranches,
    session?.userId,
    topK,
  ]);

  // Auto run search when filters change (only when authenticated)
  useEffect(() => {
    if (!branches.length || !session?.userId) return;
    const timer = setTimeout(() => {
      runSearch();
    }, 180);
    return () => clearTimeout(timer);
  }, [runSearch, branches.length, session?.userId]);

  const applyPreset = (key) => {
    const p = PRESETS[key];
    if (!p) return;
    setActivePreset(key);
    setJd(String(p.jd || "").trim());
    setMinCgpa(normalizeCgpaValue(p.cgpa));
    setMaxBacklogs(normalizeBacklogsValue(p.backlogs));
    if (Array.isArray(p.branches) && p.branches.length > 0) {
      const matched = normalizeBranchList(p.branches, branches);
      setSelectedBranches(matched.length > 0 ? matched : [...branches]);
    } else {
      setSelectedBranches([...branches]);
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

  const submittedCandidateIdSet = useMemo(
    () => new Set(submittedCandidateIds),
    [submittedCandidateIds]
  );

  const shortlistCount = Object.entries(shortlist).filter(
    ([id, selected]) => Boolean(selected) && !submittedCandidateIdSet.has(id)
  ).length;

  const pwaGuideModal = showPwaGuide ? (
    <div className="modal-backdrop" onClick={() => setShowPwaGuide(false)}>
      <div className="modal-card" style={{ maxWidth: "460px" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Install Podex App (PWA)</h3>
            <p className="modal-sub">Run Podex as a standalone desktop or mobile app with offline shell support</p>
          </div>
          <button type="button" className="btn-close" onClick={() => setShowPwaGuide(false)}>
            &times;
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: "0.86rem", color: "var(--ink-secondary)" }}>
          <p style={{ margin: 0 }}>
            <strong>Chrome / Edge (Desktop):</strong> Click the <strong>Install Podex</strong> icon in the right side of the address bar, or open <strong>Menu (&vellip;) &rarr; Cast, save, and share &rarr; Install page as app</strong>.
          </p>
          <p style={{ margin: 0 }}>
            <strong>Android (Chrome):</strong> Tap <strong>Menu (&vellip;) &rarr; Add to Home screen / Install app</strong>.
          </p>
          <p style={{ margin: 0 }}>
            <strong>iOS / macOS (Safari):</strong> Tap <strong>Share</strong> and choose <strong>Add to Home Screen / Add to Dock</strong>.
          </p>
        </div>
        <div className="modal-footer" style={{ paddingTop: "1rem", marginTop: "1rem" }}>
          <div />
          <button type="button" className="btn-primary" onClick={() => setShowPwaGuide(false)}>
            Got it
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (showLanding) {
    return (
      <>
        <LandingPage
          onOpenLogin={handleOpenLoginFromLanding}
          isPwaInstalled={isPwaInstalled}
          onInstallClick={handleInstallClick}
        />
        {pwaGuideModal}
      </>
    );
  }

  if (!session) {
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
        initialRole={loginScreenInit.role}
        initialMode={loginScreenInit.mode}
      />
    );
  }

  return (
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
          isPwaInstalled={isPwaInstalled}
          onInstallClick={handleInstallClick}
          onOpenLogin={() => setIsLoginModalOpen(true)}
          onSignOut={handleSignOut}
          theme={theme}
          onToggleTheme={toggleTheme}
          onNavigateHome={() => setShowLanding(true)}
          onOpenChat={() => setIsHrChatOpen(true)}
          activeTaskCount={activeHrTasks.length}
        />

        <main className="main-panel">
          {activeView === "hr-tasks" ? (
            <HrTaskPanel
              session={session}
              tasks={hrTasks}
              completedTaskIds={completedTaskIdSet}
              submittedCountsByTask={submittedCountsByTask}
              onCreateTask={handleCreateHrTask}
              submissions={recruiterSubmissions}
              onApproveSubmission={handleApproveSubmission}
              onOpenChat={() => setIsHrChatOpen(true)}
              onApplyTaskToSearch={handleApplyTaskToSearch}
            />
          ) : activeView === "recruiter" ? (
            <RecruiterView
              jd={jd}
              setJd={setJd}
              minCgpa={minCgpa}
              maxBacklogs={maxBacklogs}
              selectedBranches={selectedBranches}
              activePreset={activePreset}
              applyPreset={applyPreset}
              shortlist={shortlist}
              setShortlist={setShortlist}
              submittedCandidateIds={submittedCandidateIdSet}
              stats={stats}
              candidates={candidates}
              loading={loading}
              runSearch={runSearch}
              resetFilters={resetFilters}
              onOpenAIChat={() => setIsAIChatOpen(true)}
              userRole={session.role}
              activeTasks={hrTasks}
              completedTaskIds={completedTaskIdSet}
              submittedCountsByTask={submittedCountsByTask}
              onSubmitShortlistToHr={handleSubmitShortlistToHr}
              onApplyTask={handleApplyTaskToSearch}
              onEditStudent={(student) => {
                setPrefilledStudent(student);
                setActiveView("admin");
              }}
            />
          ) : (
            <AdminView
              key={`${session.userId}-${session.role}`}
              userRole={session.role}
              branches={branches}
              onRecordUpdated={runSearch}
              prefilledStudent={prefilledStudent}
              onClearPrefilled={() => setPrefilledStudent(null)}
              onAuthExpired={handleSignOut}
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
            setActiveView("recruiter");
          }}
        />

        <HrCgpuChat
          isOpen={isHrChatOpen}
          onClose={() => setIsHrChatOpen(false)}
          session={session}
          messages={hrChatMessages}
          onSendMessage={handleSendHrChatMessage}
        />

        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          activeRole={session.role}
          onAuthenticated={handleLoginSuccess}
        />
        {pwaGuideModal}
      </div>
  );
}
