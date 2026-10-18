/// Port of lib/features/studymaterial/data/datasources/remote_data_source.dart
import { BACKEND_URL, MOCK_BACKEND } from "../theme/constants";
import { mockRemote } from "./mock";
import { prefs, downloadedNames } from "../services/storage";
import {
  fileFromJson,
  type Branch,
  type Course,
  type SPActivity,
  type SPFile,
  type SPRequest,
  type ReportType,
  type FileResponseDTO,
  type CourseResponseDTO,
  type ActivityResponseDTO,
  REPORT_TYPE_TO_STRING,
} from "../types";
import {
  StorageException,
  ServerException,
  httpClient,
  type SPResponse,
} from "./client";

function dataEnvelope(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUUID(val: unknown): boolean {
  return typeof val === "string" && UUID_REGEX.test(val);
}

async function transport(
  method: string,
  url: string,
  body?: string,
  authenticated = false,
): Promise<SPResponse> {
  switch (method) {
    case "GET":
      return httpClient.get(url, authenticated);
    case "POST":
      return httpClient.post(url, body, authenticated);
    case "PATCH":
      return httpClient.patch(url, body, authenticated);
    default:
      return httpClient.delete(url, authenticated);
  }
}

function checkStatus(res: SPResponse, expected: number | number[], actionMsg: string) {
  const allowed = Array.isArray(expected) ? expected : [expected];
  if (allowed.includes(res.status)) return;
  if (res.status === 429) {
    throw new ServerException("Too many requests. Please wait a moment and try again.");
  }
  try {
    const data = JSON.parse(res.bodyText) as Record<string, unknown>;
    const msg = data["reason"] ?? data["message"] ?? data["error"];
    if (typeof msg === "string" && msg.trim() !== "") {
      throw new ServerException(msg);
    }
  } catch (e) {
    if (e instanceof ServerException) throw e;
  }
  throw new ServerException(`${actionMsg}: ${res.status}`);
}

export const remoteDataSource = {
  async fetchBranches(): Promise<Branch[]> {
    if (MOCK_BACKEND) return mockRemote.fetchBranches();

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/branches`,
        undefined,
        true,
      );
      checkStatus(res, 200, "Failed to load branches");
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null)
        throw new ServerException("Empty Branch List");
      return responseData["data"] as Branch[];
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async fetchPins(): Promise<Course[]> {
    if (MOCK_BACKEND) return mockRemote.fetchPins();

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/pins`,
        undefined,
        true,
      );
      checkStatus(res, 200, "Failed to load pins");
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null)
        throw new ServerException("No Pins");
      return (responseData["data"] as CourseResponseDTO[]).map((c) => ({
        id: c.id,
        courseCode: c.course_code,
        courseName: c.course_name,
        semester: c.semester,
        component: c.component ?? null,
        components: c.components ?? [],
        department: c.department,
      }));
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async fetchBookmarks(): Promise<SPFile[]> {
    if (MOCK_BACKEND) return mockRemote.fetchBookmarks();

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/bookmarks`,
        undefined,
        true,
      );
      checkStatus(res, 200, "Failed to load bookmarks");
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null)
        throw new ServerException("No Bookmarks");
      return (responseData["data"] as FileResponseDTO[]).map((b) =>
        fileFromJson(b),
      );
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async fetchCourses(branchId: string, component?: string): Promise<Course[]> {
    if (MOCK_BACKEND) return mockRemote.fetchCourses(branchId);

    try {
      const query = new URLSearchParams({ branch_id: branchId });
      if (component) query.set("component", component);

      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/courses/?${query.toString()}`,
        undefined,
        true,
      );
      checkStatus(res, 200, "Failed to load courses");
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null)
        throw new ServerException("No Courses");
      return (responseData["data"] as CourseResponseDTO[]).map((c) => ({
        id: c.id,
        courseCode: c.course_code,
        courseName: c.course_name,
        semester: c.semester,
        component: c.component ?? null,
        components: c.components ?? [],
        department: c.department,
      }));
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async fetchCampusElectives(params?: { component?: string; department?: string }): Promise<Course[]> {
    if (MOCK_BACKEND) return mockRemote.fetchCampusElectives(params);

    try {
      const query = new URLSearchParams({ campus_electives: "true" });
      if (params?.component) query.set("component", params.component);
      if (params?.department) query.set("department", params.department);

      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/courses/?${query.toString()}`,
        undefined,
        true,
      );
      checkStatus(res, 200, "Failed to load campus electives");
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null)
        throw new ServerException("No Campus Electives");
      return (responseData["data"] as CourseResponseDTO[]).map((c) => ({
        id: c.id,
        courseCode: c.course_code,
        courseName: c.course_name,
        semester: c.semester,
        component: c.component ?? null,
        components: c.components ?? [],
        department: c.department,
      }));
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async fetchFiles(courseCode: string): Promise<SPFile[]> {
    if (MOCK_BACKEND) return mockRemote.fetchFiles(courseCode);

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/course-mat/${courseCode}`,
        undefined,
        true,
      );
      if (res.status === 404) return [];
      checkStatus(res, 200, "Failed to load files");
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null) return [];
      return (responseData["data"] as FileResponseDTO[]).map((f) =>
        fileFromJson(f),
      );
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async fetchFile(fileId: string): Promise<string> {
    if (MOCK_BACKEND) return mockRemote.fetchFile(fileId);

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/get-file/${fileId}`,
        undefined,
        true,
      );
      checkStatus(res, 200, "Failed to get file");
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["url"] == null)
        throw new ServerException("No Such File");
      return responseData["url"] as string;
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async addPin(courseId: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.addPin(courseId);

    // Send as JSON body — controller reads body params, not query params.
    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/add-pin`,
      JSON.stringify({ course_id: courseId }),
      true,
    );
    checkStatus(res, 201, "Failed to add pin");
  },

  async removePin(courseId: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.removePin(courseId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/remove-pin`,
      JSON.stringify({ course_id: courseId }),
      true,
    );
    // 200 on success, 404 if not pinned — both are acceptable to the caller
    checkStatus(res, [200, 404], "Failed to remove pin");
  },

  async addBookmark(fileId: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.addBookmark(fileId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/add-bookmark`,
      JSON.stringify({ file_id: fileId }),
      true,
    );
    checkStatus(res, 201, "Failed to add bookmark");
  },

  async removeBookmark(fileId: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.removeBookmark(fileId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/remove-bookmark`,
      JSON.stringify({ file_id: fileId }),
      true,
    );
    checkStatus(res, [200, 404], "Failed to remove bookmark");
  },

  /// Download the bytes of [file] with progress, hand them to the browser's
  /// download manager and record the download locally.
  async downloadFile(
    file: SPFile,
    onProgress: (progress: number) => void,
  ): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.downloadFile(file, onProgress);
    const fileName = file.name.includes(".pdf") ? file.name : `${file.name}.pdf`;
    try {
      await localFileStore.download({
        url: file.s3Url.trim(),
        fileName,
        onProgress,
      });
      try {
        const downloads = prefs.getDownloads();
        const filtered = downloads.filter((f) => f.id !== file.id);
        filtered.unshift(file);
        prefs.setDownloads(filtered);
      } catch (e) {
        throw new StorageException(String(e));
      }
    } catch (e) {
      if (e instanceof StorageException) throw e;
      throw new StorageException("Unable to download file. Please check your connection and try again.");
    }
  },

  /// Ask the backend for a presigned S3 URL for a new upload.
  async uploadFile(file: SPFile): Promise<{
    s3Url: string;
    fileId: string;
    fields?: Record<string, string>;
    method?: string;
  }> {
    if (MOCK_BACKEND) return mockRemote.uploadFile(file);
    const endpoint = `${BACKEND_URL}/api/upload-file`;
    const size =
      file.sizeBytes ??
      file.bytes?.byteLength ??
      (file.bytes ? file.bytes.length : null) ??
      1024;
    const body = JSON.stringify({
      course_code: file.courseCode,
      filename: file.name,
      description: file.description,
      type: file.type,
      year: file.year ?? null,
      request_id: file.requestId,
      size_bytes: size,
    });
    const res = await transport("POST", endpoint, body, true);
    const responseData = dataEnvelope(res.bodyText);
    if (res.status === 404 || res.status === 409) {
      throw new ServerException(
        (responseData["reason"] ??
          responseData["error"] ??
          "Unknown error") as string,
      );
    }
    if (res.status === 403) {
      throw new ServerException(
        (responseData["reason"] ??
          responseData["error"] ??
          "Request not approved for upload") as string,
      );
    }
    if (responseData["url"] == null || responseData["id"] == null) {
      throw new ServerException("Failed to upload file. Empty URL or file id");
    }
    return {
      s3Url: responseData["url"] as string,
      fileId: responseData["id"] as string,
      fields: (responseData["fields"] as Record<string, string>) ?? undefined,
      method: (responseData["method"] as string) ?? undefined,
    };
  },

  async uploadFileComplete(fileId: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.uploadFileComplete(fileId);
    const res = await transport(
      "PATCH",
      `${BACKEND_URL}/api/upload-file-complete`,
      JSON.stringify({ id: fileId }),
      true,
    );
    checkStatus(res, 200, "Failed to upload file");
  },

  /// Upload the file contents straight to S3.
  /// Handles both presigned POST (multipart/form-data) and direct PUT.
  async uploadFileToS3Bucket(file: SPFile): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.uploadFileToS3Bucket();
    let bytes: Uint8Array | null | undefined = file.bytes;
    if (bytes == null && file.path != null && file.path.trim() !== "") {
      throw new ServerException("Reading files by path is not supported in the browser");
    }
    if (bytes == null) throw new ServerException("No file contents to upload");

    if (file.uploadFields || file.uploadMethod?.toUpperCase() === "POST") {
      const formData = new FormData();
      if (file.uploadFields) {
        for (const [k, v] of Object.entries(file.uploadFields)) {
          formData.append(k, v);
        }
      }
      // In AWS S3 presigned POST, the file field MUST be the last field in the form
      const contentType = file.uploadFields?.["Content-Type"] || "application/pdf";
      const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: contentType });
      formData.append("file", blob, file.name);

      const res = await fetch(file.s3Url, {
        method: "POST",
        body: formData,
      });
      // S3 presigned post responds with 200, 201, or 204 on success
      if (!res.ok && res.status !== 204 && res.status !== 201) {
        let details = `HTTP ${res.status}`;
        try {
          const text = await res.text();
          if (text) details += `: ${text}`;
        } catch {}
        throw new ServerException(`Failed to upload file to storage (${details})`);
      }
    } else {
      const res = await fetch(file.s3Url, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" }),
      });
      if (!res.ok && res.status !== 204 && res.status !== 201) {
        throw new ServerException(`Failed to upload file (${res.statusText || res.status})`);
      }
    }
  },

  async fetchRecentFiles(): Promise<SPFile[]> {
    try {
      return prefs.getRecentFiles();
    } catch (e) {
      throw new StorageException(String(e));
    }
  },

  async setRecentFiles(file: SPFile): Promise<void> {
    try {
      let recentFiles = prefs.getRecentFiles();
      recentFiles = recentFiles.filter((f) => f.id !== file.id);
      if (recentFiles.length >= 10) recentFiles = recentFiles.slice(0, 9);
      recentFiles.unshift(file);
      prefs.setRecentFiles(recentFiles);
    } catch (e) {
      throw new StorageException(String(e));
    }
  },

  async removeRecentFiles(file: SPFile): Promise<void> {
    try {
      const list = prefs.getRecentFiles();
      if (list.length === 0) return;
      prefs.setRecentFiles(list.filter((f) => f.id !== file.id));
    } catch (e) {
      throw new StorageException(String(e));
    }
  },

  async fetchDownloads(): Promise<SPFile[]> {
    try {
      // The browser has no directory to reconcile against — our own record is
      // all we have, so the list is advisory.
      return prefs.getDownloads();
    } catch (e) {
      throw new StorageException(String(e));
    }
  },

  async sendFileRequest(request: SPRequest): Promise<string> {
    if (MOCK_BACKEND) return mockRemote.sendFileRequest(request);
    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/add-request`,
      JSON.stringify({
        name: request.name,
        type: request.type,
        description: request.description,
      }),
      true,
    );
    if (res.status === 404) {
      const data = dataEnvelope(res.bodyText);
      throw new ServerException((data["message"] ?? "Course not found") as string);
    }
    checkStatus(res, [200, 201], "Failed to send file request");
    const responseData = dataEnvelope(res.bodyText);
    if (responseData["status"] !== "received") {
      throw new ServerException(
        `Backend did not accept the request: ${responseData["message"]}`,
      );
    }
    return responseData["status"] as string;
  },

  async getActivities(): Promise<SPActivity[]> {
    if (MOCK_BACKEND) return mockRemote.getActivities();
    let res = await transport(
      "GET",
      `${BACKEND_URL}/api/all-activities`,
      undefined,
      true,
    );
    if (res.status === 404) {
      res = await transport(
        "GET",
        `${BACKEND_URL}/api/all-requests?unfulfilled_only=true`,
        undefined,
        true,
      );
    }
    checkStatus(res, [200, 201], "Failed to fetch activities");
    const responseData = dataEnvelope(res.bodyText);
    if (responseData["status"] !== "received") {
      throw new ServerException(
        `Backend error: ${(responseData["message"] ?? "Unknown error") as string}`,
      );
    }
    const dataList = responseData["data"] as ActivityResponseDTO[];
    return dataList.map((item) => ({
      id: item.id,
      name: item.name ?? item.course_code ?? "Activity",
      type: item.type,
      description: item.description,
      status: item.status,
      userId: item.user_id,
      userName: item.user_name ?? null,
      isSelf: item.is_self ?? false,
      kind: item.kind ?? "request",
      createdAt: item.inserted_at,
    }));
  },

  async fileReport(request: {
    fileId: string;
    types: ReportType[];
    description: string;
  }): Promise<unknown> {
    if (MOCK_BACKEND) {
      return mockRemote.fileReport(request);
    }
    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/report-file`,
      JSON.stringify({
        file_id: request.fileId,
        types: request.types.map((t) => REPORT_TYPE_TO_STRING[t]),
        description: request.description,
      }),
      true,
    );
    const responseData = dataEnvelope(res.bodyText);
    if (res.status === 422) {
      const errors = responseData["errors"];
      if (errors != null && typeof errors === "object") {
        const msg = Object.values(errors as Record<string, unknown>)
          .map((v) => (Array.isArray(v) ? v.join(", ") : String(v)))
          .join("; ");
        throw new ServerException(
          msg !== "" ? msg : "Validation error during reporting",
        );
      }
      throw new ServerException("Validation error during reporting");
    }
    if (res.status !== 200 && res.status !== 201) {
      throw new ServerException(
        ((responseData["message"] ??
          responseData["error"] ??
          `Failed to report file: ${res.status}`) as string),
      );
    }
    if (responseData["data"] == null) {
      throw new ServerException("Backend did not return report data");
    }
    return responseData["data"];
  },
};

/// Browser implementation of LocalFileStore
/// (lib/core/platform/local_file_store_web.dart).
export const localFileStore = {
  hasLocalFileSystem: false,

  async download({
    url,
    fileName,
    onProgress,
  }: {
    url: string;
    fileName: string;
    onProgress: (p: number) => void;
  }): Promise<void> {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/pdf" },
      });
      if (!res.ok || !res.body) {
        const text = await res.text().catch(() => "");
        if (text.includes("NoSuchKey") || res.status === 404) {
          throw new ServerException("File not found on storage server (NoSuchKey).");
        }
        throw new ServerException(`Download failed (${res.status})`);
      }
      const total = Number(res.headers.get("Content-Length") ?? -1);
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (total > 0) onProgress(Math.round((received / total) * 100));
      }
      const blob = new Blob(
        chunks.map((c) => c.buffer.slice(c.byteOffset, c.byteOffset + c.byteLength) as ArrayBuffer),
        { type: "application/pdf" },
      );
      saveBytesToDisk(blob, fileName);
    } catch (err) {
      if (err instanceof ServerException) {
        throw err;
      }
      // If direct fetch is blocked by S3 CORS or browser networking on a valid file,
      // trigger native browser link download:
      try {
        onProgress(50);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = fileName;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        onProgress(100);
      } catch {
        throw new StorageException("Unable to download file. Please check your internet connection.");
      }
    }
    await downloadedNames.remember(fileName);
  },

  async open({
    fileName,
    resolveRemoteUrl,
  }: {
    fileName: string;
    resolveRemoteUrl: () => Promise<string | null>;
  }): Promise<boolean> {
    // Claim the tab synchronously before any awaiting, exactly like the Flutter
    // web store does — browsers only honour window.open while the user's
    // activation is fresh.
    const viewer = window.open("", "_blank");
    if (viewer == null) return false;

    try {
      viewer.document.title = `Opening ${fileName}...`;
      viewer.document.body.innerHTML = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #f8fafc; color: #20284c;">
          <div style="width: 36px; height: 36px; border: 3px solid #e2e8f0; border-top-color: #20284c; border-radius: 50%; animation: sp-spin 0.8s linear infinite;"></div>
          <style>@keyframes sp-spin { to { transform: rotate(360deg); } }</style>
          <div style="margin-top: 16px; font-size: 15px; font-weight: 500;">Opening ${fileName}...</div>
        </div>
      `;
    } catch {
      /* cross-origin/sandbox safe guard */
    }

    let url: string | null = null;
    try {
      url = await resolveRemoteUrl();
    } catch (e) {
      try {
        viewer.close();
      } catch {
        /* ignore */
      }
      throw e;
    }

    if (url == null || url.trim() === "") {
      try {
        viewer.close();
      } catch {
        /* ignore */
      }
      return false;
    }

    const trimmedUrl = url.trim();

    try {
      const res = await fetch(trimmedUrl, { method: "GET" });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        const isNoSuchKey = text.includes("NoSuchKey") || res.status === 404;
        try {
          viewer.close();
        } catch {
          /* ignore */
        }
        throw new ServerException(
          isNoSuchKey
            ? `File not found on storage server (NoSuchKey).`
            : `Unable to open file (Server error ${res.status}).`
        );
      }
      const blob = await res.blob();
      const pdfBlob = blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
      const objectUrl = URL.createObjectURL(pdfBlob);
      viewer.location.href = objectUrl;
      return true;
    } catch (fetchErr) {
      if (fetchErr instanceof ServerException) {
        throw fetchErr;
      }
      // If direct fetch is blocked by browser restrictions, fall back to navigating:
      viewer.location.href = trimmedUrl;
      return true;
    }
  },

  async openPickedFile(bytes: Uint8Array | null): Promise<boolean> {
    if (bytes == null) return false;
    const blob = new Blob([bytes.slice().buffer as ArrayBuffer], {
      type: "application/pdf",
    });
    const objectUrl = URL.createObjectURL(blob);
    return window.open(objectUrl, "_blank") != null;
  },
};

function saveBytesToDisk(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
