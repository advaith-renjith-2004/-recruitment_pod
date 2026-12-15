import { useState } from "react";
import { ScrollAwareHeader } from "./ScrollMotionPrimitives";
import { Sparkles, Download, ShieldCheck, UserCheck, Briefcase, GraduationCap, Building2, LogOut, SlidersHorizontal } from "lucide-react";

export function Navbar({
  activeRole,
  setActiveRole,
  activeView,
  setActiveView,
  engineStatus,
  installPrompt,
  onInstallClick,
  onOpenLogin,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const getRoleIcon = (role) => {
    switch (role) {
      case "recruiter":
        return <Building2 className="icon-sm" />;
      case "cgpu":
        return <Briefcase className="icon-sm" />;
      case "admin":
        return <GraduationCap className="icon-sm" />;
      default:
        return <UserCheck className="icon-sm" />;
    }
  };

  const getRoleLabel = (role) => {
    switch (role) {
      case "recruiter":
        return "Company Recruiter";
      case "cgpu":
        return "Placement Cell (CGPU)";
      case "admin":
        return "College Admin";
      default:
        return "Guest User";
    }
  };

  return (
    <ScrollAwareHeader>
      <div className="topbar-inner">
        <div className="brand-group">
          <div className="brand-mark">
            <span>PX</span>
          </div>
          <div>
            <div className="brand-title-row">
              <h1 className="brand-title">Podex</h1>
              <span className="mbcet-badge">MBCET Pod.ai</span>
            </div>
            <p className="brand-sub">Institutional Placement &amp; Candidate Discovery Engine</p>
          </div>
        </div>

        <div className="view-tabs">
          <button
            type="button"
            className={`view-tab ${activeView === "recruiter" ? "active" : ""}`}
            onClick={() => setActiveView("recruiter")}
          >
            <SlidersHorizontal className="icon-sm" />
            <span>Recruiter Discovery</span>
          </button>
          <button
            type="button"
            className={`view-tab ${activeView === "admin" ? "active" : ""}`}
            onClick={() => {
              if (activeRole === "guest") {
                onOpenLogin();
              } else {
                setActiveView("admin");
              }
            }}
          >
            <ShieldCheck className="icon-sm" />
            <span>Placement Cell Audit &amp; Admin</span>
          </button>
        </div>

        <div className="topbar-actions">
          <div className="status-pill" title="Backend Matcher Engine Status">
            <span className="status-dot" />
            <Sparkles className="icon-xs" />
            <span>{engineStatus}</span>
          </div>

          {installPrompt && (
            <button type="button" className="btn-install" onClick={onInstallClick}>
              <Download className="icon-xs" />
              <span>Install App</span>
            </button>
          )}

          <div className="profile-chip-wrapper">
            <button
              type="button"
              className="profile-chip"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {getRoleIcon(activeRole)}
              <span className="role-text">{getRoleLabel(activeRole)}</span>
            </button>

            {menuOpen && (
              <div className="profile-popover">
                <div className="profile-popover-header">
                  <div className="popover-user-name">Active Session</div>
                  <div className="popover-user-role">{getRoleLabel(activeRole)}</div>
                  <div className="popover-inst">Mar Baselios College of Engineering &amp; Tech</div>
                </div>
                <div className="profile-popover-menu">
                  <button
                    type="button"
                    className="popover-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenLogin();
                    }}
                  >
                    <UserCheck className="icon-sm" />
                    <span>Switch Role / Re-login</span>
                  </button>
                  {activeRole !== "guest" && (
                    <button
                      type="button"
                      className="popover-item text-danger"
                      onClick={() => {
                        setActiveRole("guest");
                        setMenuOpen(false);
                      }}
                    >
                      <LogOut className="icon-sm" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </ScrollAwareHeader>
  );
}
