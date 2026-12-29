import { useState, useEffect, useMemo, useRef } from "react";
import { ScrollLiftCard, PodexReveal } from "./ScrollMotionPrimitives";
import { RosterPaginationBar } from "./RosterPaginationBar";
import { usePagination } from "../hooks/usePagination";
import { apiFetch } from "../utils/api";
import {
  UserPlus,
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertCircle,
  Edit3,
  X,
  RotateCcw,
} from "lucide-react";

export function AdminView({
  branches,
  onRecordUpdated,
  prefilledStudent,
  onClearPrefilled,
  userRole = "cgpu",
  onAuthExpired,
}) {
  const [roster, setRoster] = useState([]);
  const [rosterError, setRosterError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [editingPodId, setEditingPodId] = useState(null);

  const formRef = useRef(null);
  const rosterSectionRef = useRef(null);

  // Form state
  const [form, setForm] = useState({
    student_id: "",
    college_id: "",
    branch: branches[0] || "B.Tech - Computer Science and Engineering",
    cgpa: "7.50",
    live_backlogs: "0",
    closed_backlogs: "0",
    projects_count: "2",
    internships_count: "1",
    placement_status: "Unplaced - Eligible",
    skills: "Python, FastAPI, React, Docker, PostgreSQL",
  });

  useEffect(() => {
    fetchRoster();
  }, []);

  useEffect(() => {
    if (prefilledStudent) {
      handleSelectStudentForEdit(prefilledStudent);
      if (onClearPrefilled) onClearPrefilled();
    }
  }, [prefilledStudent]);

  const fetchRoster = async () => {
    setLoading(true);
    setRosterError("");
    try {
      const res = await apiFetch("/api/admin/students");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        setRosterError(data.detail || `Failed to load student roster (HTTP ${res.status}).`);
        setRoster([]);
        return;
      }
      setRoster(Array.isArray(data.students) ? data.students : []);
    } catch (err) {
      console.error("Failed to load roster", err);
      setRosterError("Unable to reach /api/admin/students. Please verify the backend server is running.");
      setRoster([]);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectStudentForEdit = (student) => {
    setEditingPodId(student.student_id);
    setForm({
      student_id: student.student_id || "",
      college_id: student.college_id || (student.student_id ? student.student_id.replace("POD-2027-", "B23EC") : ""),
      branch: student.branch || branches[0],
      cgpa: String(student.cgpa || "7.50"),
      live_backlogs: String(student.live_backlogs ?? 0),
      closed_backlogs: String(student.closed_backlogs ?? 0),
      projects_count: String(student.projects_count ?? (student.projects ? student.projects.length : 0)),
      internships_count: String(student.internships_count ?? (student.internships ? student.internships.length : 0)),
      placement_status: student.already_placed ? "Placed" : "Unplaced - Eligible",
      skills: Array.isArray(student.skills) ? student.skills.join(", ") : student.skills || "",
    });

    setFeedback({
      type: "info",
      message: `Editing record ${student.student_id}. Modify values below and click "Update Student Record".`,
    });

    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleCancelEdit = () => {
    setEditingPodId(null);
    setForm({
      student_id: "",
      college_id: "",
      branch: branches[0] || "",
      cgpa: "7.50",
      live_backlogs: "0",
      closed_backlogs: "0",
      projects_count: "2",
      internships_count: "1",
      placement_status: "Unplaced - Eligible",
      skills: "",
    });
    setFeedback(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const skillsArray = form.skills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const targetPodId = form.student_id.trim() || editingPodId || `POD-2027-${Math.floor(1000 + Math.random() * 9000)}`;
    const payload = {
      pod_id: targetPodId,
      college_id: form.college_id.trim() || undefined,
      branch: form.branch,
      cgpa: parseFloat(form.cgpa),
      live_backlogs: parseInt(form.live_backlogs, 10),
      closed_backlogs: parseInt(form.closed_backlogs, 10),
      projects_count: parseInt(form.projects_count, 10),
      internships_count: parseInt(form.internships_count, 10),
      status: form.placement_status,
      top_skills: skillsArray,
    };

    try {
      const res = await apiFetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();

      if (res.ok) {
        setFeedback({
          type: "success",
          message: `Successfully updated ${result.student.student_id} (CGPA: ${payload.cgpa.toFixed(2)}, Status: ${payload.status}).`,
        });
        fetchRoster();
        if (onRecordUpdated) onRecordUpdated();
      } else {
        setFeedback({
          type: "error",
          message: result.detail || "Failed to save student record.",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: "Error connecting to server endpoint /api/admin/students.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roster.filter((s) => {
      if (branchFilter !== "all" && s.branch !== branchFilter) return false;
      const isPlaced = Boolean(s.already_placed) || String(s.placement_status || "").toLowerCase() === "placed";
      if (statusFilter === "placed" && !isPlaced) return false;
      if (statusFilter === "unplaced" && isPlaced) return false;
      if (!q) return true;
      return (
        (s.student_id && s.student_id.toLowerCase().includes(q)) ||
        (s.college_id && s.college_id.toLowerCase().includes(q)) ||
        (s.branch && s.branch.toLowerCase().includes(q)) ||
        (s.skills && s.skills.some((sk) => sk.toLowerCase().includes(q)))
      );
    });
  }, [roster, searchQuery, branchFilter, statusFilter]);

  const paginationResetKey = `${userRole}|${searchQuery}|${branchFilter}|${statusFilter}`;
  const {
    page,
    pageSize,
    totalItems,
    totalPages,
    pageItems,
    setPage,
    setPageSize,
    startIndex,
    endIndex,
  } = usePagination(filteredRoster, paginationResetKey, 25);

  const handleRosterPageChange = (nextPage) => {
    setPage(nextPage);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    rosterSectionRef.current?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "start",
    });
  };

  const totalStudents = roster.length;
  const unplacedStudents = roster.filter((s) => !s.already_placed && (!s.placement_status || s.placement_status.toLowerCase().includes("unplaced"))).length;
  const placedStudents = totalStudents - unplacedStudents;
  const placementRate = totalStudents > 0 ? Math.round((placedStudents / totalStudents) * 100) : 0;

  return (
    <div className="admin-view">
      {/* Top Banner KPI strip */}
      <div id="adminOverviewSection" className="admin-kpi-strip">
        <ScrollLiftCard className="admin-kpi-card" travel={16}>
          <div className="kpi-val">{totalStudents}</div>
          <div className="kpi-label">Registered Pod Students</div>
          <div className="kpi-sub">College 2027 Cohort</div>
        </ScrollLiftCard>
        <ScrollLiftCard className="admin-kpi-card" travel={16}>
          <div className="kpi-val">{unplacedStudents}</div>
          <div className="kpi-label">Unplaced Talent Pool</div>
          <div className="kpi-sub">Active Discovery Target</div>
        </ScrollLiftCard>
        <ScrollLiftCard className="admin-kpi-card" travel={16}>
          <div className="kpi-val">{placedStudents}</div>
          <div className="kpi-label">Placed Students</div>
          <div className="kpi-sub">Offers Confirmed</div>
        </ScrollLiftCard>
        <ScrollLiftCard className="admin-kpi-card" travel={16}>
          <div className="kpi-val">{placementRate}%</div>
          <div className="kpi-label">Cohort Placement Rate</div>
          <div className="kpi-sub">Verified CGPU Roster</div>
        </ScrollLiftCard>
      </div>

      <div className="admin-layout">
        {/* Student Pod Entry & Update Form */}
        <section id="adminManageSection" className="admin-form-section" ref={formRef}>
          <div className={`card-box ${editingPodId ? "editing-mode" : ""}`}>
            <div className="card-box-header">
              {editingPodId ? <Edit3 className="icon-sm text-accent" /> : <UserPlus className="icon-sm" />}
              <h3>{editingPodId ? `Edit Student Record: ${editingPodId}` : "Student Pod Record Entry & Sync"}</h3>
              {editingPodId && (
                <button type="button" className="btn-cancel-edit" onClick={handleCancelEdit}>
                  <X className="icon-xs" />
                  <span>Cancel Edit</span>
                </button>
              )}
            </div>
            <p className="card-box-desc">
              {editingPodId
                ? `Modifying details for ${editingPodId}. Updates save to placement factors dataset and sync live.`
                : "Add new student profiles or update existing records in the College placement dataset. Updates automatically sync to Firebase Firestore."}
            </p>

            {feedback && (
              <div className={`feedback-alert ${feedback.type}`}>
                {feedback.type === "success" ? (
                  <CheckCircle2 className="icon-sm" />
                ) : (
                  <AlertCircle className="icon-sm" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="entry-form">
              <div className="form-grid">
                <div className="form-field">
                  <label>Pod ID {editingPodId ? "(Locked)" : "(Leave blank to auto-generate)"}</label>
                  <input
                    type="text"
                    name="student_id"
                    value={form.student_id}
                    onChange={handleInputChange}
                    placeholder="e.g. POD-2027-0100"
                    className="form-input mono"
                    readOnly={!!editingPodId}
                  />
                </div>

                <div className="form-field">
                  <label>College Register ID</label>
                  <input
                    type="text"
                    name="college_id"
                    value={form.college_id}
                    onChange={handleInputChange}
                    placeholder="e.g. B23EC0100"
                    className="form-input mono"
                  />
                </div>

                <div className="form-field full-width">
                  <label>B.Tech Branch</label>
                  <select
                    name="branch"
                    value={form.branch}
                    onChange={handleInputChange}
                    className="form-select"
                  >
                    {branches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>CGPA Score (4.00 - 10.00)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    name="cgpa"
                    value={form.cgpa}
                    onChange={handleInputChange}
                    className="form-input mono bold"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Live Backlogs</label>
                  <input
                    type="number"
                    min="0"
                    name="live_backlogs"
                    value={form.live_backlogs}
                    onChange={handleInputChange}
                    className="form-input mono"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Closed Backlogs</label>
                  <input
                    type="number"
                    min="0"
                    name="closed_backlogs"
                    value={form.closed_backlogs}
                    onChange={handleInputChange}
                    className="form-input mono"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Projects Count</label>
                  <input
                    type="number"
                    min="0"
                    name="projects_count"
                    value={form.projects_count}
                    onChange={handleInputChange}
                    className="form-input mono"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Internships Count</label>
                  <input
                    type="number"
                    min="0"
                    name="internships_count"
                    value={form.internships_count}
                    onChange={handleInputChange}
                    className="form-input mono"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Placement Status</label>
                  <select
                    name="placement_status"
                    value={form.placement_status}
                    onChange={handleInputChange}
                    className="form-select"
                  >
                    <option value="Unplaced - Eligible">Unplaced - Eligible</option>
                    <option value="Placed">Placed</option>
                  </select>
                </div>

                <div className="form-field full-width">
                  <label>Technical Skills (Comma-separated)</label>
                  <input
                    type="text"
                    name="skills"
                    value={form.skills}
                    onChange={handleInputChange}
                    placeholder="Python, FastAPI, PyTorch, React, Docker..."
                    className="form-input"
                    required
                  />
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleCancelEdit}
                >
                  {editingPodId ? "Cancel Edit" : "Clear Form"}
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? "Saving to Firestore..." : editingPodId ? "Update Student Record" : "Save Student Record"}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Bias-Free Demographic Isolation Panel */}
        <PodexReveal>
          <section className="admin-governance-section">
          <div className="card-box governance-box">
            <div className="card-box-header">
              <ShieldCheck className="icon-sm" />
              <h3>Bias-Free Feature Governance &amp; Audit</h3>
            </div>
            <p className="card-box-desc">
              Compliance enforcement for ethical AI hiring: Non-merit demographic attributes are stripped prior to indexing.
            </p>
            <div className="governance-grid">
              <div className="gov-card dropped">
                <h4>Dropped Demographic Features</h4>
                <ul>
                  <li>❌ Age / Birth Date</li>
                  <li>❌ Gender / Sex</li>
                  <li>❌ University Tier / Ranking</li>
                  <li>❌ IQ / Personality Scores</li>
                  <li>❌ Caste / Reservation Category</li>
                </ul>
              </div>
              <div className="gov-card active">
                <h4>Active Merit-Based Features</h4>
                <ul>
                  <li>✅ Technical Skill Score &amp; Depth</li>
                  <li>✅ Cumulative CGPA Score</li>
                  <li>✅ Verified Capstone Projects</li>
                  <li>✅ Industry Internships Count</li>
                  <li>✅ Live Backlog Eligibility</li>
                </ul>
              </div>
            </div>
          </div>
        </section>
        </PodexReveal>
      </div>

      {/* Anonymized Roster Explorer Table */}
      <PodexReveal delay={0.05}>
        <section id="adminRosterSection" ref={rosterSectionRef} className="roster-explorer-section">
        <div className="card-box">
          <div className="roster-header">
            <div>
              <h3>
                {userRole === "admin"
                  ? "Dean Executive Student Pod Roster"
                  : "Placement Officer (CGPU) Student Pod Roster"}
              </h3>
              <p className="card-box-desc">
                Interactive view of all student records in the active database. Click any row or Edit icon to load the details into the edit form above.
              </p>
            </div>
            <div className="roster-filter-controls">
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="form-select roster-filter-select"
                aria-label="Filter roster by branch"
                autoComplete="off"
              >
                <option value="all">All Branches</option>
                {branches.map((b) => (
                  <option key={b} value={b}>
                    {b.replace("B.Tech - ", "")}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="form-select roster-filter-select"
                aria-label="Filter roster by placement status"
                autoComplete="off"
              >
                <option value="all">All Statuses</option>
                <option value="unplaced">Unplaced - Eligible</option>
                <option value="placed">Placed</option>
              </select>
              <div className="search-box">
                <Search className="icon-xs" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Pod ID, Branch, or Skill..."
                  className="search-input"
                  autoComplete="off"
                />
              </div>
            </div>
          </div>

          {rosterError && (
            <div className="feedback-alert error" style={{ marginBottom: "1rem", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <AlertCircle className="icon-sm" />
                <span>{rosterError}</span>
              </div>
              <button type="button" className="btn-secondary btn-xs" onClick={fetchRoster}>
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="loading-state">
              <div className="spinner" />
              <p>Loading College Pod Roster...</p>
            </div>
          ) : (
            <>
              <div className="table-wrapper">
                <table className="roster-table">
                  <thead>
                    <tr>
                      <th>Pod ID</th>
                      <th>College Register ID</th>
                      <th>Branch</th>
                      <th>CGPA</th>
                      <th>Live BL</th>
                      <th>Status</th>
                      <th>Top Skills</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="empty-roster-cell">
                          {roster.length === 0 ? (
                            "No student records loaded."
                          ) : (
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.75rem" }}>
                              <span>No student records match the current filters.</span>
                              <button
                                type="button"
                                className="btn-secondary btn-xs"
                                onClick={() => {
                                  setBranchFilter("all");
                                  setStatusFilter("all");
                                  setSearchQuery("");
                                }}
                              >
                                Reset Filters
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ) : (
                      pageItems.map((student) => (
                        <tr
                          key={student.student_id}
                          onClick={() => handleSelectStudentForEdit(student)}
                          className={`clickable-row ${editingPodId === student.student_id ? "selected-row" : ""}`}
                        >
                          <td className="mono bold">{student.student_id}</td>
                          <td className="mono">{student.college_id || student.student_id.replace("POD-2027-", "B23EC")}</td>
                          <td>{String(student.branch || "").replace("B.Tech - ", "")}</td>
                          <td className="mono bold">{Number(student.cgpa || 0).toFixed(2)}</td>
                          <td className="mono">{student.live_backlogs ?? 0}</td>
                          <td>
                            <span className={`status-tag ${student.already_placed ? "placed" : "unplaced"}`}>
                              {student.placement_status || (student.already_placed ? "Placed" : "Unplaced")}
                            </span>
                          </td>
                          <td className="skills-cell">
                            {(student.skills || []).slice(0, 3).join(", ")}
                            {(student.skills || []).length > 3 ? "..." : ""}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn-edit-action"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectStudentForEdit(student);
                              }}
                              title="Edit this student record"
                            >
                              <Edit3 className="icon-xs" />
                              <span>Edit</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <RosterPaginationBar
                page={page}
                pageSize={pageSize}
                totalItems={totalItems}
                totalPages={totalPages}
                startIndex={startIndex}
                endIndex={endIndex}
                onPageChange={handleRosterPageChange}
                onPageSizeChange={setPageSize}
              />
            </>
          )}
        </div>
      </section>
      </PodexReveal>
    </div>
  );
}
