import { useRef, useState } from "react";
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { apiFetch } from "../utils/api";

const SAMPLE_CSV_CONTENT = [
  "pod_id,branch,cgpa,backlogs,projects,internships,skills,status",
  'POD-2027-9101,Computer Science and Engineering,8.85,0,3,1,"Python, FastAPI, React, Docker",Unplaced - Eligible',
  'POD-2027-9102,Electronics and Communication Engineering,8.12,0,2,1,"STM32, RTOS, Embedded C, KiCad",Unplaced - Eligible',
].join("\n");

function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseCsvPreview(text) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [], totalRows: 0 };

  const headers = parseCsvLine(lines[0]);
  const dataLines = lines.slice(1);
  const sampleRows = dataLines.slice(0, 5).map((line) => parseCsvLine(line));

  return {
    headers,
    rows: sampleRows,
    totalRows: dataLines.length,
  };
}

export function CsvUploadModal({ isOpen, onClose, onUploadComplete }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState({ headers: [], rows: [], totalRows: 0 });
  const [overwrite, setOverwrite] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const resetModalState = () => {
    setSelectedFile(null);
    setPreview({ headers: [], rows: [], totalRows: 0 });
    setOverwrite(false);
    setErrorMsg("");
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    resetModalState();
    onClose();
  };

  const handleFilePicked = async (file) => {
    setErrorMsg("");
    setResult(null);
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setErrorMsg("Please select a valid .csv file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("CSV file exceeds the 5 MB size limit.");
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCsvPreview(text);
      if (parsed.headers.length === 0 || parsed.totalRows === 0) {
        setErrorMsg("The selected CSV has no data rows.");
        return;
      }
      setSelectedFile(file);
      setPreview(parsed);
    } catch {
      setErrorMsg("Could not read the selected CSV file.");
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "podex_students_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg("Please select a .csv file first.");
      return;
    }

    setUploading(true);
    setErrorMsg("");
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("overwrite", overwrite ? "true" : "false");

      const res = await apiFetch("/api/admin/students/upload-csv", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.detail || `CSV upload failed (HTTP ${res.status}).`);
        return;
      }
      setResult(data);
      if (onUploadComplete) {
        onUploadComplete(data);
      }
    } catch {
      setErrorMsg("Unable to reach /api/admin/students/upload-csv.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal-card wide-modal csv-upload-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Bulk Upload Students CSV</h3>
            <p className="modal-sub">
              Placement Cell Faculty import to Podex <code>pod_students</code> database
            </p>
          </div>
          <button type="button" className="btn-close" onClick={handleClose} aria-label="Close modal">
            <X className="icon-sm" />
          </button>
        </div>

        <form onSubmit={handleUploadSubmit} className="csv-upload-form">
          <div className="csv-template-bar">
            <div className="csv-template-info">
              <FileSpreadsheet className="icon-sm text-accent" />
              <span>
                Expected columns: <code>pod_id, branch, cgpa, backlogs, projects, internships, skills, status</code>
              </span>
            </div>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={handleDownloadTemplate}
            >
              <Download className="icon-xs" />
              <span>Download Sample CSV</span>
            </button>
          </div>

          <label
            className="csv-dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer?.files?.[0];
              if (dropped) handleFilePicked(dropped);
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="csv-file-input"
              onChange={(e) => handleFilePicked(e.target.files?.[0])}
            />
            <Upload className="icon-md text-accent" />
            <div className="csv-dropzone-text">
              <strong>{selectedFile ? selectedFile.name : "Choose a .csv file or drag & drop here"}</strong>
              <span>
                {selectedFile
                  ? `${preview.totalRows} data rows detected (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                  : "UTF-8 CSV up to 5 MB"}
              </span>
            </div>
          </label>

          <label className="csv-overwrite-toggle">
            <input
              type="checkbox"
              checked={overwrite}
              onChange={(e) => setOverwrite(e.target.checked)}
            />
            <span>
              <strong>Overwrite existing Pod IDs</strong> (when unchecked, duplicate Pod IDs are skipped)
            </span>
          </label>

          {errorMsg && (
            <div className="feedback-alert error" role="alert">
              <AlertCircle className="icon-sm" />
              <span>{errorMsg}</span>
            </div>
          )}

          {preview.rows.length > 0 && !result && (
            <div className="csv-preview-box">
              <div className="csv-preview-header">
                <span>Preview (first {preview.rows.length} of <strong className="tabular-nums">{preview.totalRows}</strong> rows)</span>
              </div>
              <div className="table-wrapper">
                <table className="roster-table csv-preview-table">
                  <thead>
                    <tr>
                      {preview.headers.map((h, idx) => (
                        <th key={`${h}-${idx}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {preview.headers.map((_, cIdx) => (
                          <td key={cIdx} className="tabular-nums">
                            {row[cIdx] ?? ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result && (
            <div className="csv-result-box">
              <div className="feedback-alert success">
                <CheckCircle2 className="icon-sm" />
                <span>
                  Processed <strong>{result.filename}</strong> ({result.total_rows} rows)
                </span>
              </div>
              <div className="csv-summary-grid">
                <div className="csv-summary-stat">
                  <span className="csv-stat-num tabular-nums">{result.added}</span>
                  <span className="csv-stat-label">Added</span>
                </div>
                <div className="csv-summary-stat">
                  <span className="csv-stat-num tabular-nums">{result.updated}</span>
                  <span className="csv-stat-label">Updated</span>
                </div>
                <div className="csv-summary-stat">
                  <span className="csv-stat-num tabular-nums">{result.skipped}</span>
                  <span className="csv-stat-label">Skipped</span>
                </div>
                <div className="csv-summary-stat">
                  <span className="csv-stat-num tabular-nums">{result.errors?.length || 0}</span>
                  <span className="csv-stat-label">Errors</span>
                </div>
              </div>

              {result.errors?.length > 0 && (
                <div className="csv-errors-list">
                  <strong>Row-Level Validation Errors:</strong>
                  <ul>
                    {result.errors.map((err, idx) => (
                      <li key={idx}>
                        Row {err.row} {err.pod_id ? `(${err.pod_id})` : ""}: {err.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="modal-footer">
            <div className="demo-notice">
              <span>Restricted to Placement Cell Faculty (CGPU)</span>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={handleClose}>
                {result ? "Done" : "Cancel"}
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={!selectedFile || uploading}
              >
                <Upload className="icon-xs" />
                <span>{uploading ? "Uploading & Syncing..." : "Upload & Import Students"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
