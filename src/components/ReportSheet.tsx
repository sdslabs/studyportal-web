/// Port of show_report_sheet.dart — modal bottom sheet for reporting a file.
import { useState } from "react";
import type { ReportType, SPFile } from "../types";
import { remoteDataSource } from "../api/remoteDataSource";
import { useSPSnackbar } from "../services/snackbar";
import { SPMaterialButton } from "./SPMaterialButton";
import { CheckBoxIcon, CheckBoxOutlineBlankIcon } from "./icons";
import { useUIHost } from "./uiHost";

const REPORT_TYPES: { type: ReportType; label: string }[] = [
  { type: "brokenLink", label: "Broken Link" },
  { type: "wrongContent", label: "Wrong Content" },
  { type: "duplicate", label: "Duplicate" },
  { type: "lowQuality", label: "Low Quality" },
  { type: "wrongLocation", label: "Wrong Location" },
  { type: "other", label: "Other" },
];

export function ReportSheet({
  file,
  onClose,
}: {
  file: SPFile;
  onClose: () => void;
}) {
  const snackbar = useSPSnackbar();
  const uiHost = useUIHost();
  const [selected, setSelected] = useState<Set<ReportType>>(new Set());
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isSubmitEnabled =
    selected.size > 0 && !(selected.has("other") && description.trim() === "");

  function toggle(type: ReportType) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  async function submit() {
    if (!isSubmitEnabled || submitting) return;
    setSubmitting(true);
    try {
      await remoteDataSource.fileReport({
        fileId: file.id,
        types: Array.from(selected),
        description: description.trim(),
      });
      onClose();
      uiHost.showSuccess({
        title: "Report Submitted",
        message: "Our team will review your report shortly",
      });
    } catch (e) {
      setSubmitting(false);
      const msg = e instanceof Error ? e.message : String(e);
      snackbar(msg);
    }
  }

  return (
    <div className="sp-sheet" onClick={(e) => e.stopPropagation()}>
      <div className="sp-report-sheet">
        <div className="head">
          <h2>Report File</h2>
          <button
            className="sp-icon-btn"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close"
          >
            <img src="/svgs/close_button.svg" alt="" width={24} height={24} />
          </button>
        </div>
        <div className="filename">{file.name}</div>

        <div className="reason-label">
          Select reason(s) for reporting this file:
        </div>
        <div className="sp-report-chips">
          {REPORT_TYPES.map(({ type, label }) => {
            const isSelected = selected.has(type);
            return (
              <button
                key={type}
                className={`sp-report-chip${isSelected ? " selected" : ""}`}
                onClick={() => toggle(type)}
              >
                {isSelected ? (
                  <CheckBoxIcon size={16} />
                ) : (
                  <CheckBoxOutlineBlankIcon size={16} />
                )}
                <span style={{ fontWeight: isSelected ? 600 : 400 }}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="sp-report-desc-label">
          {selected.has("other") ? (
            <>
              Please specify the issue <span style={{ color: "#ef4444" }}>*</span>
            </>
          ) : (
            "Report description (Optional)"
          )}
        </div>
        <textarea
          className="sp-textarea"
          style={{ minHeight: 110 }}
          placeholder={
            selected.has("other")
              ? "Specify what the issue is in detail..."
              : "Eg: Previous year quiz papers..."
          }
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          readOnly={submitting}
        />

        {submitting ? (
          <div style={{ marginTop: 24 }}>
            <div className="sp-spinner inline" />
          </div>
        ) : (
          <SPMaterialButton
            text="Submit Report"
            onTap={isSubmitEnabled ? () => void submit() : null}
            disabled={!isSubmitEnabled}
          />
        )}
      </div>
    </div>
  );
}
