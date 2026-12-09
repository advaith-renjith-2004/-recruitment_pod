const PRESETS = {
  embedded: {
    jd: "Looking for an Embedded IoT and Edge AI engineer experienced with STM32 or ESP32 firmware, RTOS, MQTT telemetry, KiCad PCB design, and TinyML or computer vision deployment on edge devices.",
    cgpa: 6.8,
    backlogs: 0,
    branches: [
      "B.Tech - Electronics and Communication Engineering",
      "B.Tech - Electrical and Computer Engineering",
      "B.Tech - Electrical and Electronics Engineering",
    ],
  },
  fullstack: {
    jd: "Hiring a Full-Stack & Cloud Backend Engineer proficient in Python FastAPI, React TypeScript, PostgreSQL, Redis, Docker, and Kubernetes for scalable SaaS microservices.",
    cgpa: 7.0,
    backlogs: 0,
    branches: [
      "B.Tech - Computer Science and Engineering",
      "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
      "B.Tech - Electrical and Computer Engineering",
    ],
  },
  genai: {
    jd: "Seeking an Applied AI / ML Engineer with hands-on PyTorch, Hugging Face Transformers, RAG pipelines, ONNX/TensorRT optimization, and evaluation harnesses for NLP or computer vision.",
    cgpa: 7.5,
    backlogs: 0,
    branches: [
      "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
      "B.Tech - Computer Science and Engineering",
    ],
  },
  ev: {
    jd: "Looking for an EV Powertrain & Battery Management Systems engineer skilled in MATLAB/Simulink, FOC BLDC motor drives, CAN bus, STM32, Power Electronics, and ETAP/PSCAD.",
    cgpa: 6.5,
    backlogs: 0,
    branches: [
      "B.Tech - Electrical and Electronics Engineering",
      "B.Tech - Electrical and Computer Engineering",
      "B.Tech - Electronics and Communication Engineering",
    ],
  },
  mech: {
    jd: "Hiring a Robotics & Thermal Simulation Engineer with SolidWorks, ANSYS Fluent CFD, FEA structural optimization, and ROS2 kinematics experience.",
    cgpa: 6.5,
    backlogs: 0,
    branches: [
      "B.Tech - Mechanical Engineering",
      "B.Tech - Electrical and Computer Engineering",
    ],
  },
  civil: {
    jd: "Seeking a Smart Infrastructure & Structural BIM Engineer proficient in ETABS, STAAD.Pro, Autodesk Revit 4D BIM, QGIS flood modeling, and sustainable concrete materials.",
    cgpa: 6.5,
    backlogs: 0,
    branches: ["B.Tech - Civil Engineering"],
  },
};

const USERS_DB = {
  recruiter: {
    role: "recruiter",
    roleTitle: "Company Recruiter",
    scope: "Recruiter Search Only",
    org: "TechCorp Global Inc.",
    fullName: "Aravind Balaji",
    initials: "AB",
    email: "recruiter@techcorp.com",
    id: "REC-2026-99"
  },
  placement_cell: {
    role: "placement_cell",
    roleTitle: "College Placement Cell / CGPU",
    scope: "Institutional Audit & Cohort Oversight",
    org: "MBCET Thiruvananthapuram",
    fullName: "Dr. Suresh Kumar (CGPU)",
    initials: "SK",
    email: "cgpu@mbcet.edu",
    id: "CGPU-MBCET-01"
  },
  admin: {
    role: "admin",
    roleTitle: "College Administration",
    scope: "Full Institutional Governance & Audit",
    org: "MBCET Thiruvananthapuram",
    fullName: "Prof. Anitha Mathews (Dean)",
    initials: "AM",
    email: "admin@mbcet.edu",
    id: "ADMIN-MBCET-02"
  }
};

let currentUser = null;

const state = {
  branches: [],
  maxLiveBacklogs: 0,
  shortlisted: new Map(),
  lastCandidates: [],
  auditData: null,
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
  return branch.replace("B.Tech - ", "");
}

function initAuth() {
  const savedSession = localStorage.getItem("pod_match_session");
  if (savedSession) {
    try {
      currentUser = JSON.parse(savedSession);
      showPortalForUser(currentUser);
      return;
    } catch (e) {
      localStorage.removeItem("pod_match_session");
    }
  }
  showLoginGate();
}

function showLoginGate() {
  const gate = document.getElementById("login-gate");
  const shell = document.getElementById("portal-shell");
  if (gate) gate.style.display = "flex";
  if (shell) shell.style.display = "none";
  setupLoginGateListeners();
}

function setupLoginGateListeners() {
  document.querySelectorAll(".login-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".login-tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".auth-form").forEach((f) => f.style.display = "none");
      btn.classList.add("active");
      const role = btn.dataset.role;
      const form = document.querySelector(`[data-role-form="${role}"]`);
      if (form) form.style.display = "flex";
    });
  });

  const roles = ["recruiter", "placement_cell", "admin"];
  roles.forEach((role) => {
    const form = document.querySelector(`[data-role-form="${role}"]`);
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        loginAsRole(role);
      });
    }
    const demoBtn = document.getElementById(`${role === 'placement_cell' ? 'placement' : role}-demo-btn`);
    if (demoBtn) {
      demoBtn.onclick = (e) => {
        e.preventDefault();
        loginAsRole(role);
      };
    }
  });
}

function loginAsRole(roleKey) {
  const userObj = USERS_DB[roleKey];
  if (!userObj) return;
  currentUser = {
    ...userObj,
    loginTime: new Date().toLocaleString()
  };
  localStorage.setItem("pod_match_session", JSON.stringify(currentUser));
  showPortalForUser(currentUser);
}

function showPortalForUser(user) {
  const gate = document.getElementById("login-gate");
  const shell = document.getElementById("portal-shell");
  if (gate) gate.style.display = "none";
  if (shell) shell.style.display = "block";

  document.getElementById("profileInitials").textContent = user.initials;
  document.getElementById("profileNameReadout").textContent = user.fullName.split(" ")[0];
  document.getElementById("profileRoleReadout").textContent = user.roleTitle;

  document.getElementById("profilePopoverInitials").textContent = user.initials;
  document.getElementById("profilePopoverName").textContent = user.fullName;
  document.getElementById("profilePopoverRole").textContent = user.roleTitle;
  document.getElementById("profilePopoverScope").textContent = user.scope;
  document.getElementById("profilePopoverOrg").textContent = user.org;
  document.getElementById("profilePopoverEmail").textContent = user.email;
  document.getElementById("profilePopoverTime").textContent = user.loginTime || new Date().toLocaleString();

  const adminTabBtn = document.getElementById("adminTabBtn");
  if (user.role === "recruiter") {
    if (adminTabBtn) adminTabBtn.style.display = "none";
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".view-panel").forEach((p) => p.classList.remove("active"));
    const recTab = document.querySelector('[data-view="recruiter-view"]');
    if (recTab) recTab.classList.add("active");
    const recView = document.getElementById("recruiter-view");
    if (recView) recView.classList.add("active");
  } else {
    if (adminTabBtn) adminTabBtn.style.display = "inline-block";
  }

  const profileBtn = document.getElementById("profile-btn");
  const profilePopover = document.getElementById("profile-popover");
  profileBtn.onclick = (e) => {
    e.stopPropagation();
    const isVisible = profilePopover.style.display === "block";
    profilePopover.style.display = isVisible ? "none" : "block";
  };

  document.addEventListener("click", (e) => {
    if (!profilePopover.contains(e.target) && !profileBtn.contains(e.target)) {
      profilePopover.style.display = "none";
    }
  });

  document.getElementById("logoutBtn").onclick = () => {
    localStorage.removeItem("pod_match_session");
    currentUser = null;
    profilePopover.style.display = "none";
    showLoginGate();
  };

  if (!state.branches.length) {
    initApp();
  }
}

function initPWA() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').then((reg) => {
        console.log('ServiceWorker registered with scope:', reg.scope);
      }).catch((err) => {
        console.error('ServiceWorker registration failed:', err);
      });
    });
  }

  let deferredPrompt;
  const installBtn = document.getElementById('install-pwa-btn');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) {
      installBtn.style.display = 'inline-block';
    }
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        installBtn.style.display = 'none';
      }
      deferredPrompt = null;
    });
  }

  window.addEventListener('appinstalled', () => {
    if (installBtn) {
      installBtn.style.display = 'none';
    }
    deferredPrompt = null;
  });
}

async function initApp() {
  bindTabs();
  bindControls();
  await Promise.all([loadHealth(), loadMetadata()]);
  await runSearch();
}

function bindTabs() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", async () => {
      document.querySelectorAll(".nav-tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".view-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      const viewId = btn.dataset.view;
      document.getElementById(viewId).classList.add("active");
      if (viewId === "admin-view" && !state.auditData) {
        await loadAdminAudit();
      }
    });
  });
}

function bindControls() {
  const slider = document.getElementById("minCgpaSlider");
  const readout = document.getElementById("cgpaReadout");
  if (slider && readout) {
    slider.addEventListener("input", () => {
      readout.textContent = Number(slider.value).toFixed(2);
    });
  }

  document.querySelectorAll("#backlogSegments .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#backlogSegments .seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.maxLiveBacklogs = Number(btn.dataset.val);
      const backlogReadout = document.getElementById("backlogReadout");
      if (backlogReadout) backlogReadout.textContent = String(state.maxLiveBacklogs);
    });
  });

  const toggleBranchesBtn = document.getElementById("toggleAllBranchesBtn");
  if (toggleBranchesBtn) {
    toggleBranchesBtn.addEventListener("click", () => {
      const boxes = [...document.querySelectorAll(".branch-checkbox")];
      const allChecked = boxes.every((b) => b.checked);
      boxes.forEach((b) => {
        b.checked = !allChecked;
      });
    });
  }

  const resetFiltersBtn = document.getElementById("resetFiltersBtn");
  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", () => {
      slider.value = "6.80";
      readout.textContent = "6.80";
      state.maxLiveBacklogs = 0;
      document.getElementById("backlogReadout").textContent = "0";
      document.querySelectorAll("#backlogSegments .seg-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.val === "0");
      });
      document.querySelectorAll(".branch-checkbox").forEach((b) => {
        b.checked = true;
      });
      document.getElementById("topKSelect").value = "20";
    });
  }

  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const preset = PRESETS[chip.dataset.preset];
      if (!preset) return;
      document.getElementById("jdPrompt").value = preset.jd;
      slider.value = preset.cgpa.toFixed(2);
      readout.textContent = preset.cgpa.toFixed(2);
      state.maxLiveBacklogs = preset.backlogs;
      document.getElementById("backlogReadout").textContent = String(preset.backlogs);
      document.querySelectorAll("#backlogSegments .seg-btn").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.val) === preset.backlogs);
      });
      document.querySelectorAll(".branch-checkbox").forEach((b) => {
        b.checked = preset.branches.includes(b.value);
      });
      runSearch();
    });
  });

  const searchBtn = document.getElementById("searchBtn");
  if (searchBtn) searchBtn.addEventListener("click", runSearch);

  const exportBtn = document.getElementById("exportShortlistBtn");
  if (exportBtn) exportBtn.addEventListener("click", exportShortlist);

  const clearBtn = document.getElementById("clearShortlistBtn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      state.shortlisted.clear();
      updateShortlistBar();
      renderCandidates(state.lastCandidates);
    });
  }

  const rosterSearch = document.getElementById("rosterSearchInput");
  if (rosterSearch) rosterSearch.addEventListener("input", renderRosterTable);

  const rosterStatus = document.getElementById("rosterStatusFilter");
  if (rosterStatus) rosterStatus.addEventListener("change", renderRosterTable);
}

async function loadHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    const dot = document.getElementById("ollamaDot");
    const txt = document.getElementById("ollamaStatusText");
    if (!dot || !txt) return;
    if (data.ollama_available) {
      dot.classList.add("online");
      txt.textContent = `Ollama ${data.ollama_model || "llama3.2"} Ready`;
    } else {
      dot.classList.remove("online");
      txt.textContent = "Ollama Offline (Fallback Active)";
    }
  } catch {
    const txt = document.getElementById("ollamaStatusText");
    if (txt) txt.textContent = "Backend Connected";
  }
}

async function loadMetadata() {
  const res = await fetch("/api/metadata");
  const data = await res.json();
  state.branches = data.branches || [];
  const container = document.getElementById("branchChecklist");
  if (!container) return;
  container.innerHTML = state.branches
    .map(
      (b) => `
      <label class="branch-item">
        <input class="branch-checkbox" type="checkbox" value="${esc(b)}" checked />
        <span>${esc(shortBranch(b))}</span>
      </label>
    `
    )
    .join("");
}

async function runSearch() {
  const btn = document.getElementById("searchBtn");
  const btnLabel = document.getElementById("searchBtnLabel");
  const jd = document.getElementById("jdPrompt").value.trim();
  if (jd.length < 3) {
    alert("Please enter a Job Description or role prompt (at least 3 characters).");
    return;
  }

  const allowedBranches = [...document.querySelectorAll(".branch-checkbox:checked")].map((b) => b.value);
  const payload = {
    job_description: jd,
    min_cgpa: Number(document.getElementById("minCgpaSlider").value),
    max_live_backlogs: state.maxLiveBacklogs,
    allowed_branches: allowedBranches,
    top_k: Number(document.getElementById("topKSelect").value),
  };

  if (btn) btn.disabled = true;
  if (btnLabel) btnLabel.textContent = "Matching & Explaining...";

  try {
    const res = await fetch("/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || "Search failed");
    }
    const data = await res.json();
    document.getElementById("statTotal").textContent = data.total_students;
    document.getElementById("statUnplaced").textContent = data.unplaced_students;
    document.getElementById("statQualified").textContent = data.eligible_students;
    document.getElementById("statExplainer").textContent = data.ollama_used ? "Ollama 3.2" : "Rule Fallback";

    state.lastCandidates = data.candidates || [];
    renderCandidates(state.lastCandidates);
  } catch (err) {
    document.getElementById("resultsContainer").innerHTML = `
      <div class="empty-state">
        <h3>Unable to Run Match</h3>
        <p>${esc(err.message)}</p>
      </div>
    `;
  } finally {
    if (btn) btn.disabled = false;
    if (btnLabel) btnLabel.textContent = "Run Pod-Match AI";
  }
}

function renderCandidates(candidates) {
  const container = document.getElementById("resultsContainer");
  if (!container) return;
  if (!candidates.length) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No Eligible Candidates Found</h3>
        <p>Try lowering the Minimum CGPA, allowing more branches, or permitting 1+ live backlogs.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = candidates
    .map((c) => {
      const isTop5 = c.rank <= 5;
      const isShortlisted = state.shortlisted.has(c.student_id);
      const semSpark = (c.semester_cgpa || [])
        .map((g, i) => `S${i + 1}:${g.toFixed(1)}`)
        .join(" ");

      const expHtml =
        isTop5 && c.explanation_bullets?.length
          ? `
        <div class="ai-explanation">
          <div class="ai-exp-header">
            <span>Top-5 Recruiter Fit Summary</span>
            <span class="ai-source-tag">${esc(c.explanation_source)}</span>
          </div>
          <ul class="ai-bullets">
            ${c.explanation_bullets.map((b) => `<li>${esc(b)}</li>`).join("")}
          </ul>
        </div>
      `
          : "";

      const projectsHtml = (c.projects || [])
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

      const internshipsHtml = (c.internships || []).length
        ? c.internships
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
              <span class="rank-pill ${isTop5 ? "top" : ""}">#${c.rank}</span>
              <span class="pod-id mono">${esc(c.student_id)}</span>
              <span class="branch-tag">${esc(shortBranch(c.branch))}</span>
              ${c.honors_or_minor ? `<span class="honors-tag">${esc(c.honors_or_minor)}</span>` : ""}
            </div>
            <div class="metrics-row">
              <span class="metric-chip">CGPA: <strong class="mono">${c.cgpa.toFixed(2)}</strong></span>
              <span class="metric-chip">Live BL: <strong class="mono">${c.live_backlogs}</strong></span>
              <span class="metric-chip">Closed BL: <strong class="mono">${c.closed_backlogs}</strong></span>
              <span class="metric-chip">Projects: <strong>${c.projects.length}</strong></span>
              <span class="metric-chip">Internships: <strong>${c.internships.length}</strong></span>
            </div>
            <div style="margin-top: 0.35rem; font-size: 0.72rem; color: var(--ink-muted);" class="mono">
              Sem Trajectory: ${esc(semSpark)}
            </div>
          </div>

          <div class="score-panel">
            <div class="score-circle" style="--pct: ${c.match_score};">
              <div class="score-circle-inner">${Math.round(c.match_score)}%</div>
            </div>
            <div class="sub-scores">
              <div class="sub-bar-row">
                <div class="sub-bar-label">
                  <span>Semantic (60%)</span>
                  <span class="mono">${c.semantic_score.toFixed(1)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill-sem" style="width: ${c.semantic_score}%;"></div></div>
              </div>
              <div class="sub-bar-row">
                <div class="sub-bar-label">
                  <span>ML Merit (40%)</span>
                  <span class="mono">${c.tabular_score.toFixed(1)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill-tab" style="width: ${c.tabular_score}%;"></div></div>
              </div>
            </div>
          </div>
        </div>

        ${expHtml}

        <div class="skills-row">
          ${c.skills.map((s) => `<span class="skill-pill">${esc(s)}</span>`).join("")}
        </div>

        <div class="card-actions">
          <button class="btn-outline" type="button" data-toggle-drawer="${esc(c.student_id)}">
            Inspect Projects &amp; Internships
          </button>
          <button class="btn-shortlist ${isShortlisted ? "selected" : ""}" type="button" data-shortlist-id="${esc(c.student_id)}">
            ${isShortlisted ? "Shortlisted" : "+ Shortlist Pod ID"}
          </button>
        </div>

        <div class="drawer" id="drawer-${esc(c.student_id)}">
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
      const isOpen = drawer.classList.toggle("open");
      btn.textContent = isOpen ? "Hide Projects & Internships" : "Inspect Projects & Internships";
    });
  });

  container.querySelectorAll("[data-shortlist-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.shortlistId;
      const cand = state.lastCandidates.find((x) => x.student_id === id);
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
  if (!bar) return;
  const count = state.shortlisted.size;
  bar.style.display = count > 0 ? "flex" : "none";
  const countText = document.getElementById("shortlistCountText");
  if (countText) countText.textContent = `${count} candidate${count === 1 ? "" : "s"} shortlisted`;
}

function exportShortlist() {
  const payload = [...state.shortlisted.values()].map((c) => ({
    student_id: c.student_id,
    branch: c.branch,
    cgpa: c.cgpa,
    live_backlogs: c.live_backlogs,
    match_score: c.match_score,
    semantic_score: c.semantic_score,
    tabular_score: c.tabular_score,
    skills: c.skills,
  }));
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "pod_match_shortlist.json";
  a.click();
  URL.revokeObjectURL(url);
}

async function loadAdminAudit() {
  const res = await fetch("/api/admin/audit");
  const data = await res.json();
  state.auditData = data;

  const cohort = data.cohort;
  const kpiGrid = document.getElementById("cohortKpiGrid");
  if (kpiGrid) {
    kpiGrid.innerHTML = `
      <div class="kpi-tile"><div class="kpi-val">${cohort.total_students}</div><div class="kpi-lbl">Total Profiles</div></div>
      <div class="kpi-tile"><div class="kpi-val">${cohort.unplaced_eligible}</div><div class="kpi-lbl">Unplaced Eligible</div></div>
      <div class="kpi-tile"><div class="kpi-val">${cohort.mean_cgpa.toFixed(2)}</div><div class="kpi-lbl">Mean CGPA</div></div>
      <div class="kpi-tile"><div class="kpi-val">${cohort.zero_backlog_pct}%</div><div class="kpi-lbl">Zero Live BL</div></div>
    `;
  }

  const m = data.model_metrics || {};
  const metrics = m.metrics || {};
  const algoBadge = document.getElementById("modelAlgoBadge");
  if (algoBadge) algoBadge.textContent = m.model_type || "RandomForestClassifier";
  const modelMetricsGrid = document.getElementById("modelMetricsGrid");
  if (modelMetricsGrid) {
    modelMetricsGrid.innerHTML = `
      <div class="kpi-tile"><div class="kpi-val">${((metrics.accuracy || 0) * 100).toFixed(1)}%</div><div class="kpi-lbl">Accuracy</div></div>
      <div class="kpi-tile"><div class="kpi-val">${((metrics.precision || 0) * 100).toFixed(1)}%</div><div class="kpi-lbl">Precision</div></div>
      <div class="kpi-tile"><div class="kpi-val">${((metrics.recall || 0) * 100).toFixed(1)}%</div><div class="kpi-lbl">Recall</div></div>
      <div class="kpi-tile"><div class="kpi-val">${((metrics.f1 || 0) * 100).toFixed(1)}%</div><div class="kpi-lbl">F1 Score</div></div>
      <div class="kpi-tile"><div class="kpi-val">${((metrics.roc_auc || 0) * 100).toFixed(1)}%</div><div class="kpi-lbl">ROC-AUC</div></div>
    `;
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
            <div><strong>${esc(ds.processed_file)}</strong> (${ds.cleaned_rows.toLocaleString()} cleaned rows)</div>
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
}

function renderRosterTable() {
  if (!state.auditData) return;
  const searchInput = document.getElementById("rosterSearchInput");
  const statusFilterElem = document.getElementById("rosterStatusFilter");
  const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const statusFilter = statusFilterElem ? statusFilterElem.value : "ALL";

  const rows = (state.auditData.roster || []).filter((s) => {
    if (statusFilter !== "ALL" && s.placement_status !== statusFilter) return false;
    if (!query) return true;
    const hay = `${s.student_id} ${s.branch} ${(s.skills || []).join(" ")}`.toLowerCase();
    return hay.includes(query);
  });

  const rosterBody = document.getElementById("rosterTableBody");
  if (!rosterBody) return;
  rosterBody.innerHTML = rows
    .map(
      (s) => `
      <tr>
        <td class="mono"><strong>${esc(s.student_id)}</strong></td>
        <td>${esc(shortBranch(s.branch))}</td>
        <td class="mono">${s.cgpa.toFixed(2)}</td>
        <td class="mono">${s.live_backlogs} / ${s.closed_backlogs}</td>
        <td class="mono">${s.projects.length}P / ${s.internships.length}I</td>
        <td>${(s.skills || []).slice(0, 4).map(esc).join(", ")}</td>
        <td><span class="${s.placement_status === "Unplaced - Eligible" ? "badge-unplaced" : "badge-placed"}">${esc(s.placement_status)}</span></td>
      </tr>
    `
    )
    .join("");
}

window.addEventListener("DOMContentLoaded", () => {
  initAuth();
  initPWA();
});
