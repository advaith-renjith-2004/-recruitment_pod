import { useEffect, useRef, useState } from "react";
import {
  Users,
  Building2,
  Briefcase,
  GraduationCap,
  X,
  Check,
  Lock,
  AlertCircle,
  ArrowRight,
  LogIn,
  UserPlus,
} from "lucide-react";
import { apiFetch, setAuthToken } from "../utils/api";

const ROLES = [
  {
    id: "hr",
    title: "HR Lead / Manager",
    desc: "Assign recruitment tasks to recruiters, review candidate shortlists & chat with Placement Cell.",
    icon: Users,
    badge: "HR Manager",
    placeholder: "hr.lead@company.com",
  },
  {
    id: "recruiter",
    title: "Company Recruiter",
    desc: "Access candidate discovery, AI search, eligibility filters & submit shortlists to HR.",
    icon: Building2,
    badge: "Talent Partner",
    placeholder: "talent@company.com",
  },
  {
    id: "cgpu",
    title: "Placement Cell (CGPU)",
    desc: "Manage student pod records, verify academic credentials, view audit metrics & chat with HR.",
    icon: Briefcase,
    badge: "Faculty / CGPU",
    placeholder: "cgpu.coord@college.edu",
  },
  {
    id: "admin",
    title: "College Administration",
    desc: "Full administrative access to pod rosters, student creation, Firestore sync & governance.",
    icon: GraduationCap,
    badge: "Institutional Admin",
    placeholder: "dean.placements@college.edu",
  },
];

export function LoginModal({ isOpen, onClose, activeRole, onAuthenticated }) {
  const [authMode, setAuthMode] = useState("signin");
  const [selectedRole, setSelectedRole] = useState(activeRole === "guest" ? "hr" : activeRole || "hr");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const emailInputRef = useRef(null);
  const companyInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg("");
      setPassword("");
      setRegPassword("");
      setRegConfirmPassword("");
      if (activeRole && activeRole !== "guest") {
        setSelectedRole(activeRole);
      }
    }
  }, [isOpen, activeRole]);

  if (!isOpen) return null;

  const activeRoleObj = ROLES.find((r) => r.id === selectedRole) || ROLES[0];

  const handleRoleCardClick = (roleId) => {
    setSelectedRole(roleId);
    setAuthMode("signin");
    setErrorMsg("");
    setPassword("");
    setTimeout(() => {
      emailInputRef.current?.focus();
    }, 20);
  };

  const handleSignInSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          expected_role: selectedRole,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data.detail || `Invalid credentials for the selected role (HTTP ${res.status}).`
        );
        return;
      }
      setAuthToken(data.token);
      setPassword("");
      onAuthenticated({
        ...data.user,
        loginTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
      onClose();
    } catch {
      setErrorMsg("Unable to reach authentication server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (companyName.trim().length < 2) {
      setErrorMsg("Company name must be at least 2 characters.");
      return;
    }
    if (!regEmail.includes("@")) {
      setErrorMsg("Please enter a valid corporate work email.");
      return;
    }
    if (regPassword.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch("/api/auth/register-company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: companyName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          confirm_password: regConfirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data.detail || `Failed to create company account (HTTP ${res.status}).`
        );
        return;
      }
      setAuthToken(data.token);
      setRegPassword("");
      setRegConfirmPassword("");
      onAuthenticated({
        ...data.user,
        loginTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
      onClose();
    } catch {
      setErrorMsg("Unable to reach registration server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Switch Account or Register Company</h3>
            <p className="modal-sub">Credential-verified 4-role portal access &amp; tenant isolation</p>
          </div>
          <button type="button" className="btn-close" onClick={onClose}>
            <X className="icon-sm" />
          </button>
        </div>

        <div className="login-mode-switch modal-mode-switch" role="tablist">
          <button
            type="button"
            className={`login-mode-btn ${authMode === "signin" ? "active" : ""}`}
            onClick={() => {
              setAuthMode("signin");
              setErrorMsg("");
              setTimeout(() => emailInputRef.current?.focus(), 20);
            }}
          >
            <LogIn className="icon-xs" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            className={`login-mode-btn ${authMode === "register" ? "active" : ""}`}
            onClick={() => {
              setAuthMode("register");
              setErrorMsg("");
              setTimeout(() => companyInputRef.current?.focus(), 20);
            }}
          >
            <UserPlus className="icon-xs" />
            <span>Create Company Account</span>
          </button>
        </div>

        {authMode === "signin" ? (
          <form onSubmit={handleSignInSubmit}>
            <div className="role-grid four-cols">
              {ROLES.map((r) => {
                const Icon = r.icon;
                const isSelected = selectedRole === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className={`role-option-card ${isSelected ? "selected" : ""}`}
                    onClick={() => handleRoleCardClick(r.id)}
                  >
                    <div className="role-option-top">
                      <div className="role-icon-box">
                        <Icon className="icon-md" />
                      </div>
                      <span className="role-badge">{r.badge}</span>
                      {isSelected && <Check className="icon-sm selected-check" />}
                    </div>
                    <h4 className="role-option-title">{r.title}</h4>
                    <p className="role-option-desc">{r.desc}</p>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="feedback-alert error" style={{ marginTop: "0.9rem" }} role="alert">
                <AlertCircle className="icon-sm" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="modal-auth-fields">
              <div className="login-field">
                <label htmlFor="modal-email-input">{activeRoleObj.title} Email / ID</label>
                <input
                  id="modal-email-input"
                  ref={emailInputRef}
                  type="text"
                  className="login-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={activeRoleObj.placeholder}
                  autoComplete="username"
                  required
                />
              </div>
              <div className="login-field">
                <label htmlFor="modal-password-input">Password</label>
                <input
                  id="modal-password-input"
                  type="password"
                  className="login-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <div className="modal-footer">
              <div className="demo-notice">
                <Lock className="icon-xs" />
                <span>Switching accounts clears active shortlist &amp; workspace state</span>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  <span>{submitting ? "Verifying..." : `Sign In as ${activeRoleObj.title}`}</span>
                  <ArrowRight className="icon-xs" />
                </button>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="task-form">
            {errorMsg && (
              <div className="feedback-alert error" role="alert">
                <AlertCircle className="icon-sm" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="login-field-grid">
              <div className="login-field">
                <label htmlFor="modal-reg-company">Company Name</label>
                <input
                  id="modal-reg-company"
                  ref={companyInputRef}
                  type="text"
                  className="login-input"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Acme Cloud Systems"
                  required
                />
              </div>
              <div className="login-field">
                <label htmlFor="modal-reg-email">Work Email / User ID</label>
                <input
                  id="modal-reg-email"
                  type="email"
                  className="login-input"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="recruiter@yourcompany.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="login-field-grid">
              <div className="login-field">
                <label htmlFor="modal-reg-pass">Password (min 8 chars)</label>
                <input
                  id="modal-reg-pass"
                  type="password"
                  className="login-input"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
              <div className="login-field">
                <label htmlFor="modal-reg-confirm">Confirm Password</label>
                <input
                  id="modal-reg-confirm"
                  type="password"
                  className="login-input"
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
            </div>

            <div className="modal-footer">
              <div className="demo-notice">
                <Lock className="icon-xs" />
                <span>Creates an isolated Recruiter workspace scoped to your company</span>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  <span>{submitting ? "Creating..." : "Create Company Account"}</span>
                  <ArrowRight className="icon-xs" />
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
