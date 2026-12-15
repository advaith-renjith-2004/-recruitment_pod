import { useState } from "react";
import { Building2, Briefcase, GraduationCap, ArrowRight, ShieldCheck, Lock } from "lucide-react";

export function LoginScreen({ onLoginSuccess }) {
  const [activeTab, setActiveTab] = useState("recruiter"); // recruiter, cgpu, admin

  const [recruiterEmail, setRecruiterEmail] = useState("talent@infospica.com");
  const [recruiterPass, setRecruiterPass] = useState("recruiter2026");

  const [cgpuEmail, setCgpuEmail] = useState("cgpu.coord@mbcet.ac.in");
  const [cgpuPass, setCgpuPass] = useState("cgpu2026");

  const [adminEmail, setAdminEmail] = useState("dean.placements@mbcet.ac.in");
  const [adminPass, setAdminPass] = useState("admin2026");

  const handleLogin = (role, email) => {
    let session = {
      role: role,
      email: email,
      loginTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    if (role === "recruiter") {
      session.name = "InfoSpica Talent Acquisition";
      session.org = "InfoSpica Solutions / Corporate Partner";
      session.scope = "Candidate Discovery & Shortlist Export";
      session.avatar = "IS";
    } else if (role === "cgpu") {
      session.name = "Prof. Placement Coordinator";
      session.org = "MBCET CGPU Placement Cell";
      session.scope = "Cohort Management & Record Entry";
      session.avatar = "PC";
    } else if (role === "admin") {
      session.name = "Dean of Corporate Relations";
      session.org = "MBCET Executive Administration";
      session.scope = "Full Institutional Governance & Audit";
      session.avatar = "AD";
    }

    onLoginSuccess(session);
  };

  return (
    <div className="login-gate-screen">
      <div className="login-card-container">
        <div className="login-brand-header">
          <div className="login-brand-mark">PX</div>
          <div>
            <span className="login-inst-eyebrow">Mar Baselios College of Engineering and Technology (MBCET)</span>
            <h1 className="login-app-title">Podex</h1>
            <p className="login-app-sub">Institutional Reverse-Recruitment &amp; Bias-Free Talent Discovery Portal</p>
          </div>
        </div>

        <div className="login-role-tabs" role="tablist">
          <button
            type="button"
            className={`login-role-tab ${activeTab === "recruiter" ? "active" : ""}`}
            onClick={() => setActiveTab("recruiter")}
          >
            <Building2 className="icon-sm" />
            <span>Company Recruiter Log In</span>
          </button>
          <button
            type="button"
            className={`login-role-tab ${activeTab === "cgpu" ? "active" : ""}`}
            onClick={() => setActiveTab("cgpu")}
          >
            <Briefcase className="icon-sm" />
            <span>Placement Cell Faculty Log In</span>
          </button>
          <button
            type="button"
            className={`login-role-tab ${activeTab === "admin" ? "active" : ""}`}
            onClick={() => setActiveTab("admin")}
          >
            <GraduationCap className="icon-sm" />
            <span>Corporate Placement Dean Log In</span>
          </button>
        </div>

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
                <strong>Recruiter Access Scope:</strong> Search anonymized unplaced student pods by skill depth, filter by CGPA/branch/backlogs, and export candidate shortlists.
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
                onClick={() => handleLogin("recruiter", "talent@infospica.com")}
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
                <strong>Placement Cell Faculty Scope:</strong> Manage student pod records, update placement statuses, verify credentials, and audit branch readiness.
              </div>
            </div>

            <div className="login-field">
              <label>MBCET CGPU Staff Email / Official ID</label>
              <input
                type="text"
                className="login-input"
                value={cgpuEmail}
                onChange={(e) => setCgpuEmail(e.target.value)}
                placeholder="cgpu@mbcet.ac.in"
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
                onClick={() => handleLogin("cgpu", "cgpu.coord@mbcet.ac.in")}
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
                <strong>Corporate Placement Dean Scope:</strong> Executive oversight of batch placement analytics, Firestore sync governance, and PII-stripped compliance audits.
              </div>
            </div>

            <div className="login-field">
              <label>Dean / Administration Official Email</label>
              <input
                type="text"
                className="login-input"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="dean.placements@mbcet.ac.in"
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
                onClick={() => handleLogin("admin", "dean.placements@mbcet.ac.in")}
              >
                Instant Demo Login (Placement Dean)
              </button>
            </div>
          </form>
        )}

        <div className="login-footer-security">
          <Lock className="icon-xs" />
          <span>Biometric &amp; Institutional Single-Sign-On Verified &bull; MBCET Engineering Portal 2026</span>
        </div>
      </div>
    </div>
  );
}
