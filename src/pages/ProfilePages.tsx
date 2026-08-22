/// Ports of profile_page.dart (+ action_buttons.dart / profile_button.dart),
/// upload_page.dart, request_page.dart and activity_page.dart.
import { useEffect, useRef, useState } from "react";
import { FILE_UPLOAD_LIMIT } from "../theme/constants";
import {
  localFileStore,
  remoteDataSource,
} from "../api/remoteDataSource";
import { useLoadable, useStore, type Loadable } from "../store/store";
import type { Branch, Course, FileType, SPActivity } from "../types";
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

  if (store.user.status === "loaded") {
    const user = store.user.data;
    return (
      <div className="sp-page">
        <div style={{ marginBottom: 28 }}>
          <div className="sp-page-title">Profile</div>
          <div className="sp-page-subtitle">
            Your account and everything you contribute.
          </div>
        </div>
        <div className="sp-profile-layout">
          <div>
            <div className="sp-profile-hero">
              <div className="sp-circle-avatar">
                {user.avatar !== "" ? (
                  <img src={user.avatar} alt="" />
                ) : (
                  <svg
                    width={40}
                    height={40}
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="person-fallback"
                    aria-hidden="true"
                  >
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                )}
              </div>
              <div className="sp-profile-id">
                <div className="name">{user.name}</div>
                <div className="email">{user.email}</div>
                <span className="enrollment">
                  Enrollment {user.enrollmentNumber}
                </span>
              </div>
            </div>
          </div>
          <ActionButtons />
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
  const index = value == null ? -1 : options.findIndex((o) => o.value === value);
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

/// Title row with padded heading + trailing close icon
/// (upload_page.dart / request_page.dart app bars).
function CloseHeaderRow({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="sp-appbar">
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          padding: 16,
        }}
      >
        <span className="sp-appbar-title w600">{title}</span>
        <span style={{ flex: 1 }} />
        <button className="sp-appbar-close" onClick={onClose} aria-label="Close">
          <img src="/svgs/close_button.svg" alt="" width={24} height={24} />
        </button>
      </div>
    </header>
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

  const activities = useLoadable(() => remoteDataSource.getActivities());
  const branches = useLoadable(() => remoteDataSource.fetchBranches());
  const ast = activities.state;
  const bst = branches.state;

  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedRequestName, setSelectedRequestName] = useState("None");
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [fileType, setFileType] = useState<FileType>("notes");
  const [description, setDescription] = useState("");
  const [coursesState, setCoursesState] = useState<Loadable<Course[]>>({
    status: "initial",
  });
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function pickBranch(branchId: number) {
    setCoursesState({ status: "loading" });
    void remoteDataSource
      .fetchCourses(branchId)
      .then(
        (list) => setCoursesState({ status: "loaded", data: list }),
        (e) => setCoursesState({ status: "failure", message: String(e) }),
      );
  }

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
      ? [...branches.state.data].sort((a, b) => a.name.localeCompare(b.name))
      : [];
  const sortedCourses =
    coursesState.status === "loaded"
      ? [...coursesState.data].sort((a, b) =>
          a.courseCode.localeCompare(b.courseCode),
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
          .sort((a, b) => a.name.localeCompare(b.name));

  const canSubmit =
    selectedCourse != null &&
    description.trim() !== "" &&
    pickedFile != null &&
    pickedFile.name.trim() !== "";

  async function submit() {
    if (!canSubmit || uploading || pickedFile == null || selectedCourse == null)
      return;
    const sizeMb = pickedFile.size / (1024 * 1024);
    const maxMb = FILE_UPLOAD_LIMIT / (1024 * 1024);
    if (sizeMb > maxMb) {
      snackbar(`File size must be less than ${Math.floor(maxMb)} MB`);
      return;
    }
    setUploading(true);
    try {
      const { s3Url, fileId } = await remoteDataSource.uploadFile({
        id: 0, // arbitrary, unused
        name: pickedFile.name.trim(),
        courseCode: selectedCourse.courseCode,
        s3Url: "",
        status: "",
        description: description.trim(),
        type: fileType,
        requestId: selectedRequestId,
        bytes: pickedFile.bytes,
      });
      await remoteDataSource.uploadFileToS3Bucket({
        id: fileId,
        name: pickedFile.name.trim(),
        courseCode: selectedCourse.courseCode,
        s3Url,
        status: "",
        description: description.trim(),
        type: fileType,
        bytes: pickedFile.bytes,
      });
      await remoteDataSource.uploadFileComplete(fileId);
      setUploading(false);
      uiHost.showSuccess({
        title: "File Upload Complete",
        message:
          "Our team will review the file before uploading it to the portal",
      });
    } catch (e) {
      setUploading(false);
      snackbar(`Upload failed: ${String(e)}`);
    }
  }

  if (uploading)
    return (
      <>
        <CloseHeaderRow title="Upload" onClose={nav.pop} />
        <Loader />
      </>
    );

  return (
    <>
      <CloseHeaderRow title="Upload" onClose={nav.pop} />
      <div className="sp-page">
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
                      pickBranch(b.id);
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
                <select
                  className={`sp-select${selectedRequestName === "None" ? " placeholder" : ""}`}
                  style={{
                    borderRadius: 8,
                    boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
                    cursor: selectedCourse != null ? "pointer" : "default",
                    opacity: selectedCourse != null ? 1 : 0.55,
                  }}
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
    </>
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
  const branches = useLoadable(() => remoteDataSource.fetchBranches());
  const rst = branches.state;

  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [fileType, setFileType] = useState<FileType>("notes");
  const [description, setDescription] = useState("");
  const [coursesState, setCoursesState] = useState<Loadable<Course[]>>({
    status: "initial",
  });
  const [submitting, setSubmitting] = useState(false);

  const sortedBranches =
    branches.state.status === "loaded"
      ? [...branches.state.data].sort((a, b) => a.name.localeCompare(b.name))
      : [];
  const sortedCourses =
    coursesState.status === "loaded"
      ? [...coursesState.data].sort((a, b) =>
          a.courseCode.localeCompare(b.courseCode),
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
      <>
        <CloseHeaderRow title="Request" onClose={nav.pop} />
        <Loader />
      </>
    );

  return (
    <>
      <CloseHeaderRow title="Request" onClose={nav.pop} />
      <div className="sp-page">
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
                    setCoursesState({ status: "loading" });
                    void remoteDataSource
                      .fetchCourses(b.id)
                      .then(
                        (list) =>
                          setCoursesState({ status: "loaded", data: list }),
                        (e) =>
                          setCoursesState({
                            status: "failure",
                            message: String(e),
                          }),
                      );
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
    </>
  );
}

export function RequestPage() {
  return <RequestPageInner />;
}

// ---------------------------------------------------------------------------
// Activity page
// ---------------------------------------------------------------------------

export function ActivityPage() {
  const nav = useDestinationNav();
  const activities = useLoadable(() => remoteDataSource.getActivities());
  const [filter, setFilter] = useState<"pending" | "approved">("pending");
  const ast = activities.state;

  if (ast.status === "initial" || ast.status === "loading") return <Loader />;

  if (ast.status === "failure")
    return (
      <>
        <PageHead title="Activity" trail={["Profile", "Activity"]} />
        <div className="sp-page" style={{ paddingTop: 0 }}>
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
      </>
    );

  const filtered = ast.data
    .filter((e) => e.status.toLowerCase() === filter)
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));

  return (
    <>
      {/* Loaded activity page keeps the implied leading back arrow. */}
      <PageHead title="Activity" trail={["Profile", "Activity"]} />
      <div className="sp-page" style={{ paddingTop: 0 }}>
        <div style={{ marginBottom: 18 }}>
          <div className="sp-segmented" role="tablist">
            {(["pending", "approved"] as const).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                className={`seg${filter === f ? " selected" : ""}`}
                onClick={() => setFilter(f)}
              >
                {f === "pending" ? "Pending" : "Approved"}
              </button>
            ))}
          </div>
        </div>
        {filtered.length === 0 ? (
          <div className="sp-section-empty">
            <span className="big">No {filter} activity</span>
            <span>Uploads and requests you submit will appear here.</span>
          </div>
        ) : (
          filtered.map((a) => <ActivityCard key={a.id} activity={a} />)
        )}
        <div style={{ height: 10 }} />
      </div>
    </>
  );
}

const STATUS_LABEL: Record<string, string> = {
  approved: "approved",
  rejected: "rejected",
  pending: "pending",
};

function ActivityCard({ activity }: { activity: SPActivity }) {
  const status = STATUS_LABEL[activity.status.toLowerCase()] ?? activity.status;
  return (
    <div className="sp-activity-card">
      <FileTypeBox type={fileTypeFromString(activity.type)} />
      <div className="texts">
        <div className="name">{activity.name}</div>
        <div className="desc">{activity.description}</div>
      </div>
      <span className={`sp-status-badge ${status}`}>{status}</span>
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
