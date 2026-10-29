/// Ports of profile_page.dart (+ action_buttons.dart / profile_button.dart),
/// upload_page.dart, request_page.dart and activity_page.dart.
import { useEffect, useRef, useState } from "react";
import { BACKEND_URL, FILE_UPLOAD_LIMIT } from "../theme/constants";
import {
  localFileStore,
  remoteDataSource,
} from "../api/remoteDataSource";
import { useLoadable, useStore, useOptionalStore, type Loadable } from "../store/store";
import type { Branch, ConnectedApp, Course, FileType, SPActivity } from "../types";
import { fileTypeFromString } from "../types";
import { Loader } from "../components/Loader";
import { ConnectivityAwareFailureView } from "../components/ConnectivityAwareFailureView";
import { useSPSnackbar } from "../services/snackbar";
import { RequestedFileTabs } from "../components/FileTabs";
import { ErrorOutlineIcon, RefreshIcon } from "../components/icons";
import { useDestinationNav } from "../navigation/StudyPortalMain";
import { PageHead } from "./HomePages";
import { useUIHost } from "../components/uiHost";
import { useAuth } from "../auth/AuthContext";
import { secureStore } from "../services/storage";

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export function ProfilePage() {
  const store = useStore();
  const snackbar = useSPSnackbar();

  useEffect(() => {
    void store.getCurrentUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const userState = store.user;
  useEffect(() => {
    if (userState.status === "failure") snackbar(userState.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userState.status]);

  const [avatarFailed, setAvatarFailed] = useState(false);

  if (store.user.status === "loaded") {
    const user = store.user.data;
    const initial = user.name.trim().charAt(0).toUpperCase() || "A";
    return (
      <div className="sp-page sp-profile-page">
        {/* Peach banner header: full width! */}
        <div className="sp-profile-banner">
          <img
            src="/svgs/profile_background.svg"
            alt=""
            className="sp-profile-bg-svg"
          />
          <div className="sp-profile-banner-inner">
            <div className="sp-profile-circle-avatar">
              {user.avatar !== "" && !avatarFailed ? (
                <img
                  src={user.avatar}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span className="sp-profile-initial">{initial}</span>
              )}
            </div>
            <div className="sp-profile-details">
              <div className="sp-profile-name">{user.name.toUpperCase()}</div>
              <div className="sp-profile-email">{user.email}</div>
            </div>
          </div>
        </div>

        {/* Content container: action buttons + footer, centered! */}
        <div className="sp-profile-container">
          <div className="sp-profile-actions-wrapper">
            <ActionButtons />
            <div className="sp-profile-sdslabs-footer">
              <img src="/svgs/sdslabs.svg" alt="Made with ❤️ by SDSLabs" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (userState.status === "failure")
    return (
      <div className="sp-page">
        <ConnectivityAwareFailureView
          onRetry={() => void store.getCurrentUser()}
          onlineErrorBuilder={() => (
            <div className="sp-failure-view">
              <div className="column">
                <ErrorOutlineIcon size={64} className="err-icon" />
                <h3>Failed to load profile</h3>
                <p>{userState.message}</p>
                <button
                  onClick={() => void store.getCurrentUser()}
                  style={{
                    marginTop: 24,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    background: "#20284c",
                    color: "#fff",
                    padding: "12px 24px",
                    borderRadius: 20,
                    fontSize: 14,
                  }}
                >
                  <RefreshIcon size={18} /> Retry
                </button>
              </div>
            </div>
          )}
        />
      </div>
    );

  return <Loader />;
}

function ActionButtons() {
  const nav = useDestinationNav();
  const uiHost = useUIHost();
  const { logout } = useAuth();
  return (
    <div className="sp-action-buttons">
      <ProfileButtonRow
        icon="/svgs/upload.svg"
        mainText="Upload Files"
        subText="Have something to share?"
        onTap={() => nav.push({ type: "upload" })}
      />
      <ProfileButtonRow
        icon="/svgs/request.svg"
        mainText="Request Files"
        subText="Can't find something?"
        onTap={() => nav.push({ type: "request" })}
      />
      <ProfileButtonRow
        icon="/svgs/activity.svg"
        mainText="Activity"
        subText="Status of uploads and requests"
        onTap={() => nav.push({ type: "activity" })}
      />
      <ProfileButtonRow
        icon="/svgs/connected_apps.svg"
        mainText="Connected Apps"
        subText="AI agents with access to Study Portal"
        onTap={() => nav.push({ type: "connectedApps" })}
      />
      <ProfileButtonRow
        icon="/svgs/logout.svg"
        mainText="Logout"
        pink
        onTap={() => uiHost.showLogoutDialog(logout)}
      />
    </div>
  );
}

/** Logout confirmation dialog content (action_buttons.dart). */
export function LogoutDialogContent({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="sp-logout-dialog">
      <div className="row-icon">
        <img src="/svgs/logout.svg" alt="" />
        <span>Log out</span>
      </div>
      <p className="question">Are you sure you want to log out?</p>
      <div className="buttons">
        <button className="sp-outlined-btn grey" onClick={onCancel}>
          Go Back
        </button>
        <button className="sp-outlined-btn pink" onClick={onConfirm}>
          Confirm
        </button>
      </div>
    </div>
  );
}

function ProfileButtonRow({
  icon,
  mainText,
  subText,
  pink = false,
  onTap,
}: {
  icon: string;
  mainText: string;
  subText?: string;
  pink?: boolean;
  onTap: () => void;
}) {
  return (
    <button className="sp-profile-button" onClick={onTap}>
      <img src={icon} alt="" />
      <span className="texts">
        <span className={`main${pink ? " pink" : ""}`}>{mainText}</span>
        {subText != null && <span className="sub">{subText}</span>}
      </span>
      <svg
        className="chev"
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z" />
      </svg>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Shared form bits
// ---------------------------------------------------------------------------

interface SelectOption<T> {
  value: T;
  label: string;
}

function Dropdown<T>({
  value,
  options,
  placeholder,
  disabled = false,
  error,
  onChange,
}: {
  value: T | null;
  options: SelectOption<T>[];
  placeholder: string;
  disabled?: boolean;
  error?: string | null;
  onChange: (v: T) => void;
}) {
  const index =
    value == null
      ? -1
      : options.findIndex((o) => {
          if (o.value === value) return true;
          if (
            typeof o.value === "object" &&
            o.value != null &&
            typeof value === "object" &&
            value != null
          ) {
            const v1 = o.value as Record<string, unknown>;
            const v2 = value as Record<string, unknown>;
            if (v1.id != null && v2.id != null) return v1.id === v2.id;
            if (v1.courseCode != null && v2.courseCode != null)
              return v1.courseCode === v2.courseCode;
            if (v1.name != null && v2.name != null)
              return v1.name === v2.name;
          }
          return false;
        });
  return (
    <div>
      <div className="sp-select-wrapper">
        <select
          className={`sp-select${index < 0 ? " placeholder" : ""}`}
          value={index < 0 ? "" : index.toString()}
          disabled={disabled}
          onChange={(e) => {
            const idx = Number(e.target.value);
            if (!Number.isNaN(idx) && options[idx] != null)
              onChange(options[idx].value);
          }}
        >
          <option value="" hidden>
            {placeholder}
          </option>
          {options.map((o, i) => (
            <option key={i} value={i}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="sp-select-arrow">
          <svg width={28} height={28} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 10l5 5 5-5z" />
          </svg>
        </span>
      </div>
      {error != null && <div className="sp-field-error">{error}</div>}
    </div>
  );
}



// ---------------------------------------------------------------------------
// Upload page
// ---------------------------------------------------------------------------

interface PickedFile {
  name: string;
  size: number;
  bytes: Uint8Array;
}

function UploadPageInner() {
  const nav = useDestinationNav();
  const snackbar = useSPSnackbar();
  const uiHost = useUIHost();

  const activities = useLoadable(signal => remoteDataSource.getActivities(signal));
  const branches = useLoadable(signal => remoteDataSource.fetchBranches(signal));
  const ast = activities.state;
  const bst = branches.state;

  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedRequestName, setSelectedRequestName] = useState("None");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [fileType, setFileType] = useState<FileType>("notes");
  const [year, setYear] = useState<string>("");
  const [description, setDescription] = useState("");
  const { state: coursesState } = useLoadable(signal => selectedBranch
    ? remoteDataSource.fetchCourses(selectedBranch.id, undefined, signal)
    : Promise.resolve([]), selectedBranch?.id ?? null);
  const [uploading, setUploading] = useState(false);
  const uploadAbort = useRef<AbortController | null>(null);
  useEffect(() => () => uploadAbort.current?.abort(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function onPickFile(file: File) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      snackbar("Only PDFs are allowed");
      return;
    }
    if (file.size > FILE_UPLOAD_LIMIT) {
      snackbar("File size should be less than 200 MB");
      return;
    }
    void file.arrayBuffer().then((buf) => {
      setPickedFile({
        name: file.name,
        size: file.size,
        bytes: new Uint8Array(buf),
      });
    });
  }

  const sortedBranches =
    branches.state.status === "loaded"
      ? [...branches.state.data].sort((a, b) =>
          (a?.name ?? "").localeCompare(b?.name ?? ""),
        )
      : [];
  const sortedCourses =
    coursesState.status === "loaded"
      ? [...coursesState.data].sort((a, b) =>
          (a?.courseCode ?? "").localeCompare(b?.courseCode ?? ""),
        )
      : [];

  // Approved activities matching the selected course code — Select Request options.
  const pendingActivities =
    selectedCourse == null || ast.status !== "loaded"
      ? []
      : ast.data
          .filter(
            (a) =>
              a.status === "approved" &&
              a.name.split(" ")[0] === selectedCourse.courseCode.split(" ")[0],
          )
          .sort((a, b) => (a?.name ?? "").localeCompare(b?.name ?? ""));

  const currentYear = new Date().getFullYear();
  const parsedYear = parseInt(year.trim(), 10);
  const isYearValid =
    year.trim() !== "" &&
    !isNaN(parsedYear) &&
    parsedYear >= 1990 &&
    parsedYear <= currentYear;

  const canSubmit =
    selectedCourse != null &&
    description.trim() !== "" &&
    pickedFile != null &&
    pickedFile.name.trim() !== "" &&
    isYearValid;

  async function submit() {
    if (!canSubmit || uploading || pickedFile == null || selectedCourse == null)
      return;
    if (!isYearValid) {
      snackbar(`Please enter a valid year between 1990 and ${currentYear}`);
      return;
    }
    const sizeMb = pickedFile.size / (1024 * 1024);
    const maxMb = FILE_UPLOAD_LIMIT / (1024 * 1024);
    if (sizeMb > maxMb) {
      snackbar(`File size must be less than ${Math.floor(maxMb)} MB`);
      return;
    }
    setUploading(true);
    const controller = new AbortController();
    uploadAbort.current = controller;
    try {
      const { s3Url, fileId, fields, method } = await remoteDataSource.uploadFile({
        id: "", // arbitrary placeholder, not sent to server
        name: pickedFile.name.trim(),
        courseCode: selectedCourse.courseCode,
        s3Url: "",
        status: "",
        description: description.trim(),
        type: fileType,
        year: parsedYear,
        requestId: selectedRequestId,
        bytes: pickedFile.bytes,
        sizeBytes: pickedFile.size || pickedFile.bytes?.byteLength || 1024,
      }, controller.signal);
      await remoteDataSource.uploadFileToS3Bucket({
        id: fileId,
        name: pickedFile.name.trim(),
        courseCode: selectedCourse.courseCode,
        s3Url,
        status: "",
        description: description.trim(),
        type: fileType,
        year: parsedYear,
        requestId: selectedRequestId,
        bytes: pickedFile.bytes,
        sizeBytes: pickedFile.size || pickedFile.bytes?.byteLength || 1024,
        uploadFields: fields,
        uploadMethod: method,
      }, controller.signal);
      await remoteDataSource.uploadFileComplete(fileId, controller.signal);
      setUploading(false);
      uiHost.showSuccess({
        title: "File Upload Complete",
        message:
          "Our team will review the file before uploading it to the portal",
      });
    } catch (e) {
      setUploading(false);
      snackbar(controller.signal.aborted ? "Upload cancelled." : `Upload failed: ${String(e)}`);
    } finally {
      if (uploadAbort.current === controller) uploadAbort.current = null;
    }
  }

  if (uploading)
    return (
      <div className="sp-page">
        <PageHead title="Upload" onBack={nav.pop} />
        <Loader />
        <button type="button" className="sp-text-btn" onClick={() => uploadAbort.current?.abort()}>Cancel upload</button>
      </div>
    );

  return (
    <div className="sp-page">
      <PageHead title="Upload" onBack={nav.pop} />
        <ConnectivityAwareFailureView
          inline={false}
          onRetry={() => void activities.reload()}
          onlineErrorBuilder={() => {
            if (ast.status === "failure") {
              return (
                <div className="sp-failure-view">
                  <div className="column">
                    <ErrorOutlineIcon size={64} className="err-icon" />
                    <h3>Error loading activities</h3>
                    <p>{ast.message}</p>
                  </div>
                </div>
              );
            }
            return (
              <div
                className="sp-form-col"
                style={{
                  paddingTop: 8,
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f != null) onPickFile(f);
                    e.target.value = "";
                  }}
                />

                {pickedFile == null ? (
                  <button
                    className="sp-dropzone"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div style={{ height: 12 }} />
                    <img className="big" src="/svgs/upload_file.svg" alt="" />
                    <div className="pick-text">
                      Select file from your system
                    </div>
                    <div className="limit-text">
                      Maximum upload limit: 200MB
                    </div>
                    <div style={{ height: 12 }} />
                  </button>
                ) : (
                  <button
                    className="sp-dropzone file-picked"
                    onClick={() => {
                      void localFileStore
                        .openPickedFile(pickedFile.bytes)
                        .catch(() => snackbar("Error opening file"));
                    }}
                  >
                    <div className="picked-head">File Selected</div>
                    <div className="picked-row">
                      <img src="/svgs/upload_file_success.svg" alt="" />
                      <span className="picked-name">{pickedFile.name}</span>
                      <span
                        className="picked-close"
                        role="button"
                        aria-label="Remove file"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPickedFile(null);
                        }}
                      >
                        <svg width={24} height={24} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                        </svg>
                      </span>
                    </div>
                  </button>
                )}
                <div className="sp-format-note">*Supported format: PDF</div>

                <div className="sp-form-label">Department</div>
                {bst.status === "loading" ||
                bst.status === "initial" ? (
                  <div style={{ textAlign: "center" }}>
                    <div className="sp-spinner inline" />
                  </div>
                ) : bst.status === "failure" ? (
                  <div style={{ fontSize: 14 }}>
                    Error loading branches: {bst.message}
                  </div>
                ) : (
                  <Dropdown<Branch>
                    value={selectedBranch}
                    options={sortedBranches.map((b) => ({
                      value: b,
                      label: b.name,
                    }))}
                    placeholder="Select Department"
                    onChange={(b) => {
                      setSelectedBranch(b);
                      setSelectedCourse(null);
                      setSelectedRequestName("None");
                      setSelectedRequestId(null);
                    }}
                  />
                )}

                <div className="sp-form-label">Course Code</div>
                {selectedBranch == null ? (
                  <Dropdown<Course>
                    value={null}
                    options={[]}
                    placeholder="Select a department first"
                    disabled
                    onChange={() => {}}
                  />
                ) : coursesState.status === "loading" ? (
                  <div style={{ textAlign: "center" }}>
                    <div className="sp-spinner inline" />
                  </div>
                ) : coursesState.status === "failure" ? (
                  <div style={{ fontSize: 14 }}>
                    Error loading courses: {coursesState.message}
                  </div>
                ) : (
                  <Dropdown<Course>
                    value={selectedCourse}
                    options={sortedCourses.map((c) => ({
                      value: c,
                      label: `${c.courseCode} (${c.courseName})`,
                    }))}
                    placeholder="Select Course Code"
                    onChange={(c) => {
                      setSelectedCourse(c);
                      setSelectedRequestName("None");
                      setSelectedRequestId(null);
                    }}
                  />
                )}

                <div className="sp-form-label">Select Request</div>
                <div className="sp-select-wrapper">
                  <select
                    className={`sp-select${selectedRequestName === "None" ? " placeholder" : ""}`}
                    disabled={selectedCourse == null}
                    value={
                      pendingActivities.some((a) => a.name === selectedRequestName)
                        ? selectedRequestName
                        : "None"
                    }
                    onChange={(e) => {
                      const v = e.target.value;
                      setSelectedRequestName(v);
                      if (v === "None" || activities.state.status !== "loaded") {
                        setSelectedRequestId(null);
                      } else {
                        const found = activities.state.data.find(
                          (a) => a.name === v,
                        );
                        setSelectedRequestId(found?.id ?? null);
                      }
                    }}
                  >
                    <option value="None">None</option>
                    {pendingActivities.map((a) => (
                      <option key={a.id} value={a.name}>
                        {`${a.name} ${a.description}`}
                      </option>
                    ))}
                  </select>
                  <span className="sp-select-arrow">
                    <svg width={28} height={28} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M7 10l5 5 5-5z" />
                    </svg>
                  </span>
                </div>

                <div className="sp-form-label">Select File Type</div>
                <RequestedFileTabs filetype={setFileType} />

                <div className="sp-form-label">
                  Year <span style={{ color: "#ef4444" }}>*</span>
                </div>
                <input
                  type="number"
                  className="sp-input"
                  placeholder={`Eg: ${currentYear}`}
                  min={1990}
                  max={currentYear}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
                {year.trim() !== "" && parseInt(year.trim(), 10) > currentYear && (
                  <div style={{ color: "#ef4444", fontSize: 12, marginTop: 4 }}>
                    Year cannot be in the future (maximum {currentYear})
                  </div>
                )}
                {year.trim() !== "" && parseInt(year.trim(), 10) < 1990 && (
                  <div style={{ color: "#ef4444", fontSize: 12, marginTop: 4 }}>
                    Year must be 1990 or later
                  </div>
                )}

                <div className="sp-form-label">File Description</div>
                <textarea
                  className="sp-textarea"
                  placeholder=" Eg: Previous year quiz papers..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />

                <button
                  className={`sp-elev-btn${canSubmit ? " enabled" : ""}`}
                  style={{ height: 60 }}
                  disabled={!canSubmit}
                  onClick={() => void submit()}
                >
                  Submit
                </button>
              </div>
            );
          }}
        />
      </div>
  );
}

export function UploadPage() {
  return <UploadPageInner />;
}

// ---------------------------------------------------------------------------
// Request page
// ---------------------------------------------------------------------------

function RequestPageInner() {
  const nav = useDestinationNav();
  const snackbar = useSPSnackbar();
  const uiHost = useUIHost();
  const branches = useLoadable(signal => remoteDataSource.fetchBranches(signal));
  const rst = branches.state;

  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [fileType, setFileType] = useState<FileType>("notes");
  const [description, setDescription] = useState("");
  const { state: coursesState } = useLoadable(signal => selectedBranch
    ? remoteDataSource.fetchCourses(selectedBranch.id, undefined, signal)
    : Promise.resolve([]), selectedBranch?.id ?? null);
  const [submitting, setSubmitting] = useState(false);

  const sortedBranches =
    branches.state.status === "loaded"
      ? [...branches.state.data].sort((a, b) =>
          (a?.name ?? "").localeCompare(b?.name ?? ""),
        )
      : [];
  const sortedCourses =
    coursesState.status === "loaded"
      ? [...coursesState.data].sort((a, b) =>
          (a?.courseCode ?? "").localeCompare(b?.courseCode ?? ""),
        )
      : [];

  const canSubmit = selectedCourse != null && description !== "";

  async function submit() {
    if (!canSubmit || submitting || selectedCourse == null) return;
    setSubmitting(true);
    try {
      await remoteDataSource.sendFileRequest({
        name: selectedCourse.courseCode,
        type: fileType,
        description,
      });
      setSubmitting(false);
      nav.pop();
      uiHost.showSuccess({
        title: "File Request Complete",
        message: "Our team will try to get the requested file ASAP",
        checkStatus: true,
      });
    } catch (e) {
      setSubmitting(false);
      snackbar(`Request failed: ${String(e)}`);
    }
  }

  if (submitting)
    return (
      <div className="sp-page">
        <PageHead title="Request" onBack={nav.pop} />
        <Loader />
      </div>
    );

  return (
    <div className="sp-page">
      <PageHead title="Request" onBack={nav.pop} />
        <ConnectivityAwareFailureView
          onRetry={() => void branches.reload()}
          onlineErrorBuilder={() => (
            <div
              className="sp-form-col"
              style={{
                paddingTop: 8,
                display: "flex",
                flexDirection: "column",
                gap: 18,
              }}
            >
              <div className="sp-form-label">Department</div>
              {rst.status === "loading" ||
              rst.status === "initial" ? (
                <div style={{ textAlign: "center" }}>
                  <div className="sp-spinner inline" />
                </div>
              ) : rst.status === "failure" ? (
                <div style={{ fontSize: 14 }}>
                  Error loading branches: {rst.message}
                </div>
              ) : (
                <Dropdown<Branch>
                  value={selectedBranch}
                  options={sortedBranches.map((b) => ({
                    value: b,
                    label: b.name,
                  }))}
                  placeholder="Select Department"
                  onChange={(b) => {
                    setSelectedBranch(b);
                    setSelectedCourse(null);

                  }}
                />
              )}

              <div className="sp-form-label">Course Code</div>
              {selectedBranch == null ? (
                <Dropdown<Course>
                  value={null}
                  options={[]}
                  placeholder="Select a department first"
                  disabled
                  onChange={() => {}}
                />
              ) : coursesState.status === "loading" ? (
                <div style={{ textAlign: "center" }}>
                  <div className="sp-spinner inline" />
                </div>
              ) : coursesState.status === "failure" ? (
                <div style={{ fontSize: 14 }}>
                  Error loading courses: {coursesState.message}
                </div>
              ) : (
                <Dropdown<Course>
                  value={selectedCourse}
                  options={sortedCourses.map((c) => ({
                    value: c,
                    label: `${c.courseCode} (${c.courseName})`,
                  }))}
                  placeholder="Select Course Code"
                  onChange={(c) => setSelectedCourse(c)}
                />
              )}

              <div className="sp-form-label">Select File Type</div>
              <RequestedFileTabs filetype={setFileType} />

              <div className="sp-form-label">File Description</div>
              <textarea
                className="sp-textarea"
                placeholder=" Eg: Previous year quiz papers..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              <button
                className={`sp-elev-btn${canSubmit ? " enabled" : ""}`}
                style={{ height: 50 }}
                disabled={!canSubmit}
                onClick={() => void submit()}
              >
                Submit
              </button>
            </div>
          )}
        />
      </div>
  );
}

export function RequestPage() {
  return <RequestPageInner />;
}

// ---------------------------------------------------------------------------
// Activity page
// ---------------------------------------------------------------------------

type ActivityFilter = "all" | "pending" | "approved" | "rejected";

const ACTIVITY_FILTER_OPTIONS: { id: ActivityFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

type ActivityScope = "personal" | "all";

export function ActivityPage() {
  const nav = useDestinationNav();
  const store = useOptionalStore();
  const activities = useLoadable(signal => remoteDataSource.getActivities(signal));
  const [scope, setScope] = useState<ActivityScope>("personal");
  const [filter, setFilter] = useState<ActivityFilter>("pending");
  const ast = activities.state;

  const currentUser =
    (store?.user?.status === "loaded" ? store.user.data : null) ??
    secureStore.getUserData();

  const isActivityMine = (a: SPActivity): boolean => {
    if (a.isSelf !== undefined) return a.isSelf;
    if (!currentUser) return false;
    if (a.userId && currentUser.id && a.userId === currentUser.id) return true;
    if (
      a.userEmail &&
      currentUser.email &&
      a.userEmail.toLowerCase() === currentUser.email.toLowerCase()
    ) {
      return true;
    }
    return false;
  };

  if (ast.status === "initial" || ast.status === "loading") {
    return (
      <div className="sp-page">
        <PageHead title="Activity" onBack={nav.pop} />
        <Loader />
      </div>
    );
  }

  if (ast.status === "failure")
    return (
      <div className="sp-page">
        <PageHead title="Activity" onBack={nav.pop} />
        <ConnectivityAwareFailureView
          onRetry={() => void activities.reload()}
          onlineErrorBuilder={() => (
            <div className="sp-failure-view">
              <div className="column">
                <ErrorOutlineIcon size={64} className="err-icon" />
                <h3>Error loading activities</h3>
                <p>{ast.message}</p>
              </div>
            </div>
          )}
        />
      </div>
    );

  const scoped = ast.data.filter((e) =>
    scope === "personal" ? isActivityMine(e) : true,
  );

  const filtered = scoped
    .filter((e) => (filter === "all" ? true : e.status.toLowerCase() === filter))
    .sort((a, b) =>
      (a?.name?.toLowerCase() ?? "").localeCompare(b?.name?.toLowerCase() ?? ""),
    );

  return (
    <div className="sp-page">
      <PageHead title="Activity" onBack={nav.pop} />
        <div className="sp-activity-controls">
          <div
            className="sp-segmented sp-activity-scope-segmented"
            role="tablist"
            aria-label="Activity Scope"
          >
            <button
              role="tab"
              aria-selected={scope === "personal"}
              className={`seg${scope === "personal" ? " selected" : ""}`}
              onClick={() => setScope("personal")}
            >
              My Activity
            </button>
            <button
              role="tab"
              aria-selected={scope === "all"}
              className={`seg${scope === "all" ? " selected" : ""}`}
              onClick={() => setScope("all")}
            >
              All Activity
            </button>
          </div>

          <div
            className="sp-segmented"
            role="tablist"
            aria-label="Activity Status"
          >
            {ACTIVITY_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                role="tab"
                aria-selected={filter === opt.id}
                className={`seg${filter === opt.id ? " selected" : ""}`}
                onClick={() => setFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="sp-section-empty">
            <span className="big">
              No {filter === "all" ? "" : filter}{" "}
              {scope === "personal" ? "personal " : ""}activity
            </span>
            <span>
              {scope === "personal"
                ? "Uploads, requests, and reports you submit will appear here."
                : "No community uploads, requests, or reports found."}
            </span>
          </div>
        ) : (
          filtered.map((a) => (
            <ActivityCard
              key={a.id}
              activity={a}
              isMine={isActivityMine(a)}
            />
          ))
        )}
        <div style={{ height: 10 }} />
      </div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  approved: "approved",
  rejected: "rejected",
  pending: "pending",
};

function ActivityCard({
  activity,
  isMine,
}: {
  activity: SPActivity;
  isMine: boolean;
}) {
  const kind = activity.kind ?? "upload";
  const submitter = isMine ? "You" : activity.userName || "IITR Student";

  return (
    <div className="sp-activity-card">
      <FileTypeBox type={fileTypeFromString(activity.type)} />
      <div className="texts">
        <div className="name">{activity.name}</div>
        {activity.description && (
          <div className="desc">{activity.description}</div>
        )}
      </div>
      <div className="sp-activity-right">
        <span className={`sp-kind-badge kind-${kind}`}>
          {kind === "upload" && (
            <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M24 15V22C24 22.5304 23.7893 23.0391 23.4142 23.4142C23.0391 23.7893 22.5304 24 22 24H2C1.46957 24 0.960859 23.7893 0.585786 23.4142C0.210714 23.0391 0 22.5304 0 22V15C0 14.7348 0.105357 14.4804 0.292893 14.2929C0.48043 14.1054 0.734784 14 1 14C1.26522 14 1.51957 14.1054 1.70711 14.2929C1.89464 14.4804 2 14.7348 2 15V22H22V15C22 14.7348 22.1054 14.4804 22.2929 14.2929C22.4804 14.1054 22.7348 14 23 14C23.2652 14 23.5196 14.1054 23.7071 14.2929C23.8946 14.4804 24 14.7348 24 15ZM7.7075 6.7075L11 3.41375V15C11 15.2652 11.1054 15.5196 11.2929 15.7071C11.4804 15.8946 11.7348 16 12 16C12.2652 16 12.5196 15.8946 12.7071 15.7071C12.8946 15.5196 13 15.2652 13 15V3.41375L16.2925 6.7075C16.4801 6.89514 16.7346 7.00056 17 7.00056C17.2654 7.00056 17.5199 6.89514 17.7075 6.7075C17.8951 6.51986 18.0006 6.26537 18.0006 6C18.0006 5.73464 17.8951 5.48014 17.7075 5.2925L12.7075 0.292501C12.6146 0.199524 12.5043 0.125765 12.3829 0.0754411C12.2615 0.0251168 12.1314 -0.000785828 12 -0.000785828C11.8686 -0.000785828 11.7385 0.0251168 11.6171 0.0754411C11.4957 0.125765 11.3854 0.199524 11.2925 0.292501L6.2925 5.2925C6.10486 5.48014 5.99944 5.73464 5.99944 6C5.99944 6.26537 6.10486 6.51986 6.2925 6.7075C6.48014 6.89514 6.73464 7.00056 7 7.00056C7.26536 7.00056 7.51986 6.89514 7.7075 6.7075Z" />
            </svg>
          )}
          {kind === "request" && (
            <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M24 15V22C24 22.5304 23.7893 23.0391 23.4142 23.4142C23.0391 23.7893 22.5304 24 22 24H2C1.46957 24 0.960859 23.7893 0.585786 23.4142C0.210714 23.0391 0 22.5304 0 22V15C0 14.7348 0.105357 14.4804 0.292893 14.2929C0.48043 14.1054 0.734784 14 1 14C1.26522 14 1.51957 14.1054 1.70711 14.2929C1.89464 14.4804 2 14.7348 2 15V22H22V15C22 14.7348 22.1054 14.4804 22.2929 14.2929C22.4804 14.1054 22.7348 14 23 14C23.2652 14 23.5196 14.1054 23.7071 14.2929C23.8946 14.4804 24 14.7348 24 15ZM11.2925 15.7075C11.3854 15.8005 11.4957 15.8742 11.6171 15.9246C11.7385 15.9749 11.8686 16.0008 12 16.0008C12.1314 16.0008 12.2615 15.9749 12.3829 15.9246C12.5043 15.8742 12.6146 15.8005 12.7075 15.7075L17.7075 10.7075C17.8004 10.6146 17.8741 10.5043 17.9244 10.3829C17.9747 10.2615 18.0006 10.1314 18.0006 10C18.0006 9.8686 17.9747 9.7385 17.9244 9.6171C17.8741 9.49571 17.8004 9.38541 17.7075 9.2925C17.6146 9.19959 17.5043 9.12589 17.3829 9.07561C17.2615 9.02532 17.1314 8.99944 17 8.99944C16.8686 8.99944 16.7385 9.02532 16.6171 9.07561C16.4957 9.12589 16.3854 9.19959 16.2925 9.2925L13 12.5863V1C13 0.734784 12.8946 0.48043 12.7071 0.292893C12.5196 0.105357 12.2652 0 12 0C11.7348 0 11.4804 0.105357 11.2929 0.292893C11.1054 0.48043 11 0.734784 11 1V12.5863L7.7075 9.2925C7.51986 9.10486 7.26536 8.99944 7 8.99944C6.73464 8.99944 6.48014 9.10486 6.2925 9.2925C6.48014 9.48014 5.99944 9.73464 5.99944 10C5.99944 10.2654 6.10486 10.5199 6.2925 10.7075L11.2925 15.7075Z" />
            </svg>
          )}
          {kind === "report" && (
            <svg width={13} height={13} viewBox="0 0 14 13" fill="currentColor" aria-hidden="true">
              <path d="M13.8 10.7557L8.33437 1.26379C8.19779 1.03124 8.00281 0.838428 7.76875 0.704454C7.53469 0.57048 7.26969 0.5 7 0.5C6.73031 0.5 6.4653 0.57048 6.23124 0.704454C5.99719 0.838428 5.8022 1.03124 5.66562 1.26379L0.199999 10.7557C0.0685841 10.9806 -0.000671387 11.2364 -0.000671387 11.4969C-0.000671387 11.7574 0.0685841 12.0132 0.199999 12.2382C0.334831 12.4721 0.52948 12.666 0.763975 12.7999C0.998469 12.9338 1.26436 13.0028 1.53437 13H12.4656C12.7354 13.0026 13.0011 12.9334 13.2353 12.7996C13.4696 12.6657 13.664 12.4719 13.7987 12.2382C13.9304 12.0134 13.9998 11.7576 14 11.4971C14.0003 11.2366 13.9312 10.9807 13.8 10.7557ZM6.5 5.50004C6.5 5.36743 6.55268 5.24026 6.64645 5.14649C6.74021 5.05272 6.86739 5.00004 7 5.00004C7.13261 5.00004 7.25978 5.05272 7.35355 5.14649C7.44732 5.24026 7.5 5.36743 7.5 5.50004V8.00004C7.5 8.13265 7.44732 8.25983 7.35355 8.35359C7.25978 8.44736 7.13261 8.50004 7 8.50004C6.86739 8.50004 6.74021 8.44736 6.64645 8.35359C6.55268 8.25983 6.5 8.13265 6.5 8.00004V5.50004ZM7 11C6.85166 11 6.70666 10.9561 6.58332 10.8736C6.45998 10.7912 6.36385 10.6741 6.30709 10.5371C6.25032 10.4 6.23547 10.2492 6.26441 10.1037C6.29335 9.95824 6.36478 9.8246 6.46967 9.71971C6.57456 9.61482 6.7082 9.54339 6.85368 9.51445C6.99917 9.48551 7.14997 9.50037 7.28701 9.55713C7.42406 9.6139 7.54119 9.71003 7.6236 9.83336C7.70601 9.9567 7.75 10.1017 7.75 10.25C7.75 10.449 7.67098 10.6397 7.53033 10.7804C7.38968 10.921 7.19891 11 7 11Z" />
            </svg>
          )}
          <span>{kind === "request" ? "Request" : kind === "report" ? "Report" : "Upload"}</span>
        </span>
        <span className="sp-activity-submitted-by">
          Submitted by <strong className="submitter">{submitter}</strong>
        </span>
      </div>
    </div>
  );
}

const FILE_TYPE_META: Record<FileType, { color: string; title: string }> = {
  notes: { color: "#386ED3", title: "NOTES" },
  book: { color: "#CF4141", title: "BOOK" },
  other: { color: "#892DD1", title: "OTHER" },
  pyq: { color: "#0F871D", title: "PYQS" },
  tutorial: { color: "#946F11", title: "TUT" },
};

function FileTypeBox({ type }: { type: FileType }) {
  const m = FILE_TYPE_META[type];
  return (
    <div className="sp-file-type-icon" style={{ background: m.color }}>
      {m.title}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Connected apps (MCP grants)
// ---------------------------------------------------------------------------

function formatDate(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function ConnectedAppsPage() {
  const nav = useDestinationNav();
  const snackbar = useSPSnackbar();
  const apps = useLoadable(signal => remoteDataSource.getConnectedApps(signal));
  const [revoking, setRevoking] = useState<string | null>(null);
  const st = apps.state;

  async function revoke(app: ConnectedApp) {
    setRevoking(app.clientId);
    try {
      await remoteDataSource.revokeConnectedApp(app.clientId);
      snackbar(`Disconnected ${app.name}`);
      void apps.reload();
    } catch (e) {
      snackbar(e instanceof Error ? e.message : "Failed to disconnect app");
    } finally {
      setRevoking(null);
    }
  }

  let body;
  if (st.status === "initial" || st.status === "loading") {
    body = <Loader />;
  } else if (st.status === "failure") {
    body = (
      <ConnectivityAwareFailureView
        onRetry={() => void apps.reload()}
        onlineErrorBuilder={() => (
          <div className="sp-failure-view">
            <div className="column">
              <ErrorOutlineIcon size={64} className="err-icon" />
              <h3>Failed to load connected apps</h3>
              <p>{st.message}</p>
            </div>
          </div>
        )}
      />
    );
  } else if (st.data.length === 0) {
    body = (
      <p className="sp-connected-empty">
        No AI agents are connected. Add <code>{`${BACKEND_URL}/mcp`}</code> as an MCP server in
        Claude, Cursor or another agent to search and read Study Portal files from there.
      </p>
    );
  } else {
    body = (
      <ul className="sp-connected-list">
        {st.data.map(app => (
          <li key={app.clientId} className="sp-connected-item">
            <div className="texts">
              <span className="name">{app.name}</span>
              <span className="meta">
                Connected {formatDate(app.connectedAt)} · Last used {formatDate(app.lastUsedAt)}
              </span>
            </div>
            <button
              className="sp-outlined-btn pink"
              disabled={revoking === app.clientId}
              onClick={() => void revoke(app)}
            >
              {revoking === app.clientId ? "Disconnecting…" : "Disconnect"}
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="sp-page">
      <PageHead title="Connected Apps" onBack={nav.pop} />
      <div className="sp-connected-page">{body}</div>
    </div>
  );
}
