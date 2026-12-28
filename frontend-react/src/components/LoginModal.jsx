import { useState } from "react";
import { Users, Building2, Briefcase, GraduationCap, X, Check, Lock } from "lucide-react";

export function LoginModal({ isOpen, onClose, activeRole, onSelectRole }) {
  const [selectedRole, setSelectedRole] = useState(activeRole === "guest" ? "hr" : activeRole);

  if (!isOpen) return null;

  const roles = [
    {
      id: "hr",
      title: "HR Lead / Manager",
      desc: "Assign recruitment tasks to recruiters, review candidate shortlists & chat with Placement Cell.",
      icon: Users,
      badge: "HR Manager",
    },
    {
      id: "recruiter",
      title: "Company Recruiter",
      desc: "Access candidate discovery, AI search, eligibility filters & submit shortlists to HR.",
      icon: Building2,
      badge: "Talent Partner",
    },
    {
      id: "cgpu",
      title: "Placement Cell (CGPU)",
      desc: "Manage student pod records, verify academic credentials, view audit metrics & chat with HR.",
      icon: Briefcase,
      badge: "Faculty / CGPU",
    },
    {
      id: "admin",
      title: "College Administration",
      desc: "Full administrative access to pod rosters, student creation, Firestore sync & governance.",
      icon: GraduationCap,
      badge: "Institutional Admin",
    },
  ];

  const handleConfirm = () => {
    onSelectRole(selectedRole);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Select Institutional Access Role</h3>
            <p className="modal-sub">Podex College Pod.ai 4-Role Portal Authentication</p>
          </div>
          <button type="button" className="btn-close" onClick={onClose}>
            <X className="icon-sm" />
          </button>
        </div>

        <div className="role-grid four-cols">
          {roles.map((r) => {
            const Icon = r.icon;
            const isSelected = selectedRole === r.id;
            return (
              <div
                key={r.id}
                className={`role-option-card ${isSelected ? "selected" : ""}`}
                onClick={() => setSelectedRole(r.id)}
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
              </div>
            );
          })}
        </div>

        <div className="modal-footer">
          <div className="demo-notice">
            <Lock className="icon-xs" />
            <span>Instant Demo Sign-in Enabled for College Evaluators</span>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={handleConfirm}>
              Continue as {roles.find((r) => r.id === selectedRole)?.title}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
