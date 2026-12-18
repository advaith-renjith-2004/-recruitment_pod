const PRESETS = {
  all: {
    jd: "",
    cgpa: 0.0,
    backlogs: 10,
    branches: null,
  },
  structural: {
    jd: "Seeking a Smart Infrastructure & Structural BIM Engineer proficient in ETABS, STAAD.Pro, Autodesk Revit 4D BIM, QGIS flood modeling, and sustainable concrete materials.",
    cgpa: 0.0,
    backlogs: 0,
    branches: ["Civil Engineering"],
  },
  embedded: {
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
    jd: "Seeking an Applied AI / ML Engineer with hands-on PyTorch, Hugging Face Transformers, RAG pipelines, ONNX/TensorRT optimization, and evaluation harnesses for NLP or computer vision.",
    cgpa: 5.5,
    backlogs: 0,
    branches: [
      "Computer Science and Engineering (Artificial Intelligence)",
      "Computer Science and Engineering",
    ],
  },
  ev: {
    jd: "Looking for an EV Powertrain & Battery Management Systems engineer skilled in MATLAB/Simulink, FOC BLDC motor drives, CAN bus, STM32, Power Electronics, and ETAP/PSCAD.",
    cgpa: 5.0,
    backlogs: 0,
    branches: [
      "Electrical and Electronics Engineering",
      "Electrical and Computer Engineering",
      "Electronics and Communication Engineering",
    ],
  },
  mech: {
    jd: "Hiring a Robotics & Thermal Simulation Engineer with SolidWorks, ANSYS Fluent CFD, FEA structural optimization, and ROS2 kinematics experience.",
    cgpa: 5.0,
    backlogs: 0,
    branches: [
      "Mechanical Engineering",
      "Electrical and Computer Engineering",
    ],
  },
  civil: {
    jd: "Seeking a Smart Infrastructure & Structural BIM Engineer proficient in ETABS, STAAD.Pro, Autodesk Revit 4D BIM, QGIS flood modeling, and sustainable concrete materials.",
    cgpa: 0.0,
    backlogs: 0,
    branches: ["Civil Engineering"],
  },
};

const SESSION_STORAGE_KEY = "podex_session_v1";
const DEFAULT_COLLEGE_DOMAIN = "mbcet.ac.in";

const ROLE_CONFIG = {
  recruiter: {
    role: "recruiter",
    roleLabel: "Company Recruiter",
    defaultName: "Arjun Nair",
    defaultOrg: "Infospica Talent & Engineering",
    defaultEmail: "talent@infospica.com",
    scope: "Recruiter Search & Shortlist Export Only",
  },
  placement: {
    role: "placement",
    roleLabel: "College Placement Cell / CGPU",
    defaultName: "Placement Cell Coordinator",
    defaultOrg: "MBCET — Career Guidance & Placement Unit",
    defaultEmail: "cgpu.coord@mbcet.ac.in",
    scope: "Full Portal: Recruiter Search + Placement Cell Audit",
  },
  admin: {
    role: "admin",
    roleLabel: "College Administration",
    defaultName: "Dean / Institutional Oversight",
    defaultOrg: "Mar Baselios College of Engineering and Technology",
    defaultEmail: "dean.placements@mbcet.ac.in",
    scope: "Executive Governance & Institutional Audit",
  },
};

const state = {
  theme: localStorage.getItem("podex_theme") || "light",
  branches: [],
  selectedBranches: new Set(),
  branchPage: 0,
  maxLiveBacklogs: 10,
  shortlisted: new Map(),
  lastCandidates: [],
  auditData: null,
  session: null,
  deferredInstallPrompt: null,
  portalInitialized: false,
  searchDebounceTimer: null,
};

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shortBranch(branch) {
  return String(branch || "").replace("B.Tech - ", "");
}

function deriveCollegeId(student) {
  const explicit = String(student?.college_id || "").trim().toUpperCase();
  if (explicit) return explicit;
  const podId = String(student?.student_id || "POD-2027-0001").trim().toUpperCase();
  const digits = podId.match(/\d+/g);
  const num = digits ? Number(digits[digits.length - 1]) : 1;
  return `B23EE${(2000 + (num % 8000)).toString().padStart(4, "0")}`;
}

function deriveCollegeEmail(student) {
  const explicit = String(student?.email || student?.college_email || "").trim();
  if (explicit && explicit.includes("@")) return explicit;
  const cid = deriveCollegeId(student).toLowerCase().replace(/[^a-z0-9]+/g, ".");
  return `${cid || "student"}@${DEFAULT_COLLEGE_DOMAIN}`;
}

function normalizeBranchForInput(branch) {
  const clean = shortBranch(branch).trim();
  const select = document.getElementById("entryBranch");
  if (!select) return clean;
  const match = [...select.options].find(
    (opt) => opt.value === clean || opt.value === branch
  );
  return match ? match.value : clean;
}

function getInitials(name) {
  const parts = String(name || "PX")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "PX";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatIdentityName(identifier, fallbackName) {
  const clean = String(identifier || "").trim();
  if (!clean) return fallbackName;
  const local = clean.includes("@") ? clean.split("@")[0] : clean;
  const words = local
    .replace(/[._-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return fallbackName;
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !ROLE_CONFIG[parsed.role]) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveSession(role, identifier, isDemo = false) {
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.recruiter;
  const emailOrId = (identifier || cfg.defaultEmail).trim() || cfg.defaultEmail;
  const displayName = isDemo
    ? cfg.defaultName
    : formatIdentityName(emailOrId, cfg.defaultName);

  const sessionObj = {
    role: cfg.role,
    roleLabel: cfg.roleLabel,
    name: displayName,
    org: cfg.defaultOrg,
    email: emailOrId,
    scope: cfg.scope,
    loginTime: new Date().toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }),
  };

  state.session = sessionObj;
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionObj));
  } catch {
    // Ignore storage quota errors
  }
  return sessionObj;
}

function clearSession() {
  state.session = null;
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function setActiveLoginTab(role) {
  document.querySelectorAll(".login-tab").forEach((tab) => {
    const isMatch = tab.dataset.role === role;
    tab.classList.toggle("active", isMatch);
    tab.setAttribute("aria-selected", String(isMatch));
  });
  document.querySelectorAll(".login-form").forEach((form) => {
    const isMatch = form.dataset.rolePanel === role;
    form.classList.toggle("active", isMatch);
    form.classList.toggle("hidden", !isMatch);
  });
}

function closeMobileSidebar() {
  const sidebar = document.getElementById("appSidebar");
  const backdrop = document.getElementById("sidebarBackdrop");
  if (sidebar) sidebar.classList.remove("open");
  if (backdrop) backdrop.classList.add("hidden");
}

function openMobileSidebar() {
  const sidebar = document.getElementById("appSidebar");
  const backdrop = document.getElementById("sidebarBackdrop");
  if (sidebar) sidebar.classList.add("open");
  if (backdrop) backdrop.classList.remove("hidden");
}

function switchPortalView(viewId, adminSectionId = null) {
  const isRecruiter = state.session?.role === "recruiter";
  const targetView = isRecruiter ? "recruiter-view" : viewId;

  document.querySelectorAll(".nav-tab").forEach((b) => {
    if (targetView === "recruiter-view") {
      b.classList.toggle("active", b.dataset.view === "recruiter-view");
    } else if (adminSectionId) {
      b.classList.toggle("active", b.dataset.view === "admin-view" && b.dataset.adminSection === adminSectionId);
    } else {
      b.classList.toggle("active", b.dataset.view === targetView && (!b.dataset.adminSection || b.dataset.adminSection === "cohortKpiGrid"));
    }
  });

  document.querySelectorAll(".view-panel").forEach((p) => {
    p.classList.toggle("active", p.id === targetView);
  });

  const quickFilters = document.getElementById("sidebarQuickFilters");
  if (quickFilters) {
    quickFilters.classList.toggle("hidden", targetView !== "recruiter-view");
  }

  closeMobileSidebar();

  if (targetView === "recruiter-view") {
    runSearch();
  } else if (targetView === "admin-view") {
    if (!state.auditData) {
      loadAdminAudit().then(() => {
        if (adminSectionId) {
          document.getElementById(adminSectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    } else if (adminSectionId) {
      document.getElementById(adminSectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

function applyRoleAccessAndProfile(session) {
  const initials = getInitials(session.name);
  const avatarEl = document.getElementById("profileAvatar");
  const nameEl = document.getElementById("profileBtnName");
  const roleEl = document.getElementById("profileBtnRole");

  if (avatarEl) avatarEl.textContent = initials;
  if (nameEl) nameEl.textContent = session.name;
  if (roleEl) roleEl.textContent = session.roleLabel;

  const shortRoleLabel =
    session.role === "recruiter" ? "Recruiter" : session.role === "placement" ? "CGPU" : "Admin";
  const sidebarRoleBadge = document.getElementById("sidebarRoleBadge");
  const mobileRoleBadge = document.getElementById("mobileRoleBadge");
  if (sidebarRoleBadge) sidebarRoleBadge.textContent = shortRoleLabel;
  if (mobileRoleBadge) mobileRoleBadge.textContent = shortRoleLabel;

  const popAvatar = document.getElementById("popoverAvatar");
  const popName = document.getElementById("popoverName");
  const popRole = document.getElementById("popoverRole");
  const popScope = document.getElementById("popoverScope");
  const popOrg = document.getElementById("popoverOrg");
  const popEmail = document.getElementById("popoverEmail");
  const popTime = document.getElementById("popoverLoginTime");

  if (popAvatar) popAvatar.textContent = initials;
  if (popName) popName.textContent = session.name;
  if (popRole) popRole.textContent = session.roleLabel;
  if (popScope) popScope.textContent = session.scope;
  if (popOrg) popOrg.textContent = session.org;
  if (popEmail) popEmail.textContent = session.email;
  if (popTime) popTime.textContent = session.loginTime || "--";

  const adminNavGroup = document.getElementById("placementAdminNavGroup");
  const adminTab = document.getElementById("navAdminTab");
  if (session.role === "recruiter") {
    if (adminNavGroup) adminNavGroup.classList.add("hidden");
    if (adminTab) adminTab.classList.add("hidden");
    switchPortalView("recruiter-view");
  } else {
    if (adminNavGroup) adminNavGroup.classList.remove("hidden");
    if (adminTab) adminTab.classList.remove("hidden");
    switchPortalView("admin-view", "cohortKpiGrid");
  }
}

function closeProfilePopover() {
  const popover = document.getElementById("profile-popover");
  const btn = document.getElementById("profile-btn");
  if (popover) popover.classList.add("hidden");
  if (btn) btn.setAttribute("aria-expanded", "false");
}

async function enterPortal(session) {
  const gate = document.getElementById("login-gate");
  const shell = document.getElementById("portal-shell");
  if (gate) gate.classList.add("hidden");
  if (shell) shell.classList.remove("hidden");
  closeProfilePopover();

  applyRoleAccessAndProfile(session);

  if (!state.portalInitialized) {
    state.portalInitialized = true;
    bindPortalControls();
    await Promise.all([loadHealth(), loadMetadata()]);
    await runSearch();
  }
}

function showLoginGate(preferredRole) {
  closeProfilePopover();
  const gate = document.getElementById("login-gate");
  const shell = document.getElementById("portal-shell");
  if (shell) shell.classList.add("hidden");
  if (gate) gate.classList.remove("hidden");
  if (preferredRole && ROLE_CONFIG[preferredRole]) {
    setActiveLoginTab(preferredRole);
  }
}

function bindLoginAndProfileShell() {
  document.querySelectorAll(".login-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      setActiveLoginTab(tab.dataset.role);
    });
  });

  const formMap = {
    recruiter: { formId: "loginFormRecruiter", inputId: "recruiterEmailInput" },
    placement: { formId: "loginFormPlacement", inputId: "placementEmailInput" },
    admin: { formId: "loginFormAdmin", inputId: "adminEmailInput" },
  };

  Object.entries(formMap).forEach(([role, cfg]) => {
    const form = document.getElementById(cfg.formId);
    if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const inputEl = document.getElementById(cfg.inputId);
      const session = saveSession(role, inputEl ? inputEl.value : "", false);
      enterPortal(session);
    });
  });

  document.querySelectorAll("[data-demo-role]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const role = btn.dataset.demoRole;
      const cfg = ROLE_CONFIG[role];
      const session = saveSession(role, cfg ? cfg.defaultEmail : "", true);
      enterPortal(session);
    });
  });

  const profileBtn = document.getElementById("profile-btn");
  const profilePopover = document.getElementById("profile-popover");
  if (profileBtn && profilePopover) {
    profileBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = profilePopover.classList.contains("hidden");
      profilePopover.classList.toggle("hidden", !willOpen);
      profileBtn.setAttribute("aria-expanded", String(willOpen));
    });

    document.addEventListener("click", (e) => {
      if (!profilePopover.classList.contains("hidden")) {
        const wrap = document.querySelector(".profile-menu-wrap");
        if (wrap && !wrap.contains(e.target)) {
          closeProfilePopover();
        }
      }
    });
  }

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      const prevRole = state.session?.role || "recruiter";
      clearSession();
      showLoginGate(prevRole);
    });
  }

  const applyTheme = (theme) => {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("podex_theme", theme);
    } catch {}
    const icon = document.getElementById("themeToggleIcon");
    if (icon) {
      icon.textContent = theme === "dark" ? "☀️" : "🌙";
    }
  };

  applyTheme(state.theme);

  const themeToggleBtn = document.getElementById("themeToggleBtn");
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });
  }
}

function registerPwaSupport() {
  const installBtn = document.getElementById("install-pwa-btn");

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    if (installBtn) {
      installBtn.classList.remove("hidden");
    }
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      const promptEvent = state.deferredInstallPrompt;
      if (!promptEvent) return;
      promptEvent.prompt();
      try {
        await promptEvent.userChoice;
      } finally {
        state.deferredInstallPrompt = null;
        installBtn.classList.add("hidden");
      }
    });
  }

  window.addEventListener("appinstalled", () => {
    state.deferredInstallPrompt = null;
    if (installBtn) {
      installBtn.classList.add("hidden");
    }
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Service worker registration optional in non-secure or dev contexts
      });
    });
  }
}

async function initApp() {
  bindLoginAndProfileShell();
  registerPwaSupport();

  const existing = readStoredSession();
  if (existing) {
    await enterPortal(existing);
  } else {
    showLoginGate("recruiter");
  }
}

function ensureTopKOptions() {
  const select = document.getElementById("topKSelect");
  if (!select) return;
  const hasAll = [...select.options].some((o) => o.value === "0");
  if (!hasAll) {
    const opt = document.createElement("option");
    opt.value = "0";
    opt.textContent = "All Eligible (Up to 1,000)";
    select.appendChild(opt);
  }
}

function scheduleSearch(delayMs = 200) {
  if (state.searchDebounceTimer) {
    clearTimeout(state.searchDebounceTimer);
  }
  state.searchDebounceTimer = setTimeout(() => {
    runSearch();
  }, delayMs);
}

function bindPortalControls() {
  ensureTopKOptions();

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const viewId = btn.dataset.view;
      const adminSection = btn.dataset.adminSection || null;
      if (state.session?.role === "recruiter" && viewId === "admin-view") {
        return;
      }
      switchPortalView(viewId, adminSection);
    });
  });

  document.getElementById("sidebarToggleBtn")?.addEventListener("click", openMobileSidebar);
  document.getElementById("sidebarCloseBtn")?.addEventListener("click", closeMobileSidebar);
  document.getElementById("sidebarBackdrop")?.addEventListener("click", closeMobileSidebar);

  document.getElementById("togglePresetsBtn")?.addEventListener("click", (e) => {
    const btn = e.currentTarget;
    const links = document.getElementById("sidebarPresetLinks");
    if (!links) return;
    const isHidden = links.classList.toggle("hidden");
    btn.setAttribute("aria-expanded", String(!isHidden));
  });

  document.getElementById("toggleFiltersCollapseBtn")?.addEventListener("click", (e) => {
    const btn = e.currentTarget;
    const body = document.getElementById("sidebarFiltersBody");
    if (!body) return;
    const isHidden = body.classList.toggle("hidden");
    btn.setAttribute("aria-expanded", String(!isHidden));
  });

  document.getElementById("navShortlistTab")?.addEventListener("click", () => {
    switchPortalView("recruiter-view");
    const bar = document.getElementById("shortlistBar");
    if (state.shortlisted.size > 0 && bar) {
      bar.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      document.getElementById("resultsContainer")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  const slider = document.getElementById("minCgpaSlider");
  const readout = document.getElementById("cgpaReadout");
  slider?.addEventListener("input", () => {
    if (readout) readout.textContent = Number(slider.value).toFixed(2);
    scheduleSearch(160);
  });

  document.querySelectorAll("#backlogSegments .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#backlogSegments .seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.maxLiveBacklogs = Number(btn.dataset.val);
      const blReadout = document.getElementById("backlogReadout");
      if (blReadout) {
        blReadout.textContent = state.maxLiveBacklogs >= 10 ? "Any" : String(state.maxLiveBacklogs);
      }
      runSearch();
    });
  });

  document.getElementById("branchPrevPageBtn")?.addEventListener("click", () => {
    if (state.branchPage > 0) {
      state.branchPage--;
      renderBranchChecklist();
    }
  });

  document.getElementById("branchNextPageBtn")?.addEventListener("click", () => {
    const totalPages = Math.ceil((state.branches.length || 1) / 4);
    if (state.branchPage < totalPages - 1) {
      state.branchPage++;
      renderBranchChecklist();
    }
  });

  document.getElementById("toggleAllBranchesBtn")?.addEventListener("click", () => {
    const allSelected = state.branches.length > 0 && state.selectedBranches.size === state.branches.length;
    if (allSelected) {
      state.selectedBranches.clear();
    } else {
      state.selectedBranches = new Set(state.branches);
    }
    renderBranchChecklist();
    runSearch();
  });

  document.getElementById("resetFiltersBtn")?.addEventListener("click", () => {
    document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
    const jdEl = document.getElementById("jdPrompt");
    if (jdEl) jdEl.value = "";
    if (slider) slider.value = "0.00";
    if (readout) readout.textContent = "0.00";
    state.maxLiveBacklogs = 10;
    const blReadout = document.getElementById("backlogReadout");
    if (blReadout) blReadout.textContent = "Any";
    document.querySelectorAll("#backlogSegments .seg-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.val) === 10);
    });
    state.selectedBranches = new Set(state.branches);
    state.branchPage = 0;
    renderBranchChecklist();
    const topKEl = document.getElementById("topKSelect");
    if (topKEl) topKEl.value = "0";
    runSearch();
  });

  const topKSelect = document.getElementById("topKSelect");
  if (topKSelect) {
    topKSelect.addEventListener("change", () => {
      runSearch();
    });
  }

  const jdPrompt = document.getElementById("jdPrompt");
  if (jdPrompt) {
    jdPrompt.addEventListener("input", () => {
      scheduleSearch(220);
    });
    jdPrompt.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        runSearch();
      }
    });
  }

  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const preset = PRESETS[chip.dataset.preset];
      if (!preset) return;

      document.querySelectorAll(".preset-chip").forEach((c) => {
        c.classList.toggle("active", c === chip);
      });

      const jdEl = document.getElementById("jdPrompt");
      if (jdEl) jdEl.value = preset.jd;

      if (slider) slider.value = Number(preset.cgpa).toFixed(2);
      if (readout) readout.textContent = Number(preset.cgpa).toFixed(2);

      state.maxLiveBacklogs = Number(preset.backlogs);
      const blReadout = document.getElementById("backlogReadout");
      if (blReadout) {
        blReadout.textContent = preset.backlogs >= 10 ? "Any" : String(preset.backlogs);
      }
      document.querySelectorAll("#backlogSegments .seg-btn").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.val) === Number(preset.backlogs));
      });

      const normalizedTargets = Array.isArray(preset.branches)
        ? preset.branches.map((br) => shortBranch(br).trim().toLowerCase())
        : null;

      if (!normalizedTargets) {
        state.selectedBranches = new Set(state.branches);
      } else {
        state.selectedBranches = new Set(
          state.branches.filter((br) =>
            normalizedTargets.includes(shortBranch(br).trim().toLowerCase())
          )
        );
      }
      renderBranchChecklist();

      runSearch();
    });
  });

  document.getElementById("searchBtn")?.addEventListener("click", runSearch);
  document.getElementById("exportShortlistBtn")?.addEventListener("click", exportShortlist);
  document.getElementById("clearShortlistBtn")?.addEventListener("click", () => {
    state.shortlisted.clear();
    updateShortlistBar();
    renderCandidates(state.lastCandidates);
  });

  document.getElementById("rosterSearchInput")?.addEventListener("input", renderRosterTable);
  document.getElementById("rosterStatusFilter")?.addEventListener("change", renderRosterTable);

  const entryForm = document.getElementById("studentEntryForm");
  if (entryForm) {
    entryForm.addEventListener("submit", handleStudentEntrySubmit);
    entryForm.addEventListener("reset", () => {
      const feedback = document.getElementById("studentEntryFeedback");
      if (feedback) {
        feedback.style.color = "var(--ink-muted)";
        feedback.textContent = "Entering an existing Pod ID updates that student in Firestore.";
      }
    });
  }
}

function populateStudentEntryForm(student) {
  if (!student) return;
  const podIdEl = document.getElementById("entryPodId");
  const branchEl = document.getElementById("entryBranch");
  const cgpaEl = document.getElementById("entryCgpa");
  const liveBlEl = document.getElementById("entryLiveBl");
  const closedBlEl = document.getElementById("entryClosedBl");
  const projEl = document.getElementById("entryProjects");
  const internEl = document.getElementById("entryInternships");
  const skillsEl = document.getElementById("entrySkills");
  const statusEl = document.getElementById("entryStatus");
  const feedbackEl = document.getElementById("studentEntryFeedback");

  if (podIdEl) podIdEl.value = student.student_id || "";
  if (branchEl) branchEl.value = normalizeBranchForInput(student.branch);
  if (cgpaEl) cgpaEl.value = Number(student.cgpa ?? 0).toFixed(2);
  if (liveBlEl) liveBlEl.value = Number(student.live_backlogs ?? 0);
  if (closedBlEl) closedBlEl.value = Number(student.closed_backlogs ?? 0);
  if (projEl) projEl.value = Array.isArray(student.projects) ? student.projects.length : Number(student.projects_count ?? 0);
  if (internEl) internEl.value = Array.isArray(student.internships) ? student.internships.length : Number(student.internships_count ?? 0);
  if (skillsEl) skillsEl.value = Array.isArray(student.skills) ? student.skills.join(", ") : String(student.top_skills || "");
  if (statusEl && student.placement_status) statusEl.value = student.placement_status;

  if (feedbackEl) {
    feedbackEl.style.color = "var(--ink-secondary)";
    feedbackEl.textContent = `Loaded ${student.student_id} (${deriveCollegeId(student)}) for editing. Click "Save to Database" to update Firestore.`;
  }
  document.getElementById("studentEntryCard")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function handleStudentEntrySubmit(e) {
  e.preventDefault();
  const btn = document.getElementById("saveStudentBtn");
  const feedback = document.getElementById("studentEntryFeedback");

  const podId = document.getElementById("entryPodId").value.trim().toUpperCase();
  const branch = document.getElementById("entryBranch").value.trim();
  const cgpa = Number(document.getElementById("entryCgpa").value);
  const liveBacklogs = Number(document.getElementById("entryLiveBl").value);
  const closedBacklogs = Number(document.getElementById("entryClosedBl").value);
  const projectsCount = Number(document.getElementById("entryProjects").value);
  const internshipsCount = Number(document.getElementById("entryInternships").value);
  const topSkills = document
    .getElementById("entrySkills")
    .value.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const status = document.getElementById("entryStatus").value.trim();

  if (!podId || Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10 || !topSkills.length) {
    if (feedback) {
      feedback.style.color = "#b91c1c";
      feedback.textContent = "Please provide a valid Pod ID, CGPA (0–10), and at least one skill.";
    }
    return;
  }

  const payload = {
    pod_id: podId,
    branch,
    cgpa,
    live_backlogs: liveBacklogs,
    closed_backlogs: closedBacklogs,
    projects_count: projectsCount,
    internships_count: internshipsCount,
    top_skills: topSkills,
    status,
    updated_by: state.session?.email || "cgpu@mbcet.ac.in",
  };

  if (btn) {
    btn.disabled = true;
    btn.textContent = "Saving...";
  }
  if (feedback) {
    feedback.style.color = "var(--ink-muted)";
    feedback.textContent = `Saving ${podId}...`;
  }

  try {
    const res = await fetch("/api/admin/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Failed to save record (${res.status})`);
    }
    const saved = await res.json();

    state.auditData = null;
    await loadAdminAudit();
    await runSearch();

    if (feedback) {
      feedback.style.color = "#0f766e";
      feedback.textContent = `Saved ${saved.student_id || podId} (${status}).`;
    }
  } catch (err) {
    if (feedback) {
      feedback.style.color = "#b91c1c";
      feedback.textContent = err.message || "Error saving student record.";
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Save to Database";
    }
  }
}

async function loadHealth() {
  const dot = document.getElementById("ollamaDot");
  const txt = document.getElementById("ollamaStatusText");
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error("Health endpoint unavailable");
    const data = await res.json();
    if (data.cloud_llm_configured) {
      if (dot) dot.classList.add("online");
      if (txt) txt.textContent = `Cloud AI: ${data.llm_model || "Ready"}`;
    } else if (data.ollama_available) {
      if (dot) dot.classList.add("online");
      if (txt) txt.textContent = `Ollama ${data.ollama_model || "llama3.2"} Ready`;
    } else {
      if (dot) dot.classList.remove("online");
      if (txt) txt.textContent = "Vercel Ranker Active";
    }
  } catch {
    if (dot) dot.classList.remove("online");
    if (txt) txt.textContent = "Backend Status Unavailable";
  }
}

function renderBranchChecklist() {
  const container = document.getElementById("branchChecklist");
  if (!container) return;

  const perPage = 4;
  const totalPages = Math.ceil((state.branches.length || 1) / perPage);
  state.branchPage = Math.max(0, Math.min(state.branchPage, totalPages - 1));
  const start = state.branchPage * perPage;
  const pageItems = state.branches.slice(start, start + perPage);

  container.innerHTML = pageItems
    .map(
      (b) => `
      <label class="branch-item">
        <input class="branch-checkbox" type="checkbox" value="${esc(b)}" ${
        state.selectedBranches.has(b) ? "checked" : ""
      } />
        <span>${esc(shortBranch(b))}</span>
      </label>
    `
    )
    .join("");

  container.querySelectorAll(".branch-checkbox").forEach((box) => {
    box.addEventListener("change", (e) => {
      if (e.target.checked) {
        state.selectedBranches.add(e.target.value);
      } else {
        state.selectedBranches.delete(e.target.value);
      }
      runSearch();
    });
  });

  const pageRow = document.getElementById("branchPaginationRow");
  const pageText = document.getElementById("branchPageText");
  const prevBtn = document.getElementById("branchPrevPageBtn");
  const nextBtn = document.getElementById("branchNextPageBtn");
  if (pageRow) {
    pageRow.style.display = totalPages > 1 ? "flex" : "none";
  }
  if (pageText) pageText.textContent = `Branches ${state.branchPage + 1}/${totalPages}`;
  if (prevBtn) prevBtn.disabled = state.branchPage === 0;
  if (nextBtn) nextBtn.disabled = state.branchPage >= totalPages - 1;
}

async function loadMetadata() {
  const res = await fetch("/api/metadata");
  if (!res.ok) {
    throw new Error(`Metadata request failed (${res.status})`);
  }
  const data = await res.json();
  state.branches = data.branches || [];
  state.selectedBranches = new Set(state.branches);
  state.branchPage = 0;
  renderBranchChecklist();
}

async function runSearch() {
  const btn = document.getElementById("searchBtn");
  const btnLabel = document.getElementById("searchBtnLabel");
  const jd = document.getElementById("jdPrompt")?.value.trim() || "";

  const checkedBranches = [...state.selectedBranches];

  if (state.branches.length > 0 && checkedBranches.length === 0) {
    const qualEl = document.getElementById("statQualified");
    if (qualEl) qualEl.textContent = "0";
    state.lastCandidates = [];
    renderCandidates([]);
    return;
  }

  const payload = {
    job_description: jd,
    min_cgpa: Number(document.getElementById("minCgpaSlider")?.value ?? 0),
    max_live_backlogs: state.maxLiveBacklogs,
    allowed_branches: checkedBranches,
    top_k: Number(document.getElementById("topKSelect")?.value ?? 0),
  };

  if (btn) btn.disabled = true;
  if (btnLabel) btnLabel.textContent = jd ? "Matching..." : "Loading Roster...";

  try {
    const res = await fetch("/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Search failed (${res.status})`);
    }
    const data = await res.json();
    const totalEl = document.getElementById("statTotal");
    const unplacedEl = document.getElementById("statUnplaced");
    const qualEl = document.getElementById("statQualified");
    const expEl = document.getElementById("statExplainer");

    if (totalEl) totalEl.textContent = data.total_students ?? data.total_profiles ?? 0;
    if (unplacedEl) unplacedEl.textContent = data.unplaced_students ?? data.unplaced_eligible_pool ?? 0;
    if (qualEl) qualEl.textContent = data.eligible_students ?? data.qualified_count ?? 0;
    if (expEl) {
      expEl.textContent = data.cloud_llm_configured
        ? "Cloud LLM"
        : data.ollama_used
          ? "Ollama 3.2"
          : "Domain + Merit";
    }

    state.lastCandidates = data.candidates || [];
    renderCandidates(state.lastCandidates);
  } catch (err) {
    const container = document.getElementById("resultsContainer");
    if (container) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Unable to Run Match</h3>
          <p>${esc(err.message)}</p>
        </div>
      `;
    }
  } finally {
    if (btn) btn.disabled = false;
    if (btnLabel) btnLabel.textContent = "Run Podex";
  }
}

function renderCandidates(candidates) {
  const container = document.getElementById("resultsContainer");
  if (!container) return;
  if (!candidates.length) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No students as of your preference</h3>
        <p>No unplaced students match the specifications and eligibility preferences currently set.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = candidates
    .map((c, idx) => {
      const rankNum = Number(c.rank || idx + 1);
      const isTop5 = rankNum <= 5;
      const studentId = c.student_id || c.pod_id;
      const isShortlisted = state.shortlisted.has(studentId);
      const collegeId = deriveCollegeId(c);
      const collegeEmail = deriveCollegeEmail(c);
      const semSpark = (c.semester_cgpa || [])
        .map((g, i) => `S${i + 1}:${Number(g).toFixed(1)}`)
        .join(" ");

      const rawMatch = c.match_score !== undefined ? Number(c.match_score) : Number(c.fit_score || 0) * 100;
      const matchPct = Math.max(0, Math.min(100, rawMatch));
      const semanticPct = c.semantic_score !== undefined ? Number(c.semantic_score) : Number(c.relevance_score || 0) * 100;
      const tabularPct = c.tabular_score !== undefined ? Number(c.tabular_score) : Number(c.merit_score || 0) * 100;
      const projects = Array.isArray(c.projects) ? c.projects : [];
      const internships = Array.isArray(c.internships) ? c.internships : [];
      const skills = Array.isArray(c.skills) ? c.skills : [];

      const expBullets = Array.isArray(c.explanation_bullets) && c.explanation_bullets.length
        ? c.explanation_bullets
        : c.explanation
          ? [c.explanation]
          : [];

      const expHtml =
        isTop5 && expBullets.length
          ? `
        <div class="ai-explanation">
          <div class="ai-exp-header">
            <span>Top-5 Recruiter Fit Summary</span>
            <span class="ai-source-tag">${esc(c.explanation_source || "Domain & Merit Ranker")}</span>
          </div>
          <ul class="ai-bullets">
            ${expBullets.map((b) => `<li>${esc(b)}</li>`).join("")}
          </ul>
        </div>
      `
          : "";

      const projectsHtml = projects
        .map(
          (p) => `
          <div class="proj-box">
            <div class="proj-domain">${esc(p.domain)}</div>
            <h4 class="proj-title">${esc(p.title)}</h4>
            <p class="proj-desc">${esc(p.description)}</p>
          </div>
        `
        )
        .join("");

      const internshipsHtml = internships.length
        ? internships
          .map(
            (intern) => `
            <div style="font-size: 0.82rem; margin-bottom: 0.45rem;">
              <strong>${esc(intern.role)}</strong> &bull; ${esc(intern.company_type)} (${intern.duration_months} mo)
              <div style="color: var(--ink-secondary);">${esc(intern.summary)}</div>
            </div>
          `
          )
          .join("")
        : `<div style="font-size: 0.82rem; color: var(--ink-muted);">No formal internships logged — strong academic/project portfolio.</div>`;

      const pubsHtml = (c.publications || []).length
        ? `<div style="margin-top: 0.55rem; font-size: 0.82rem;">
            <strong>Publications:</strong> ${c.publications
          .map((pub) => `${esc(pub.title)} (${esc(pub.venue)}, ${pub.year})`)
          .join("; ")}
           </div>`
        : "";

      const certsHtml = (c.certifications_and_workshops || []).length
        ? `<div style="margin-top: 0.45rem; font-size: 0.81rem; color: var(--ink-secondary);">
            <strong>Certifications:</strong> ${c.certifications_and_workshops.map(esc).join(" &bull; ")}
           </div>`
        : "";

      return `
      <article class="candidate-card ${isTop5 ? "top-rank" : ""}">
        <div class="candidate-top">
          <div>
            <div class="candidate-id-row">
              <span class="rank-pill ${isTop5 ? "top" : ""}">#${rankNum}</span>
              <span class="pod-id mono">${esc(studentId)}</span>
              <span class="branch-tag mono">College ID: ${esc(collegeId)}</span>
              <span class="branch-tag">${esc(shortBranch(c.branch))}</span>
              ${c.honors_or_minor ? `<span class="honors-tag">${esc(c.honors_or_minor)}</span>` : ""}
            </div>
            <div style="margin-top: 0.3rem; font-size: 0.78rem; color: var(--ink-secondary);">
              <strong>College Email:</strong> <a href="mailto:${esc(collegeEmail)}" class="mono">${esc(collegeEmail)}</a>
            </div>
            <div class="metrics-row">
              <span class="metric-chip">CGPA: <strong class="mono">${Number(c.cgpa || 0).toFixed(2)}</strong></span>
              <span class="metric-chip">Live BL: <strong class="mono">${c.live_backlogs ?? 0}</strong></span>
              <span class="metric-chip">Closed BL: <strong class="mono">${c.closed_backlogs ?? 0}</strong></span>
              <span class="metric-chip">Projects: <strong>${projects.length}</strong></span>
              <span class="metric-chip">Internships: <strong>${internships.length}</strong></span>
            </div>
            ${semSpark ? `<div style="margin-top: 0.35rem; font-size: 0.72rem; color: var(--ink-muted);" class="mono">Sem Trajectory: ${esc(semSpark)}</div>` : ""}
          </div>

          <div class="score-panel">
            <div class="score-circle" style="--pct: ${matchPct};">
              <div class="score-circle-inner">${Math.round(matchPct)}%</div>
            </div>
            <div class="sub-scores">
              <div class="sub-bar-row">
                <div class="sub-bar-label">
                  <span>Domain Fit</span>
                  <span class="mono">${semanticPct.toFixed(1)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill-sem" style="width: ${Math.max(0, Math.min(100, semanticPct))}%;"></div></div>
              </div>
              <div class="sub-bar-row">
                <div class="sub-bar-label">
                  <span>ML Merit</span>
                  <span class="mono">${tabularPct.toFixed(1)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill-tab" style="width: ${Math.max(0, Math.min(100, tabularPct))}%;"></div></div>
              </div>
            </div>
          </div>
        </div>

        ${expHtml}

        <div class="skills-row">
          ${skills.map((s) => `<span class="skill-pill">${esc(s)}</span>`).join("")}
        </div>

        <div class="card-actions">
          <button class="btn-outline" type="button" data-toggle-drawer="${esc(studentId)}">
            Inspect Projects &amp; Internships
          </button>
          <button class="btn-shortlist ${isShortlisted ? "selected" : ""}" type="button" data-shortlist-id="${esc(studentId)}">
            ${isShortlisted ? "Shortlisted" : "+ Shortlist Pod ID"}
          </button>
        </div>

        <div class="drawer" id="drawer-${esc(studentId)}">
          <div class="proj-grid">${projectsHtml}</div>
          <div>${internshipsHtml}</div>
          ${pubsHtml}
          ${certsHtml}
        </div>
      </article>
    `;
    })
    .join("");

  container.querySelectorAll("[data-toggle-drawer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.toggleDrawer;
      const drawer = document.getElementById(`drawer-${id}`);
      const isOpen = drawer?.classList.toggle("open");
      btn.textContent = isOpen ? "Hide Projects & Internships" : "Inspect Projects & Internships";
    });
  });

  container.querySelectorAll("[data-shortlist-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.shortlistId;
      const cand = state.lastCandidates.find((x) => (x.student_id || x.pod_id) === id);
      if (!cand) return;
      if (state.shortlisted.has(id)) {
        state.shortlisted.delete(id);
        btn.classList.remove("selected");
        btn.textContent = "+ Shortlist Pod ID";
      } else {
        state.shortlisted.set(id, cand);
        btn.classList.add("selected");
        btn.textContent = "Shortlisted";
      }
      updateShortlistBar();
    });
  });
}

function updateShortlistBar() {
  const bar = document.getElementById("shortlistBar");
  const count = state.shortlisted.size;
  if (bar) bar.style.display = count > 0 ? "flex" : "none";
  const countEl = document.getElementById("shortlistCountText");
  if (countEl) countEl.textContent = `${count} candidate${count === 1 ? "" : "s"} shortlisted`;
  const sideBadge = document.getElementById("sidebarShortlistBadge");
  if (sideBadge) sideBadge.textContent = String(count);
}

function exportShortlist() {
  const payload = [...state.shortlisted.values()].map((c) => ({
    student_id: c.student_id || c.pod_id,
    college_id: deriveCollegeId(c),
    email: deriveCollegeEmail(c),
    branch: c.branch,
    cgpa: c.cgpa,
    live_backlogs: c.live_backlogs,
    match_score: c.match_score ?? Number(c.fit_score || 0) * 100,
    semantic_score: c.semantic_score ?? Number(c.relevance_score || 0) * 100,
    tabular_score: c.tabular_score ?? Number(c.merit_score || 0) * 100,
    skills: c.skills,
  }));
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "podex_shortlist.json";
  a.click();
  URL.revokeObjectURL(url);
}

function buildCohortPieSvg(unplaced, standard, dream) {
  const total = Math.max(0, Number(unplaced || 0) + Number(standard || 0) + Number(dream || 0));
  if (total === 0) {
    return `<div style="font-size:0.8rem;color:var(--ink-muted);padding:1rem 0;">No cohort records available.</div>`;
  }

  const slices = [
    { label: "Unplaced - Eligible", count: Number(unplaced || 0), color: "#c85a32" },
    { label: "Placed - Standard", count: Number(standard || 0), color: "#d97706" },
    { label: "Placed - Dream", count: Number(dream || 0), color: "#0f766e" },
  ];

  const cx = 56;
  const cy = 56;
  const r = 42;
  let cumulativeAngle = -90;

  const paths = slices
    .filter((s) => s.count > 0)
    .map((s) => {
      const pct = s.count / total;
      if (pct >= 0.9999) {
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${s.color}"><title>${esc(s.label)}: ${s.count} (100%)</title></circle>`;
      }
      const startAngle = cumulativeAngle;
      const sweep = pct * 360;
      const endAngle = startAngle + sweep;
      cumulativeAngle = endAngle;

      const startRad = (startAngle * Math.PI) / 180;
      const endRad = (endAngle * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      const largeArc = sweep > 180 ? 1 : 0;

      const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
      return `<path d="${d}" fill="${s.color}"><title>${esc(s.label)}: ${s.count} (${(pct * 100).toFixed(1)}%)</title></path>`;
    })
    .join("");

  const placedTotal = Number(standard || 0) + Number(dream || 0);
  const placedPct = ((placedTotal / total) * 100).toFixed(1);

  const legendRows = slices
    .map((s) => {
      const pct = ((s.count / total) * 100).toFixed(1);
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;font-size:0.78rem;margin-bottom:0.35rem;">
          <span style="display:inline-flex;align-items:center;gap:0.4rem;color:var(--ink-secondary);">
            <span style="width:9px;height:9px;border-radius:50%;background:${s.color};display:inline-block;flex-shrink:0;"></span>
            <span>${esc(s.label)}</span>
          </span>
          <span class="mono" style="font-weight:600;color:var(--ink-primary);">${s.count} <span style="color:var(--ink-muted);font-weight:400;">(${pct}%)</span></span>
        </div>
      `;
    })
    .join("");

  return `
    <div style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid var(--border-subtle);display:grid;grid-template-columns:116px 1fr;gap:0.9rem;align-items:center;">
      <div style="position:relative;width:112px;height:112px;margin:0 auto;">
        <svg viewBox="0 0 112 112" width="112" height="112" role="img" aria-label="Cohort Placement Status Pie Chart">
          ${paths}
          <circle cx="${cx}" cy="${cy}" r="22" fill="var(--surface-card, #ffffff)" />
          <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink-primary, #1f2937)">${placedPct}%</text>
          <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="7.5" fill="var(--ink-muted, #6b7280)">Placed</text>
        </svg>
      </div>
      <div>
        <div style="font-size:0.74rem;font-weight:700;color:var(--ink-secondary);margin-bottom:0.4rem;">
          Placement Distribution (${total} Profiles)
        </div>
        ${legendRows}
      </div>
    </div>
  `;
}

async function loadAdminAudit() {
  const tbody = document.getElementById("rosterTableBody");
  try {
    const res = await fetch("/api/admin/audit");
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`Audit request failed (${res.status}) ${errBody.slice(0, 140)}`);
    }
    const data = await res.json();
    state.auditData = data;

    const cohort = data.cohort || {};
    const roster = Array.isArray(data.roster)
      ? data.roster
      : Array.isArray(data.students)
        ? data.students
        : [];
    const totalStudents = Number(cohort.total_students ?? cohort.total_profiles ?? roster.length ?? 0);
    const unplacedCount = Number(
      cohort.unplaced_eligible ??
      roster.filter((s) => String(s.placement_status || "").toLowerCase().includes("unplaced")).length
    );
    const standardCount = Number(
      cohort.placed_standard ??
      roster.filter((s) => s.placement_status === "Placed - Standard").length
    );
    const dreamCount = Number(
      cohort.placed_dream ??
      roster.filter((s) => s.placement_status === "Placed - Dream").length
    );

    const batchBadge = document.getElementById("auditBatchBadge");
    if (batchBadge) {
      batchBadge.textContent = `${totalStudents} Anonymized Profiles`;
    }

    const kpiGrid = document.getElementById("cohortKpiGrid");
    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="kpi-tile"><div class="kpi-val">${totalStudents}</div><div class="kpi-lbl">Total Profiles</div></div>
        <div class="kpi-tile"><div class="kpi-val">${unplacedCount}</div><div class="kpi-lbl">Unplaced Eligible</div></div>
        <div class="kpi-tile"><div class="kpi-val">${Number(cohort.mean_cgpa || 0).toFixed(2)}</div><div class="kpi-lbl">Mean CGPA</div></div>
        <div class="kpi-tile"><div class="kpi-val">${cohort.zero_backlog_pct ?? cohort.zero_live_backlogs_pct ?? 0}%</div><div class="kpi-lbl">Zero Live BL</div></div>
      `;
    }

    const cohortCard = document.getElementById("cohortKpiGrid")?.closest(".panel-card");
    if (cohortCard) {
      const existingChart = document.getElementById("cohortPieChartWrap");
      if (existingChart) existingChart.remove();

      const chartDiv = document.createElement("div");
      chartDiv.id = "cohortPieChartWrap";
      chartDiv.innerHTML = buildCohortPieSvg(unplacedCount, standardCount, dreamCount);
      cohortCard.appendChild(chartDiv);
    }

    const branchBars = document.getElementById("branchAuditBars");
    if (branchBars) {
      branchBars.innerHTML = (data.branch_breakdown || [])
        .map((b) => {
          const total = b.total || 1;
          const uPct = (b.unplaced / total) * 100;
          const sPct = (b.placed_standard / total) * 100;
          const dPct = (b.placed_dream / total) * 100;
          return `
            <div class="branch-bar-row">
              <div class="branch-bar-head">
                <span>${esc(shortBranch(b.branch))}</span>
                <span class="mono">${b.unplaced} unplaced / ${b.total} total</span>
              </div>
              <div class="stacked-bar">
                <div class="seg-unplaced" style="width:${uPct}%;" title="Unplaced: ${b.unplaced}"></div>
                <div class="seg-std" style="width:${sPct}%;" title="Placed Standard: ${b.placed_standard}"></div>
                <div class="seg-dream" style="width:${dPct}%;" title="Placed Dream: ${b.placed_dream}"></div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    const datasets = data.data_audit?.datasets || [];
    const biasPanel = document.getElementById("biasAuditPanel");
    if (biasPanel) {
      biasPanel.innerHTML = datasets.length
        ? datasets
          .map(
            (ds) => `
            <div style="margin-bottom: 1rem; padding-bottom: 0.85rem; border-bottom: 1px solid var(--border-subtle);">
              <div><strong>${esc(ds.processed_file)}</strong> (${Number(ds.cleaned_rows || 0).toLocaleString()} cleaned rows)</div>
              <div style="margin-top: 0.4rem; font-size: 0.78rem; font-weight: 700;">Kept Academic / Merit Features:</div>
              <div class="audit-pill-wrap">${(ds.kept_merit_columns || []).map((c) => `<span class="pill-kept">${esc(c)}</span>`).join("")}</div>
              <div style="margin-top: 0.5rem; font-size: 0.78rem; font-weight: 700;">Dropped Sensitive / Non-Merit Columns:</div>
              <div class="audit-pill-wrap">${(ds.dropped_columns || []).map((c) => `<span class="pill-dropped">${esc(c)}</span>`).join("")}</div>
            </div>
          `
          )
          .join("")
        : `<p>Dataset audit metadata not found yet.</p>`;
    }

    renderRosterTable();
  } catch (err) {
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="padding: 1rem; color: #b91c1c; font-size: 0.85rem;">
            Could not load roster: ${esc(err.message)}
          </td>
        </tr>
      `;
    }
  }
}

function renderRosterTable() {
  if (!state.auditData) return;
  const query = document.getElementById("rosterSearchInput")?.value.trim().toLowerCase() || "";
  const statusFilter = document.getElementById("rosterStatusFilter")?.value || "ALL";
  const roster = state.auditData.roster || state.auditData.students || [];

  const tableEl = document.getElementById("rosterTableBody")?.closest("table");
  if (tableEl) {
    const headerRow = tableEl.querySelector("thead tr");
    if (headerRow) {
      headerRow.innerHTML = `
        <th>Pod ID</th>
        <th>College ID</th>
        <th>Email ID</th>
        <th>Branch</th>
        <th>CGPA</th>
        <th>Live / Closed BL</th>
        <th>Projects / Internships</th>
        <th>Top Skills</th>
        <th>Status</th>
      `;
    }
  }

  const rows = roster.filter((s) => {
    if (statusFilter !== "ALL" && s.placement_status !== statusFilter) return false;
    if (!query) return true;
    const cid = deriveCollegeId(s);
    const email = deriveCollegeEmail(s);
    const hay = `${s.student_id} ${cid} ${email} ${s.branch} ${(s.skills || []).join(" ")}`.toLowerCase();
    return hay.includes(query);
  });

  const tbody = document.getElementById("rosterTableBody");
  if (!tbody) return;
  tbody.innerHTML = rows
    .map((s) => {
      const cid = deriveCollegeId(s);
      const email = deriveCollegeEmail(s);
      return `
      <tr data-edit-pod="${esc(s.student_id)}" style="cursor: pointer;" title="Click to load ${esc(s.student_id)} into form">
        <td class="mono"><strong>${esc(s.student_id)}</strong></td>
        <td class="mono">${esc(cid)}</td>
        <td class="mono"><a href="mailto:${esc(email)}" onclick="event.stopPropagation();">${esc(email)}</a></td>
        <td>${esc(shortBranch(s.branch))}</td>
        <td class="mono">${Number(s.cgpa || 0).toFixed(2)}</td>
        <td class="mono">${s.live_backlogs ?? 0} / ${s.closed_backlogs ?? 0}</td>
        <td class="mono">${(s.projects || []).length}P / ${(s.internships || []).length}I</td>
        <td>${(s.skills || []).slice(0, 4).map(esc).join(", ")}</td>
        <td><span class="${s.placement_status === "Unplaced - Eligible" ? "badge-unplaced" : "badge-placed"}">${esc(s.placement_status)}</span></td>
      </tr>
    `;
    })
    .join("");

  tbody.querySelectorAll("[data-edit-pod]").forEach((tr) => {
    tr.addEventListener("click", () => {
      const podId = tr.dataset.editPod;
      const student = roster.find((item) => item.student_id === podId);
      if (student) {
        populateStudentEntryForm(student);
      }
    });
  });
}

window.addEventListener("DOMContentLoaded", initApp);