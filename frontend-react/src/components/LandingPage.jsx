import React from "react";
import {
  Sparkles,
  Building2,
  Briefcase,
  GraduationCap,
  Users,
  ShieldCheck,
  Bot,
  Database,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  MessageSquare,
  Lock,
  Download,
} from "lucide-react";
import { PodexHeroMeshBackdrop } from "./PodexHeroMeshBackdrop";
import { PodexReveal } from "./ScrollMotionPrimitives";

export function LandingPage({ onOpenLogin, onQuickLogin, isPwaInstalled, onInstallClick }) {
  return (
    <div className="landing-page">
      {/* Top Banner Navigation */}
      <header className="landing-nav">
        <div className="landing-brand">
          <img src="/favicon.svg" alt="Podex PX" className="brand-emblem" />
          <div>
            <div className="brand-title-row">
              <h1 className="landing-title">Podex</h1>
              <span className="mbcet-badge">College Pod.ai</span>
            </div>
            <p className="landing-sub">Institutional Placement &amp; Candidate Discovery Engine</p>
          </div>
        </div>

        <div className="landing-nav-actions">
          {!isPwaInstalled && onInstallClick && (
            <button
              type="button"
              className="btn-install"
              onClick={onInstallClick}
              title="Install Podex as a Progressive Web App"
            >
              <Download className="icon-xs" />
              <span>Install App</span>
            </button>
          )}
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => onQuickLogin("recruiter")}
          >
            Demo Recruiter
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => onQuickLogin("hr")}
          >
            Demo HR Manager
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onOpenLogin}
          >
            <span>Sign In / Portal Access</span>
            <ArrowRight className="icon-xs" />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <div className="landing-hero-stage">
        <PodexHeroMeshBackdrop />
        <section className="landing-hero">
        <div className="landing-hero-badge">
          <Sparkles className="icon-xs" />
          <span>Reverse-Recruitment &bull; Bias-Free 60/40 Matcher &bull; College 2027 Cohort</span>
        </div>
        <h1 className="landing-hero-headline">
          Engineers Matched by Proof, Not Resumes
        </h1>
        <p className="landing-hero-body">
          Podex pairs semantic stack matching with ML merit scoring so recruiters and placement teams review verified builders&mdash;no keyword luck.
        </p>

        <div className="landing-hero-ctas">
          <button type="button" className="btn-primary btn-lg" onClick={onOpenLogin}>
            <span>Enter Institutional Portal</span>
            <ArrowRight className="icon-sm" />
          </button>
          <button
            type="button"
            className="btn-secondary btn-lg"
            onClick={() => onQuickLogin("hr")}
          >
            <span>Explore HR &amp; Recruiter Workflow</span>
          </button>
        </div>

        {/* Feature Pill Strip */}
        <div className="landing-stats-strip">
          <div className="stat-pill">
            <span className="stat-num">1,001</span>
            <span className="stat-text">Verified Pod Profiles</span>
          </div>
          <div className="stat-pill">
            <span className="stat-num">60 / 40</span>
            <span className="stat-text">Semantic + ML Merit Matcher</span>
          </div>
          <div className="stat-pill">
            <span className="stat-num">100%</span>
            <span className="stat-text">Bias-Stripped Demographic Isolation</span>
          </div>
          <div className="stat-pill">
            <span className="stat-num">4 Roles</span>
            <span className="stat-text">HR, Recruiter, CGPU, Admin</span>
          </div>
        </div>
        </section>
      </div>

      {/* 4 Roles Workflow Section */}
      <PodexReveal>
        <section className="landing-roles-section">
        <div className="section-header">
          <span className="section-eyebrow">Multi-Role Governance</span>
          <h2 className="section-title">Built for HR Leads, Recruiters, Placement Cell &amp; Deans</h2>
          <p className="section-desc">
            Role-based workflows streamline the entire pipeline—from HR task assignment to recruiter discovery and direct faculty communication.
          </p>
        </div>

        <div className="landing-roles-grid">
          {/* HR Card */}
          <div className="role-card hr-card">
            <div className="role-card-header">
              <div className="role-icon-bg hr">
                <Users className="icon-md" />
              </div>
              <span className="role-card-tag">HR Manager</span>
            </div>
            <h3>HR &amp; Hiring Lead</h3>
            <p>
              Assign hiring tasks to recruiters, review candidate shortlists, approve top talent, and chat directly with Placement Cell coordinators.
            </p>
            <ul className="role-features">
              <li><CheckCircle2 className="icon-xs" /> Assign recruitment tasks to recruiters</li>
              <li><CheckCircle2 className="icon-xs" /> Review &amp; approve recruiter shortlist packages</li>
              <li><CheckCircle2 className="icon-xs" /> Direct messaging channel with Placement Cell</li>
            </ul>
            <button
              type="button"
              className="btn-role-action"
              onClick={() => onQuickLogin("hr")}
            >
              Log In as HR Manager &rarr;
            </button>
          </div>

          {/* Recruiter Card */}
          <div className="role-card recruiter-card">
            <div className="role-card-header">
              <div className="role-icon-bg recruiter">
                <Building2 className="icon-md" />
              </div>
              <span className="role-card-tag">Recruiter</span>
            </div>
            <h3>Company Recruiter</h3>
            <p>
              Execute assigned hiring tasks, search anonymized candidate pods using natural language, filter eligibility, and submit shortlists to HR.
            </p>
            <ul className="role-features">
              <li><CheckCircle2 className="icon-xs" /> View assigned tasks &amp; job specs from HR</li>
              <li><CheckCircle2 className="icon-xs" /> 60/40 Hybrid search &amp; Podex AI assistant</li>
              <li><CheckCircle2 className="icon-xs" /> Submit selected candidate shortlists to HR</li>
            </ul>
            <button
              type="button"
              className="btn-role-action"
              onClick={() => onQuickLogin("recruiter")}
            >
              Log In as Recruiter &rarr;
            </button>
          </div>

          {/* Placement Cell Card */}
          <div className="role-card cgpu-card">
            <div className="role-card-header">
              <div className="role-icon-bg cgpu">
                <Briefcase className="icon-md" />
              </div>
              <span className="role-card-tag">CGPU Faculty</span>
            </div>
            <h3>Placement Cell (CGPU)</h3>
            <p>
              Manage 1,001 student pod records, update academic/placement details with live Firestore sync, and answer HR inquiries.
            </p>
            <ul className="role-features">
              <li><CheckCircle2 className="icon-xs" /> Real-time Firestore student CRUD &amp; sync</li>
              <li><CheckCircle2 className="icon-xs" /> Cohort placement rate &amp; branch audit metrics</li>
              <li><CheckCircle2 className="icon-xs" /> Respond to HR manager messages directly</li>
            </ul>
            <button
              type="button"
              className="btn-role-action"
              onClick={() => onQuickLogin("cgpu")}
            >
              Log In as CGPU Faculty &rarr;
            </button>
          </div>

          {/* Admin Card */}
          <div className="role-card admin-card">
            <div className="role-card-header">
              <div className="role-icon-bg admin">
                <GraduationCap className="icon-md" />
              </div>
              <span className="role-card-tag">Placement Dean</span>
            </div>
            <h3>College Admin</h3>
            <p>
              Institutional oversight over placement readiness, demographic bias-free feature audits, and overall cohort governance.
            </p>
            <ul className="role-features">
              <li><CheckCircle2 className="icon-xs" /> Bias-free feature governance verification</li>
              <li><CheckCircle2 className="icon-xs" /> Cohort placement statistics &amp; ML metrics</li>
              <li><CheckCircle2 className="icon-xs" /> Full institutional portal administrative control</li>
            </ul>
            <button
              type="button"
              className="btn-role-action"
              onClick={() => onQuickLogin("admin")}
            >
              Log In as Corporate Dean &rarr;
            </button>
          </div>
        </div>
        </section>
      </PodexReveal>

      {/* Feature Highlights Grid */}
      <PodexReveal delay={0.05}>
        <section className="landing-features-section">
        <div className="section-header">
          <span className="section-eyebrow">Engine Innovation</span>
          <h2 className="section-title">Built for Modern Campus Recruitment</h2>
        </div>

        <div className="features-grid">
          <div className="feature-box">
            <div className="feature-icon"><Bot className="icon-sm" /></div>
            <h4>Podex AI Assistant</h4>
            <p>Conversational LLM interface for natural-language candidate searches, prompt filtering, and dynamic follow-up suggestions.</p>
          </div>
          <div className="feature-box">
            <div className="feature-icon"><ShieldCheck className="icon-sm" /></div>
            <h4>Demographic Bias-Free</h4>
            <p>Sensitive attributes (age, gender, university tier, IQ, reservation category) are stripped prior to indexing to ensure merit-first hiring.</p>
          </div>
          <div className="feature-box">
            <div className="feature-icon"><Database className="icon-sm" /></div>
            <h4>Firebase Firestore Sync</h4>
            <p>Student updates save to Google Cloud Firestore, ensuring records persist durably across server restarts and cold starts.</p>
          </div>
          <div className="feature-box">
            <div className="feature-icon"><MessageSquare className="icon-sm" /></div>
            <h4>HR &amp; Faculty Chat</h4>
            <p>Direct communication bridge between corporate HR hiring managers and campus placement coordinators.</p>
          </div>
        </div>
        </section>
      </PodexReveal>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="footer-content">
          <div className="footer-left">
            <img src="/favicon.svg" alt="Podex PX" className="brand-emblem-sm" />
            <span>Podex AI &bull; Institutional College Placement Portal</span>
          </div>
          <div className="footer-right">
            <Lock className="icon-xs" />
            <span>Institutional Multi-Role Authentication System 2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
