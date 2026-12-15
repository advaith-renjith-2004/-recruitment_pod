import { useState } from "react";
import { Building2, Briefcase, GraduationCap, X, Check, Lock } from "lucide-react";

export function LoginModal({ isOpen, onClose, activeRole, onSelectRole }) {
  const [selectedRole, setSelectedRole] = useState(activeRole === "guest" ? "recruiter" : activeRole);

  if (!isOpen) return null;

  const roles = [
    {
      id: "recruiter",
      title: "Company Recruiter",
      desc: "Access candidate discovery, AI prompt search, eligibility filters & shortlist export.",
      icon: Building2,
      badge: "Industry Partner",
    },
    {
      id: "cgpu",
      title: "Placement Cell (CGPU)",
      desc: "Manage student pod records, verify academic credentials, view audit metrics & export lists.",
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
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Select Institutional Access Role</h3>
            <p className="modal-sub">Podex MBCET Pod.ai Multi-Role Authentication</p>
          </div>
          <button type="button" className="btn-close" onClick={onClose}>
            <X className="icon-sm" />
          </button>
        </div>

        <div className="role-grid">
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
            <span>Instant Demo Sign-in Enabled for MBCET Evaluators</span>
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
