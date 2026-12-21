import React, { useState } from "react";
import {
  ClipboardList,
  Plus,
  Send,
  CheckCircle2,
  Clock,
  UserCheck,
  Building2,
  FileSpreadsheet,
  MessageSquare,
  Sparkles,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export function HrTaskPanel({
  session,
  tasks,
  onCreateTask,
  submissions,
  onApproveSubmission,
  onOpenChat,
  onApplyTaskToSearch,
}) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [expandedSubmission, setExpandedSubmission] = useState(null);

  // Form state for creating new task
  const [taskForm, setTaskForm] = useState({
    title: "",
    jd: "",
    minCgpa: "7.0",
    maxBacklogs: "0",
    targetCount: "5",
    assignedRecruiter: "talent@infospica.com",
    deadline: "2026-12-30",
  });

  const handleSubmitNewTask = (e) => {
    e.preventDefault();
    if (!taskForm.title.trim() || !taskForm.jd.trim()) return;

    onCreateTask({
      id: `TASK-${Math.floor(1000 + Math.random() * 9000)}`,
      title: taskForm.title.trim(),
      jd: taskForm.jd.trim(),
      minCgpa: parseFloat(taskForm.minCgpa),
      maxBacklogs: parseInt(taskForm.maxBacklogs, 10),
      targetCount: parseInt(taskForm.targetCount, 10),
      assignedRecruiter: taskForm.assignedRecruiter,
      deadline: taskForm.deadline,
      status: "In Progress",
      createdAt: new Date().toLocaleDateString(),
      createdBy: session?.email || "hr.lead@infospica.com",
    });

    setShowCreateModal(false);
    setTaskForm({
      title: "",
      jd: "",
      minCgpa: "7.0",
      maxBacklogs: "0",
      targetCount: "5",
      assignedRecruiter: "talent@infospica.com",
      deadline: "2026-12-30",
    });
  };

  return (
    <div className="hr-task-panel">
      {/* Top Action Header */}
      <div className="hr-panel-header">
        <div>
          <h2 className="hr-panel-title">
            <ClipboardList className="icon-sm text-accent" />
            <span>HR Recruitment Campaign &amp; Recruiter Task Oversight</span>
          </h2>
          <p className="hr-panel-sub">
            Assign candidate search specifications to recruiters, review candidate shortlists submitted by recruiters, and message Placement Cell coordinators.
          </p>
        </div>

        <div className="hr-header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onOpenChat}
            title="Chat directly with MBCET Placement Cell coordinators"
          >
            <MessageSquare className="icon-xs" />
            <span>Chat with Placement Cell</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus className="icon-xs" />
            <span>Assign New Task to Recruiter</span>
          </button>
        </div>
      </div>

      {/* Recruiter Submissions Pending Review Section */}
      <div className="hr-section">
        <div className="hr-section-title">
          <FileSpreadsheet className="icon-sm" />
          <h3>Recruiter Submissions Pending HR Approval ({submissions.length})</h3>
        </div>

        {submissions.length === 0 ? (
          <div className="empty-box">
            <p>No shortlists submitted by recruiters yet.</p>
            <p className="sub-text">Assigned recruiters will search and submit candidate pools here for your approval.</p>
          </div>
        ) : (
          <div className="submissions-list">
            {submissions.map((sub) => {
              const isExpanded = expandedSubmission === sub.id;
              return (
                <div key={sub.id} className={`submission-card ${sub.status.toLowerCase()}`}>
                  <div className="submission-card-header">
                    <div>
                      <div className="sub-tag-row">
                        <span className={`sub-status-tag ${sub.status.toLowerCase().replace(/\s+/g, "-")}`}>
                          {sub.status}
                        </span>
                        <span className="mono sub-id">{sub.id}</span>
                        <span className="sub-recruiter">From: <strong>{sub.recruiterName || sub.recruiterEmail}</strong></span>
                      </div>
                      <h4 className="sub-task-title">Task: {sub.taskTitle || "Target Candidate Search"}</h4>
                    </div>

                    <div className="sub-header-right">
                      <span className="candidate-count-pill mono">
                        {sub.candidates?.length || 0} Candidates Shortlisted
                      </span>
                      {sub.status === "Pending HR Review" && (
                        <button
                          type="button"
                          className="btn-primary btn-sm"
                          onClick={() => onApproveSubmission(sub.id)}
                        >
                          <CheckCircle2 className="icon-xs" />
                          <span>Approve &amp; Send to CGPU</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="sub-notes">
                    <strong>Recruiter Note:</strong> "{sub.note || "Selected top matching candidates for your review."}"
                  </p>

                  <div className="sub-card-footer">
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => setExpandedSubmission(isExpanded ? null : sub.id)}
                    >
                      {isExpanded ? (
                        <>
                          <span>Hide Candidate Pods</span>
                          <ChevronUp className="icon-xs" />
                        </>
                      ) : (
                        <>
                          <span>Inspect {sub.candidates?.length || 0} Shortlisted Candidates</span>
                          <ChevronDown className="icon-xs" />
                        </>
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="sub-candidate-grid">
                      {sub.candidates?.map((c, cIdx) => (
                        <div key={c.student_id || cIdx} className="sub-cand-chip">
                          <div className="cand-top-line">
                            <span className="mono bold">{c.student_id}</span>
                            <span className="branch-tag">{c.branch?.replace("B.Tech - ", "")}</span>
                            <span className="score-tag mono">{Math.round(c.match_score || 0)}% Match</span>
                          </div>
                          <div className="cand-metrics">
                            <span>CGPA: <strong>{Number(c.cgpa || 0).toFixed(2)}</strong></span>
                            <span>Live BL: <strong>{c.live_backlogs ?? 0}</strong></span>
                          </div>
                          <div className="cand-skills">
                            {(c.skills || []).slice(0, 4).join(", ")}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Tasks Table Section */}
      <div className="hr-section">
        <div className="hr-section-title">
          <ClipboardList className="icon-sm" />
          <h3>Active Recruitment Tasks Assigned to Recruiters ({tasks.length})</h3>
        </div>

        {tasks.length === 0 ? (
          <div className="empty-box">
            <p>No recruitment tasks assigned yet.</p>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setShowCreateModal(true)}
              style={{ marginTop: "0.5rem" }}
            >
              Assign First Task
            </button>
          </div>
        ) : (
          <div className="tasks-grid">
            {tasks.map((t) => (
              <div key={t.id} className="task-card">
                <div className="task-card-header">
                  <span className="task-id mono">{t.id}</span>
                  <span className={`task-status-pill ${t.status.toLowerCase().replace(/\s+/g, "-")}`}>
                    {t.status}
                  </span>
                </div>
                <h4 className="task-title">{t.title}</h4>
                <p className="task-jd">{t.jd}</p>

                <div className="task-specs-row">
                  <span className="spec-chip">Min CGPA: <strong>{Number(t.minCgpa).toFixed(2)}</strong></span>
                  <span className="spec-chip">Max BL: <strong>{t.maxBacklogs}</strong></span>
                  <span className="spec-chip">Target: <strong>{t.targetCount} Candidates</strong></span>
                </div>

                <div className="task-card-footer">
                  <div className="task-assignee">
                    <span>Assigned to: <strong>{t.assignedRecruiter}</strong></span>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => onApplyTaskToSearch(t)}
                    title="Load these task specifications into Candidate Search"
                  >
                    <ArrowRight className="icon-xs" />
                    <span>Search Fit Candidates</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create New Task Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Assign Recruitment Task to Recruiter</h3>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowCreateModal(false)}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmitNewTask} className="task-form">
              <div className="form-field">
                <label>Task Title / Role Target</label>
                <input
                  type="text"
                  className="form-input"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  placeholder="e.g. Find 5 Full-Stack Engineers for Technopark R&D"
                  required
                />
              </div>

              <div className="form-field">
                <label>Job Description / Stack Specifications</label>
                <textarea
                  className="jd-textarea"
                  value={taskForm.jd}
                  onChange={(e) => setTaskForm({ ...taskForm, jd: e.target.value })}
                  placeholder="e.g. Hiring Full-Stack engineer proficient in Python FastAPI, React TypeScript, PostgreSQL, and Docker microservices."
                  required
                  rows={3}
                />
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label>Min CGPA Cutoff</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    className="form-input mono"
                    value={taskForm.minCgpa}
                    onChange={(e) => setTaskForm({ ...taskForm, minCgpa: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Max Live Backlogs</label>
                  <select
                    className="form-select"
                    value={taskForm.maxBacklogs}
                    onChange={(e) => setTaskForm({ ...taskForm, maxBacklogs: e.target.value })}
                  >
                    <option value="0">0 Only (Clean)</option>
                    <option value="1">≤ 1</option>
                    <option value="2">≤ 2</option>
                    <option value="10">All / Any</option>
                  </select>
                </div>

                <div className="form-field">
                  <label>Target Candidate Count</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input mono"
                    value={taskForm.targetCount}
                    onChange={(e) => setTaskForm({ ...taskForm, targetCount: e.target.value })}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Assigned Recruiter</label>
                  <input
                    type="email"
                    className="form-input"
                    value={taskForm.assignedRecruiter}
                    onChange={(e) => setTaskForm({ ...taskForm, assignedRecruiter: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Assign Task to Recruiter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
