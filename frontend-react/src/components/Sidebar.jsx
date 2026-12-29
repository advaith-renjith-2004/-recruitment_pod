import { useState } from "react";
import {
  Search,
  BookmarkCheck,
  Briefcase,
  ShieldCheck,
  UserPlus,
  Table2,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Download,
  LogOut,
  UserCheck,
  Menu,
  X,
  Sun,
  Moon,
  Home,
  Users,
  ClipboardList,
  MessageSquare,
} from "lucide-react";

const SIDEBAR_PRESETS = [
  { key: "all", label: "All B.Tech" },
  { key: "embedded", label: "Embedded" },
  { key: "fullstack", label: "Full-Stack" },
  { key: "genai", label: "GenAI" },
  { key: "ev", label: "EV" },
  { key: "robotics", label: "Mech" },
  { key: "structural", label: "Civil" },
];

export function Sidebar({
  session,
  activeView,
  onSelectView,
  onNavigateShortlist,
  onNavigateAdminSection,
  shortlistCount,
  activePreset,
  applyPreset,
  minCgpa,
  setMinCgpa,
  maxBacklogs,
  setMaxBacklogs,
  topK,
  setTopK,
  branches,
  selectedBranches,
  setSelectedBranches,
  resetFilters,
  healthStatus,
  installPrompt,
  isPwaInstalled,
  onInstallClick,
  onOpenLogin,
  onSignOut,
  theme,
  onToggleTheme,
  onNavigateHome,
  onOpenChat,
  activeTaskCount = 0,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [presetsExpanded, setPresetsExpanded] = useState(true);
  const [filtersExpanded, setFiltersExpanded] = useState(true);
  const [branchPage, setBranchPage] = useState(0);

  const BRANCHES_PER_PAGE = 4;
  const totalBranchPages = Math.ceil((branches.length || 1) / BRANCHES_PER_PAGE);
  const displayedBranches = branches.slice(
    branchPage * BRANCHES_PER_PAGE,
    (branchPage + 1) * BRANCHES_PER_PAGE
  );

  const role = session?.role || "recruiter";
  const isHr = role === "hr";
  const isRecruiter = role === "recruiter";
  const isPlacementOrAdmin = role === "cgpu" || role === "admin";

  const getCompactRoleBadge = (r) => {
    if (r === "hr") return "HR Lead";
    if (r === "cgpu" || r === "placement") return "CGPU";
    if (r === "admin") return "Admin";
    return "Recruiter";
  };

  const getRoleFullLabel = (r) => {
    if (r === "hr") return "HR & Hiring Lead";
    if (r === "cgpu" || r === "placement") return "Placement Cell (CGPU)";
    if (r === "admin") return "College Admin";
    return "Company Recruiter";
  };

  const displayName =
    session?.name ||
    session?.email ||
    (role === "hr"
      ? "Company HR Lead"
      : role === "cgpu"
      ? "CGPU Coordinator"
      : role === "admin"
      ? "College Admin"
      : "Campus Recruiter");

  const initials = displayName
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "PX";

  const closeMobile = () => setMobileOpen(false);

  const handleBranchToggle = (branch) => {
    if (selectedBranches.includes(branch)) {
      setSelectedBranches(selectedBranches.filter((b) => b !== branch));
    } else {
      setSelectedBranches([...selectedBranches, branch]);
    }
  };

  const selectAllBranches = () => setSelectedBranches([...branches]);
  const clearAllBranches = () => setSelectedBranches([]);

  return (
    <>
      {/* Mobile Header */}
      <header className="mobile-header">
        <div className="mobile-header-left">
          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="icon-sm" /> : <Menu className="icon-sm" />}
          </button>
          <img src="/favicon.svg" alt="Podex PX" className="brand-emblem-sm" />
          <span className="mobile-brand-title">Podex</span>
          <span className={`role-mode-badge role-${role}`}>{getCompactRoleBadge(role)}</span>
        </div>
        <div className="mobile-header-right">
          <span className={`status-dot ${healthStatus.ok ? "online" : "offline"}`} />
        </div>
      </header>

      {/* Mobile Backdrop */}
      {mobileOpen && <div className="sidebar-backdrop" onClick={closeMobile} />}

      <aside
        className={`app-sidebar ${mobileOpen ? "open" : ""}`}
        aria-label="Primary Sidebar"
        onWheel={(e) => e.stopPropagation()}
      >
        {/* Top — Brand & Workspace */}
        <div className="sidebar-brand">
          <div className="sidebar-brand-row">
            <button
              type="button"
              className="brand-home-link"
              onClick={onNavigateHome}
              title="Return to Podex Landing Home Page"
            >
              <img src="/favicon.svg" alt="Podex PX" className="brand-emblem" />
            </button>
            <div className="sidebar-brand-text">
              <div className="brand-title-row">
                <button
                  type="button"
                  className="brand-title-btn"
                  onClick={onNavigateHome}
                  title="Return to Home Page"
                >
                  <h1 className="brand-title">Podex</h1>
                </button>
                <span className="mbcet-badge">College</span>
              </div>
              <span className={`role-mode-badge role-${role}`}>
                {getCompactRoleBadge(role)}
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable Navigation + Quick Filters */}
        <div className="sidebar-scroll-area" data-lenis-prevent>
          {/* Primary Navigation (Role-Based) */}
          <nav className="sidebar-nav-section" aria-label="Portal Navigation">
            {/* Quick Home navigation */}
            <button
              type="button"
              className="sidebar-nav-item home-nav-item"
              onClick={() => {
                onNavigateHome();
                closeMobile();
              }}
              title="View Podex Portal Home Page"
            >
              <Home className="icon-sm" />
              <span>Portal Home</span>
            </button>

            <div className="sidebar-section-label">Candidate Discovery</div>

            <button
              type="button"
              className={`sidebar-nav-item ${activeView === "recruiter" ? "active" : ""}`}
              onClick={() => {
                onSelectView("recruiter");
                closeMobile();
              }}
            >
              <Search className="icon-sm" />
              <span>Candidate Search</span>
            </button>

            <button
              type="button"
              className="sidebar-nav-item"
              onClick={() => {
                onNavigateShortlist();
                closeMobile();
              }}
            >
              <BookmarkCheck className="icon-sm" />
              <span>Shortlisted Pods</span>
              <span className={`nav-count-badge ${shortlistCount > 0 ? "has-items" : ""}`}>
                {shortlistCount}
              </span>
            </button>

            {/* Collapsible Role Presets */}
            <div className="sidebar-collapsible">
              <button
                type="button"
                className="sidebar-collapse-trigger"
                onClick={() => setPresetsExpanded((v) => !v)}
                aria-expanded={presetsExpanded}
              >
                <span className="collapse-trigger-left">
                  <Briefcase className="icon-sm" />
                  <span>Role Presets</span>
                </span>
                {presetsExpanded ? (
                  <ChevronDown className="icon-xs" />
                ) : (
                  <ChevronRight className="icon-xs" />
                )}
              </button>

              {presetsExpanded && (
                <div className="sidebar-preset-list">
                  {SIDEBAR_PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      className={`sidebar-preset-link ${
                        activeView === "recruiter" && activePreset === p.key ? "active" : ""
                      }`}
                      onClick={() => {
                        onSelectView("recruiter");
                        applyPreset(p.key);
                        closeMobile();
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* HR Campaign Management Section (Visible for HR Manager) */}
            {isHr && (
              <div className="sidebar-admin-group">
                <div className="sidebar-section-label">Recruiter Campaign</div>

                <button
                  type="button"
                  className={`sidebar-nav-item ${activeView === "hr-tasks" ? "active" : ""}`}
                  onClick={() => {
                    onSelectView("hr-tasks");
                    closeMobile();
                  }}
                >
                  <ClipboardList className="icon-sm" />
                  <span>HR Tasks &amp; Submissions</span>
                </button>

                <button
                  type="button"
                  className="sidebar-nav-item"
                  onClick={() => {
                    onOpenChat();
                    closeMobile();
                  }}
                >
                  <MessageSquare className="icon-sm text-accent" />
                  <span>Chat with Placement Cell</span>
                </button>
              </div>
            )}

            {/* Recruiter Section (Visible for Recruiter) */}
            {isRecruiter && (
              <div className="sidebar-admin-group">
                <div className="sidebar-section-label">Campaign Tasks</div>

                <button
                  type="button"
                  className="sidebar-nav-item"
                  onClick={() => {
                    onSelectView("recruiter");
                    closeMobile();
                  }}
                >
                  <ClipboardList className="icon-sm" />
                  <span>Assigned HR Tasks</span>
                  {activeTaskCount > 0 && (
                    <span className="nav-count-badge has-items">{activeTaskCount}</span>
                  )}
                </button>
              </div>
            )}

            {/* Placement Cell & Admin Navigation (Hidden for Recruiters & HR) */}
            {isPlacementOrAdmin && (
              <div className="sidebar-admin-group">
                <div className="sidebar-section-label">Placement Cell</div>

                <button
                  type="button"
                  className={`sidebar-nav-item ${activeView === "admin" ? "active" : ""}`}
                  onClick={() => {
                    onNavigateAdminSection("overview");
                    closeMobile();
                  }}
                >
                  <ShieldCheck className="icon-sm" />
                  <span>Overview &amp; Audit</span>
                </button>

                <button
                  type="button"
                  className="sidebar-nav-item"
                  onClick={() => {
                    onNavigateAdminSection("manage");
                    closeMobile();
                  }}
                >
                  <UserPlus className="icon-sm" />
                  <span>Manage Students</span>
                </button>

                <button
                  type="button"
                  className="sidebar-nav-item"
                  onClick={() => {
                    onNavigateAdminSection("roster");
                    closeMobile();
                  }}
                >
                  <Table2 className="icon-sm" />
                  <span>Student Roster</span>
                </button>

                <button
                  type="button"
                  className="sidebar-nav-item"
                  onClick={() => {
                    onOpenChat();
                    closeMobile();
                  }}
                >
                  <MessageSquare className="icon-sm text-accent" />
                  <span>Chat with HR Managers</span>
                </button>
              </div>
            )}
          </nav>

          {/* Middle — Collapsible Quick Filters (Candidate Search only) */}
          {activeView === "recruiter" && (
            <div className="sidebar-filters-section">
              <div className="sidebar-filters-header">
                <button
                  type="button"
                  className="sidebar-collapse-trigger"
                  onClick={() => setFiltersExpanded((v) => !v)}
                  aria-expanded={filtersExpanded}
                >
                  <span className="collapse-trigger-left">
                    <SlidersHorizontal className="icon-sm" />
                    <span>Quick Filters</span>
                  </span>
                  {filtersExpanded ? (
                    <ChevronDown className="icon-xs" />
                  ) : (
                    <ChevronRight className="icon-xs" />
                  )}
                </button>
                <button
                  type="button"
                  className="btn-reset-mini"
                  onClick={resetFilters}
                  title="Reset all filters"
                >
                  <RotateCcw className="icon-xs" />
                </button>
              </div>

              {filtersExpanded && (
                <div className="sidebar-filters-body">
                  {/* Min CGPA Slider */}
                  <div className="filter-group">
                    <div className="filter-label-row">
                      <label>Min CGPA</label>
                      <span className="filter-val mono">{Number(minCgpa).toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0.0"
                      max="10.0"
                      step="0.25"
                      value={minCgpa}
                      onChange={(e) => setMinCgpa(parseFloat(e.target.value))}
                      className="range-input"
                    />
                  </div>

                  {/* Live Backlogs Segmented Toggle */}
                  <div className="filter-group">
                    <label className="filter-label">Live Backlogs</label>
                    <div className="segmented-control">
                      {[
                        { label: "0", val: 0 },
                        { label: "≤1", val: 1 },
                        { label: "≤2", val: 2 },
                        { label: "All", val: 10 },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          className={`segmented-btn ${maxBacklogs === opt.val ? "active" : ""}`}
                          onClick={() => setMaxBacklogs(opt.val)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Candidate Limit (Top-K) */}
                  <div className="filter-group">
                    <label className="filter-label">Limit (Top-K)</label>
                    <div className="segmented-control">
                      {[
                        { label: "All", val: 0 },
                        { label: "5", val: 5 },
                        { label: "10", val: 10 },
                        { label: "25", val: 25 },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          className={`segmented-btn ${topK === opt.val ? "active" : ""}`}
                          onClick={() => setTopK(opt.val)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Branch Checkboxes with Auto-Pagination */}
                  <div className="filter-group">
                    <div className="filter-label-row">
                      <label>
                        Branches ({selectedBranches.length}/{branches.length})
                      </label>
                      <div className="branch-toggle-actions">
                        <button type="button" className="btn-link" onClick={selectAllBranches}>
                          All
                        </button>
                        <span>&bull;</span>
                        <button type="button" className="btn-link" onClick={clearAllBranches}>
                          Reset
                        </button>
                      </div>
                    </div>
                    <div className="branch-checkboxes sidebar-branch-list">
                      {displayedBranches.map((b) => {
                        const shortName = b.replace("B.Tech - ", "");
                        const isChecked = selectedBranches.includes(b);
                        return (
                          <label key={b} className="checkbox-row">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleBranchToggle(b)}
                            />
                            <span>{shortName}</span>
                          </label>
                        );
                      })}
                    </div>
                    {totalBranchPages > 1 && (
                      <div className="sidebar-pagination-row">
                        <span className="pagination-text mono">
                          Branches {branchPage + 1}/{totalBranchPages}
                        </span>
                        <div className="pagination-btn-group">
                          <button
                            type="button"
                            className="btn-page-nav"
                            disabled={branchPage === 0}
                            onClick={() => setBranchPage((p) => Math.max(0, p - 1))}
                            title="Previous branch page"
                          >
                            <ChevronLeft className="icon-xs" />
                          </button>
                          <button
                            type="button"
                            className="btn-page-nav"
                            disabled={branchPage >= totalBranchPages - 1}
                            onClick={() => setBranchPage((p) => Math.min(totalBranchPages - 1, p + 1))}
                            title="Next branch page"
                          >
                            <ChevronRight className="icon-xs" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom — Status, PWA & Profile */}
        <div className="sidebar-footer">
          <div className="sidebar-engine-status" title="Backend AI & Matcher Health">
            <span className={`status-dot ${healthStatus.ok ? "online" : "offline"}`} />
            <span className="engine-status-text">{healthStatus.label}</span>
          </div>

          {!isPwaInstalled && (
            <button
              type="button"
              className="btn-install-sidebar"
              onClick={onInstallClick}
              title={installPrompt ? "Install Podex App" : "How to install Podex PWA"}
            >
              <Download className="icon-xs" />
              <span>Install Podex App</span>
            </button>
          )}

          <div className="sidebar-profile-card">
            <div className="profile-avatar">{initials}</div>
            <div className="profile-meta">
              <div className="profile-name" title={displayName}>
                {displayName}
              </div>
              <div className="profile-role">{getRoleFullLabel(role)}</div>
            </div>
            <div className="profile-card-actions">
              <button
                type="button"
                className="btn-profile-icon"
                onClick={onToggleTheme}
                title={theme === "dark" ? "Switch to Light Theme" : "Switch to Black & Dark Theme"}
              >
                {theme === "dark" ? <Sun className="icon-xs" /> : <Moon className="icon-xs" />}
              </button>
              <button
                type="button"
                className="btn-profile-icon"
                onClick={onOpenLogin}
                title="Switch Role"
              >
                <UserCheck className="icon-xs" />
              </button>
              <button
                type="button"
                className="btn-profile-icon danger"
                onClick={onSignOut}
                title="Sign Out"
              >
                <LogOut className="icon-xs" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
