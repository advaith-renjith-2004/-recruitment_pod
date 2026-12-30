import { useEffect, useRef, useState } from "react";
import {
  Users,
  Building2,
  Briefcase,
  GraduationCap,
  ArrowRight,
  Lock,
  AlertCircle,
  UserPlus,
  LogIn,
} from "lucide-react";
import { PodexHeroMeshBackdrop } from "./PodexHeroMeshBackdrop";
import { apiFetch, setAuthToken } from "../utils/api";

const ROLE_META = {
  hr: {
    tabLabel: "HR Lead Log In",
    submitLabel: "Sign In as HR Manager",
    emailLabel: "Corporate Email / HR Lead ID",
    emailPlaceholder: "hr.lead@company.com",
    passwordLabel: "Access Password",
    noticeClass: "hr",
    scopeTitle: "HR Lead Scope:",
    scopeDesc:
      "Assign hiring tasks to recruiters, review candidate shortlists submitted by recruiters, approve top talent, and chat directly with Placement Cell coordinators.",
    icon: Users,
  },
  recruiter: {
    tabLabel: "Recruiter Log In",
    submitLabel: "Sign In as Recruiter",
    emailLabel: "Corporate Email / Recruiter ID",
    emailPlaceholder: "talent@company.com",
    passwordLabel: "Access Password",
    noticeClass: "",
    scopeTitle: "Recruiter Scope:",
    scopeDesc:
      "View assigned tasks from HR, search anonymized student pods by skill depth, filter eligibility, and submit candidate shortlists to HR.",
    icon: Building2,
  },
  cgpu: {
    tabLabel: "Placement Cell Log In",
    submitLabel: "Sign In to Placement Portal",
    emailLabel: "College CGPU Staff Email / Official ID",
    emailPlaceholder: "cgpu.coord@college.edu",
    passwordLabel: "Portal Password",
    noticeClass: "cgpu",
    scopeTitle: "Placement Cell Scope:",
    scopeDesc:
      "Manage student pod records, update placement statuses, verify credentials, and chat directly with Corporate HR Managers.",
    icon: Briefcase,
  },
  admin: {
    tabLabel: "Dean Log In",
    submitLabel: "Sign In as Corporate Dean",
    emailLabel: "Dean / Administration Official Email",
    emailPlaceholder: "dean.placements@college.edu",
    passwordLabel: "Executive Password",
    noticeClass: "admin",
    scopeTitle: "Placement Dean Scope:",
    scopeDesc:
      "Executive oversight of batch placement analytics, Firestore sync governance, and PII-stripped compliance audits.",
    icon: GraduationCap,
  },
};

export function LoginScreen({
  onLoginSuccess,
  initialRole = "hr",
  initialMode = "signin",
}) {
  const [authMode, setAuthMode] = useState(initialMode); // "signin" | "register"
  const [activeTab, setActiveTab] = useState(initialRole || "hr");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Create Company Account state
  const [companyName, setCompanyName] = useState("");
  const [fullName, setFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");

  const emailInputRef = useRef(null);
  const companyInputRef = useRef(null);

  useEffect(() => {
    if (initialRole && ROLE_META[initialRole]) {
      setActiveTab(initialRole);
    }
  }, [initialRole]);

  useEffect(() => {
    if (initialMode === "register" || initialMode === "signin") {
      setAuthMode(initialMode);
    }
  }, [initialMode]);

  const handleSelectRoleTab = (roleKey) => {
    setActiveTab(roleKey);
    setAuthMode("signin");
    setPassword("");
    setErrorMsg("");
    setTimeout(() => {
      emailInputRef.current?.focus();
    }, 20);
  };

  const handleSwitchMode = (mode) => {
    setAuthMode(mode);
    setErrorMsg("");
    setTimeout(() => {
      if (mode === "register") {
        companyInputRef.current?.focus();
      } else {
        emailInputRef.current?.focus();
      }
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
          expected_role: activeTab,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data.detail || `Authentication failed (HTTP ${res.status}). Ensure backend server is running.`
        );
        return;
      }
      setAuthToken(data.token);
      setPassword("");
      onLoginSuccess({
        ...data.user,
        loginTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    } catch {
      setErrorMsg("Unable to reach authentication server. Please try again.");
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
    if (regEmail.trim().length < 3 || !regEmail.includes("@")) {
      setErrorMsg("Please enter a valid corporate work email address.");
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
          full_name: fullName.trim() || undefined,
          password: regPassword,
          confirm_password: regConfirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data.detail || `Could not create company account (HTTP ${res.status}). Ensure backend server is running.`
        );
        return;
      }
      setAuthToken(data.token);
      setRegPassword("");
      setRegConfirmPassword("");
      onLoginSuccess({
        ...data.user,
        loginTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    } catch {
      setErrorMsg("Unable to reach registration server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeMeta = ROLE_META[activeTab] || ROLE_META.hr;
  const ActiveIcon = activeMeta.icon;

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

        {/* Mode Switch: Sign In vs Create Company Account */}
        <div className="login-mode-switch" role="tablist" aria-label="Authentication Mode">
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "signin"}
            className={`login-mode-btn ${authMode === "signin" ? "active" : ""}`}
            onClick={() => handleSwitchMode("signin")}
          >
            <LogIn className="icon-xs" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "register"}
            className={`login-mode-btn ${authMode === "register" ? "active" : ""}`}
            onClick={() => handleSwitchMode("register")}
          >
            <UserPlus className="icon-xs" />
            <span>Create Company Account</span>
          </button>
        </div>

        {authMode === "signin" ? (
          <>
            {/* 4-Role Navigation Tabs */}
            <div className="login-role-tabs four-tabs" role="tablist" aria-label="Select Role">
              {Object.entries(ROLE_META).map(([roleKey, meta]) => {
                const TabIcon = meta.icon;
                return (
                  <button
                    key={roleKey}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === roleKey}
                    className={`login-role-tab ${activeTab === roleKey ? "active" : ""}`}
                    onClick={() => handleSelectRoleTab(roleKey)}
                  >
                    <TabIcon className="icon-sm" />
                    <span>{meta.tabLabel}</span>
                  </button>
                );
              })}
            </div>

            <form className="login-form-panel" onSubmit={handleSignInSubmit}>
              <div className={`login-role-notice ${activeMeta.noticeClass}`}>
                <ActiveIcon className="icon-sm" />
                <div>
                  <strong>{activeMeta.scopeTitle}</strong> {activeMeta.scopeDesc}
                </div>
              </div>

              {errorMsg && (
                <div className="feedback-alert error" role="alert">
                  <AlertCircle className="icon-sm" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="login-field">
                <label htmlFor="login-email-input">{activeMeta.emailLabel}</label>
                <input
                  id="login-email-input"
                  ref={emailInputRef}
                  type="text"
                  className="login-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={activeMeta.emailPlaceholder}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="login-password-input">{activeMeta.passwordLabel}</label>
                <input
                  id="login-password-input"
                  type="password"
                  className="login-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
              </div>

              <div className="login-button-row">
                <button type="submit" className="btn-login-submit" disabled={submitting}>
                  <span>{submitting ? "Verifying Credentials..." : activeMeta.submitLabel}</span>
                  <ArrowRight className="icon-xs" />
                </button>
              </div>
            </form>
          </>
        ) : (
          <form className="login-form-panel" onSubmit={handleRegisterSubmit}>
            <div className="login-role-notice">
              <Building2 className="icon-sm" />
              <div>
                <strong>New Company Recruiter Workspace:</strong> Register your company to get an isolated, tenant-scoped Recruiter workspace with bias-free candidate discovery and shortlist management.
              </div>
            </div>

            {errorMsg && (
              <div className="feedback-alert error" role="alert">
                <AlertCircle className="icon-sm" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="login-field-grid">
              <div className="login-field">
                <label htmlFor="reg-company-input">Company Name</label>
                <input
                  id="reg-company-input"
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
                <label htmlFor="reg-fullname-input">Recruiter Name (Optional)</label>
                <input
                  id="reg-fullname-input"
                  type="text"
                  className="login-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Priya Menon"
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="reg-email-input">Work Email / User ID</label>
              <input
                id="reg-email-input"
                type="email"
                className="login-input"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="recruiter@yourcompany.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="login-field-grid">
              <div className="login-field">
                <label htmlFor="reg-password-input">Password (min 8 chars)</label>
                <input
                  id="reg-password-input"
                  type="password"
                  className="login-input"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="reg-confirm-input">Confirm Password</label>
                <input
                  id="reg-confirm-input"
                  type="password"
                  className="login-input"
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
            </div>

            <div className="login-button-row">
              <button type="submit" className="btn-login-submit" disabled={submitting}>
                <span>{submitting ? "Creating Company Account..." : "Create Company Recruiter Account"}</span>
                <ArrowRight className="icon-xs" />
              </button>
            </div>
          </form>
        )}

        <div className="login-footer-security">
          <Lock className="icon-xs" />
          <span>Server-Verified Credentials &amp; Tenant-Scoped Session Tokens &bull; College Engineering Portal 2026</span>
        </div>
      </div>
    </div>
  );
}
