import React, { useState } from "react";
import { ScrollLiftCard, PodexReveal } from "./ScrollMotionPrimitives";
import { isTaskCompleted } from "../utils/hrTasks";
import {
  ClipboardList,
  Plus,
  CheckCircle2,
  FileSpreadsheet,
  MessageSquare,
  Sparkles,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";

export function HrTaskPanel({
  session,
  tasks,
  completedTaskIds = new Set(),
  submittedCountsByTask = {},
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
    assignedRecruiter: "talent@company.com",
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
      createdBy: session?.email || "hr.lead@company.com",
    });

    setShowCreateModal(false);
    setTaskForm({
      title: "",
      jd: "",
      minCgpa: "7.0",
      maxBacklogs: "0",
      targetCount: "5",
      assignedRecruiter: "talent@company.com",
      deadline: "2026-12-30",
    });
  };

  const pendingCount = submissions.filter((s) => s.status === "Pending HR Review").length;
  const approvedCount = submissions.filter((s) => s.status === "Approved by HR").length;
  const activeTasks = tasks.filter((t) => !isTaskCompleted(t, completedTaskIds, submittedCountsByTask));
  const completedTasks = tasks.filter((t) => isTaskCompleted(t, completedTaskIds, submittedCountsByTask));
  const totalTarget = activeTasks.reduce((sum, t) => sum + (Number(t.targetCount) || 0), 0);

  return (
    <div className="admin-view hr-task-panel">
      {/* Top KPI Strip matching AdminView & RecruiterView */}
      <div className="admin-kpi-strip">
        <ScrollLiftCard className="admin-kpi-card" travel={16}>
          <div className="kpi-val">{activeTasks.length}</div>
          <div className="kpi-label">Active Hiring Tasks</div>
          <div className="kpi-sub">{completedTasks.length} Completed</div>
        </ScrollLiftCard>
        <ScrollLiftCard className="admin-kpi-card" travel={16}>
          <div className="kpi-val">{pendingCount}</div>
          <div className="kpi-label">Pending HR Review</div>
          <div className="kpi-sub">Recruiter Shortlists</div>
        </ScrollLiftCard>
        <ScrollLiftCard className="admin-kpi-card" travel={16}>
          <div className="kpi-val">{approvedCount}</div>
          <div className="kpi-label">Approved Shortlists</div>
          <div className="kpi-sub">Ready for CGPU Slots</div>
        </ScrollLiftCard>
        <ScrollLiftCard className="admin-kpi-card" travel={16}>
          <div className="kpi-val">{totalTarget}</div>
          <div className="kpi-label">Target Headcount</div>
          <div className="kpi-sub">Campaign Goal</div>
        </ScrollLiftCard>
      </div>

      {/* Top Hero / Campaign Oversight Header matching RecruiterView hero-card */}
      <ScrollLiftCard className="hero-card hr-hero-card" travel={18}>
        <div className="hr-hero-top">
          <div>
            <div className="hero-eyebrow">
              <Sparkles className="icon-xs" />
              <span>HR Management Console &bull; Recruiter Oversight</span>
            </div>
            <h2 className="hero-title" style={{ marginBottom: "0.35rem" }}>
              HR Recruitment Campaign &amp; Recruiter Task Oversight
            </h2>
            <p className="card-box-desc" style={{ marginBottom: 0 }}>
              Assign candidate search specifications to recruiters, review shortlisted candidate pools, and message Placement Cell coordinators.
            </p>
          </div>

          <div className="hr-header-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onOpenChat}
              title="Chat directly with College Placement Cell coordinators"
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
              <span>Assign New Task</span>
            </button>
          </div>
        </div>
      </ScrollLiftCard>

      {/* Recruiter Submissions Pending Review Section */}
      <PodexReveal>
        <section className="card-box">
        <div className="card-box-header">
          <FileSpreadsheet className="icon-sm" />
          <h3>Recruiter Submissions Pending HR Approval ({submissions.length})</h3>
        </div>
        <p className="card-box-desc">
          Inspect candidate pods shortlisted by your recruiters and approve finalized pools for Placement Cell interview scheduling.
        </p>

        {submissions.length === 0 ? (
          <div className="empty-state-card">
            <p className="empty-state-title">No shortlists submitted by recruiters yet.</p>
            <p className="empty-state-sub">
              Assigned recruiters will search, filter, and submit candidate pools here for your approval.
            </p>
          </div>
        ) : (
          <div className="submissions-list">
            {submissions.map((sub) => {
              const isExpanded = expandedSubmission === sub.id;
              const isApproved = sub.status === "Approved by HR";
              return (
                <div key={sub.id} className="submission-card">
                  <div className="submission-card-top">
                    <div className="submission-meta">
                      <div className="submission-badge-row">
                        <span className={`status-pill ${isApproved ? "approved" : "pending"}`}>
                          {sub.status}
                        </span>
                        <span className="task-id-badge">{sub.id}</span>
                        <span className="submission-time">
                          From: <strong>{sub.recruiterName || sub.recruiterEmail}</strong>
                          {sub.submittedAt ? ` • ${sub.submittedAt}` : ""}
                        </span>
                      </div>
                      <h4>Task: {sub.taskTitle || "Target Candidate Search"}</h4>
                    </div>

                    <div className="submission-actions">
                      <span className="spec-chip mono">
                        {sub.candidates?.length || 0} Candidates
                      </span>
                      {!isApproved && (
                        <button
                          type="button"
                          className="btn-approve"
                          onClick={() => onApproveSubmission(sub.id)}
                        >
                          <CheckCircle2 className="icon-xs" />
                          <span>Approve &amp; Send to CGPU</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="submission-note-box">
                    <strong>Recruiter Note:</strong> &ldquo;{sub.note || "Selected top matching candidates for your review."}&rdquo;
                  </div>

                  <div className="sub-card-footer">
                    <button
                      type="button"
                      className="btn-drawer-toggle"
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
      </section>
      </PodexReveal>

      {/* Active Tasks Section */}
      <PodexReveal delay={0.05}>
        <section className="card-box">
        <div className="card-box-header">
          <ClipboardList className="icon-sm" />
          <h3>Active Recruitment Tasks Assigned to Recruiters ({activeTasks.length})</h3>
        </div>
        <p className="card-box-desc">
          Role specifications and eligibility cutoffs currently assigned to your recruiting team.
        </p>

        {activeTasks.length === 0 ? (
          <div className="empty-state-card">
            <p className="empty-state-title">
              {completedTasks.length > 0
                ? "All assigned recruitment tasks are completed."
                : "No recruitment tasks assigned yet."}
            </p>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setShowCreateModal(true)}
              style={{ marginTop: "0.75rem" }}
            >
              {completedTasks.length > 0 ? "Assign Another Task" : "Assign First Task"}
            </button>
          </div>
        ) : (
          <div className="tasks-grid">
            {activeTasks.map((t) => (
              <div key={t.id} className="hr-task-card">
                <div className="task-card-header">
                  <span className="task-id-badge">{t.id}</span>
                  <span className="task-status-pill">{t.status}</span>
                </div>
                <h4>{t.title}</h4>
                <p className="task-jd-preview">{t.jd}</p>

                <div className="task-specs-row">
                  <span className="spec-chip">Min CGPA: <strong>{Number(t.minCgpa).toFixed(2)}</strong></span>
                  <span className="spec-chip">Max BL: <strong>{t.maxBacklogs}</strong></span>
                  <span className="spec-chip">Target: <strong>{t.targetCount} Candidates</strong></span>
                </div>

                <div className="task-card-footer">
                  <span className="task-assignee">
                    Assigned: <strong>{t.assignedRecruiter}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => onApplyTaskToSearch(t)}
                    title="Load these task specifications into Candidate Search"
                  >
                    <span>Search Fit Candidates</span>
                    <ArrowRight className="icon-xs" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      </PodexReveal>

      {completedTasks.length > 0 && (
        <PodexReveal delay={0.08}>
          <section className="card-box">
            <div className="card-box-header">
              <CheckCircle2 className="icon-sm text-accent" />
              <h3>Completed Recruitment Tasks ({completedTasks.length})</h3>
            </div>
            <p className="card-box-desc">
              Tasks whose shortlists have been submitted by recruiters and are archived from the active recruiter banner.
            </p>
            <div className="tasks-grid">
              {completedTasks.map((t) => {
                const submitted = Number(submittedCountsByTask?.[t.id] ?? t.submittedCount ?? 0);
                return (
                  <div key={t.id} className="hr-task-card completed">
                    <div className="task-card-header">
                      <span className="task-id-badge">{t.id}</span>
                      <span className="task-status-pill completed">Completed</span>
                    </div>
                    <h4>{t.title}</h4>
                    <p className="task-jd-preview">{t.jd}</p>
                    <div className="task-specs-row">
                      <span className="spec-chip">Submitted: <strong>{submitted} / {t.targetCount}</strong></span>
                      <span className="spec-chip">Min CGPA: <strong>{Number(t.minCgpa).toFixed(2)}</strong></span>
                    </div>
                    <div className="task-card-footer">
                      <span className="task-assignee">
                        Assigned: <strong>{t.assignedRecruiter}</strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </PodexReveal>
      )}

      {/* Create New Task Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Assign Recruitment Task to Recruiter</h3>
                <p className="modal-sub">Define role specs and eligibility cutoffs for your recruiting team</p>
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowCreateModal(false)}
              >
                <X className="icon-sm" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewTask} className="task-form">
              <div className="form-group">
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

              <div className="form-group">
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

              <div className="form-grid-2">
                <div className="form-group">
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

                <div className="form-group">
                  <label>Max Live Backlogs</label>
                  <select
                    className="form-input"
                    value={taskForm.maxBacklogs}
                    onChange={(e) => setTaskForm({ ...taskForm, maxBacklogs: e.target.value })}
                  >
                    <option value="0">0 Only (Clean)</option>
                    <option value="1">≤ 1</option>
                    <option value="2">≤ 2</option>
                    <option value="10">All / Any</option>
                  </select>
                </div>

                <div className="form-group">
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

                <div className="form-group">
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

              <div className="modal-footer" style={{ paddingTop: "0.75rem", marginTop: "0.5rem" }}>
                <div />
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
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
