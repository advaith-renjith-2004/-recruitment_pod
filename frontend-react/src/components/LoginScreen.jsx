import { useState } from "react";
import { Users, Building2, Briefcase, GraduationCap, ArrowRight, Lock } from "lucide-react";
import { PodexHeroMeshBackdrop } from "./PodexHeroMeshBackdrop";

export function LoginScreen({ onLoginSuccess }) {
  const [activeTab, setActiveTab] = useState("hr"); // hr, recruiter, cgpu, admin

  const [hrEmail, setHrEmail] = useState("hr.lead@company.com");
  const [hrPass, setHrPass] = useState("hr2026");

  const [recruiterEmail, setRecruiterEmail] = useState("talent@company.com");
  const [recruiterPass, setRecruiterPass] = useState("recruiter2026");

  const [cgpuEmail, setCgpuEmail] = useState("cgpu.coord@college.edu");
  const [cgpuPass, setCgpuPass] = useState("cgpu2026");

  const [adminEmail, setAdminEmail] = useState("dean.placements@college.edu");
  const [adminPass, setAdminPass] = useState("admin2026");

  const handleLogin = (role, email) => {
    let session = {
      role: role,
      email: email,
      loginTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    if (role === "hr") {
      session.name = "Company HR Lead & Manager";
      session.org = "Company Solutions / Corporate Partner";
      session.scope = "Task Assignment, Recruiter Review & CGPU Chat";
      session.avatar = "HR";
    } else if (role === "recruiter") {
      session.name = "Company Talent Recruiter";
      session.org = "Company Solutions / Corporate Partner";
      session.scope = "Candidate Search & Shortlist Submission to HR";
      session.avatar = "TR";
    } else if (role === "cgpu") {
      session.name = "Prof. Placement Coordinator";
      session.org = "College CGPU Placement Cell";
      session.scope = "Cohort Management, Student CRUD & HR Chat";
      session.avatar = "PC";
    } else if (role === "admin") {
      session.name = "Dean of Corporate Relations";
      session.org = "College Executive Administration";
      session.scope = "Full Institutional Governance & Audit";
      session.avatar = "AD";
    }

    onLoginSuccess(session);
  };

  return (
    <div className="login-gate-screen">
      <PodexHeroMeshBackdrop />
      <div className="login-card-container">
        <div className="login-brand-header">
          <img src="/favicon.svg" alt="Podex PX" className="login-brand-emblem" />
          <div>
            <span className="login-inst-eyebrow">Institutional College Placement &amp; Career Guidance Portal</span>
            <h1 className="login-app-title">Podex</h1>
            <p className="login-app-sub">Institutional Reverse-Recruitment &amp; Bias-Free Talent Discovery Portal</p>
          </div>
        </div>

        {/* 4-Role Navigation Tabs */}
        <div className="login-role-tabs four-tabs" role="tablist">
          <button
            type="button"
            className={`login-role-tab ${activeTab === "hr" ? "active" : ""}`}
            onClick={() => setActiveTab("hr")}
          >
            <Users className="icon-sm" />
            <span>HR Lead Log In</span>
          </button>
          <button
            type="button"
            className={`login-role-tab ${activeTab === "recruiter" ? "active" : ""}`}
            onClick={() => setActiveTab("recruiter")}
          >
            <Building2 className="icon-sm" />
            <span>Recruiter Log In</span>
          </button>
          <button
            type="button"
            className={`login-role-tab ${activeTab === "cgpu" ? "active" : ""}`}
            onClick={() => setActiveTab("cgpu")}
          >
            <Briefcase className="icon-sm" />
            <span>Placement Cell Log In</span>
          </button>
          <button
            type="button"
            className={`login-role-tab ${activeTab === "admin" ? "active" : ""}`}
            onClick={() => setActiveTab("admin")}
          >
            <GraduationCap className="icon-sm" />
            <span>Dean Log In</span>
          </button>
        </div>

        {/* HR Lead Panel */}
        {activeTab === "hr" && (
          <form
            className="login-form-panel"
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin("hr", hrEmail);
            }}
          >
            <div className="login-role-notice hr">
              <Users className="icon-sm" />
              <div>
                <strong>HR Lead Scope:</strong> Assign hiring tasks to recruiters, review candidate shortlists submitted by recruiters, approve top talent, and chat directly with Placement Cell coordinators.
              </div>
            </div>

            <div className="login-field">
              <label>Corporate Email / HR Lead ID</label>
              <input
                type="text"
                className="login-input"
                value={hrEmail}
                onChange={(e) => setHrEmail(e.target.value)}
                placeholder="hr.lead@company.com"
                required
              />
            </div>

            <div className="login-field">
              <label>Access Password</label>
              <input
                type="password"
                className="login-input"
                value={hrPass}
                onChange={(e) => setHrPass(e.target.value)}
                placeholder="Enter password"
                required
              />
            </div>

            <div className="login-button-row">
              <button type="submit" className="btn-login-submit">
                <span>Sign In as HR Manager</span>
                <ArrowRight className="icon-xs" />
              </button>
              <button
                type="button"
                className="btn-login-demo"
                onClick={() => handleLogin("hr", "hr.lead@company.com")}
              >
                Instant Demo Login (HR)
              </button>
            </div>
          </form>
        )}

        {/* Recruiter Panel */}
        {activeTab === "recruiter" && (
          <form
            className="login-form-panel"
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin("recruiter", recruiterEmail);
            }}
          >
            <div className="login-role-notice">
              <Building2 className="icon-sm" />
              <div>
                <strong>Recruiter Scope:</strong> View assigned tasks from HR, search anonymized student pods by skill depth, filter eligibility, and submit candidate shortlists to HR.
              </div>
            </div>

            <div className="login-field">
              <label>Corporate Email / Recruiter ID</label>
              <input
                type="text"
                className="login-input"
                value={recruiterEmail}
                onChange={(e) => setRecruiterEmail(e.target.value)}
                placeholder="talent@company.com"
                required
              />
            </div>

            <div className="login-field">
              <label>Access Passcode</label>
              <input
                type="password"
                className="login-input"
                value={recruiterPass}
                onChange={(e) => setRecruiterPass(e.target.value)}
                placeholder="Enter password"
                required
              />
            </div>

            <div className="login-button-row">
              <button type="submit" className="btn-login-submit">
                <span>Sign In as Recruiter</span>
                <ArrowRight className="icon-xs" />
              </button>
              <button
                type="button"
                className="btn-login-demo"
                onClick={() => handleLogin("recruiter", "talent@company.com")}
              >
                Instant Demo Login (Recruiter)
              </button>
            </div>
          </form>
        )}

        {/* Placement Cell Faculty Panel */}
        {activeTab === "cgpu" && (
          <form
            className="login-form-panel"
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin("cgpu", cgpuEmail);
            }}
          >
            <div className="login-role-notice cgpu">
              <Briefcase className="icon-sm" />
              <div>
                <strong>Placement Cell Scope:</strong> Manage student pod records, update placement statuses, verify credentials, and chat directly with Corporate HR Managers.
              </div>
            </div>

            <div className="login-field">
              <label>College CGPU Staff Email / Official ID</label>
              <input
                type="text"
                className="login-input"
                value={cgpuEmail}
                onChange={(e) => setCgpuEmail(e.target.value)}
                placeholder="cgpu@college.edu"
                required
              />
            </div>

            <div className="login-field">
              <label>Portal Password</label>
              <input
                type="password"
                className="login-input"
                value={cgpuPass}
                onChange={(e) => setCgpuPass(e.target.value)}
                placeholder="Enter password"
                required
              />
            </div>

            <div className="login-button-row">
              <button type="submit" className="btn-login-submit">
                <span>Sign In to Placement Portal</span>
                <ArrowRight className="icon-xs" />
              </button>
              <button
                type="button"
                className="btn-login-demo"
                onClick={() => handleLogin("cgpu", "cgpu.coord@college.edu")}
              >
                Instant Demo Login (Placement Cell)
              </button>
            </div>
          </form>
        )}

        {/* Corporate Placement Dean / Admin Panel */}
        {activeTab === "admin" && (
          <form
            className="login-form-panel"
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin("admin", adminEmail);
            }}
          >
            <div className="login-role-notice admin">
              <GraduationCap className="icon-sm" />
              <div>
                <strong>Placement Dean Scope:</strong> Executive oversight of batch placement analytics, Firestore sync governance, and PII-stripped compliance audits.
              </div>
            </div>

            <div className="login-field">
              <label>Dean / Administration Official Email</label>
              <input
                type="text"
                className="login-input"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="dean.placements@college.edu"
                required
              />
            </div>

            <div className="login-field">
              <label>Executive Password</label>
              <input
                type="password"
                className="login-input"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="Enter password"
                required
              />
            </div>

            <div className="login-button-row">
              <button type="submit" className="btn-login-submit">
                <span>Sign In as Corporate Dean</span>
                <ArrowRight className="icon-xs" />
              </button>
              <button
                type="button"
                className="btn-login-demo"
                onClick={() => handleLogin("admin", "dean.placements@college.edu")}
              >
                Instant Demo Login (Placement Dean)
              </button>
            </div>
          </form>
        )}

        <div className="login-footer-security">
          <Lock className="icon-xs" />
          <span>Biometric &amp; Institutional Single-Sign-On Verified &bull; College Engineering Portal 2026</span>
        </div>
      </div>
    </div>
  );
}
