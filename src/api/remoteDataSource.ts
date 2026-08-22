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
      if (res.status !== 200)
        throw new ServerException(`Failed to load branches: ${res.status}`);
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
      if (res.status !== 200)
        throw new ServerException(`Failed to load pins: ${res.status}`);
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null)
        throw new ServerException("No Pins");
      return (responseData["data"] as Record<string, unknown>[]).map((c) => ({
        id: c["id"] as number,
        courseCode: c["course_code"] as string,
        courseName: c["course_name"] as string,
        semester: c["semester"] as number,
        branchId: c["branch"] as number,
        files: (c["files"] as number[] | null) ?? [],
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
      if (res.status !== 200)
        throw new ServerException(`Failed to load bookmarks: ${res.status}`);
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null)
        throw new ServerException("No Bookmarks");
      return (responseData["data"] as Record<string, unknown>[]).map((b) =>
        fileFromJson(b),
      );
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async fetchCourses(branchId: number): Promise<Course[]> {
    if (MOCK_BACKEND) return mockRemote.fetchCourses(branchId);

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/courses/?branch_id=${branchId}`,
        undefined,
        true,
      );
      if (res.status !== 200)
        throw new ServerException(`Failed to load courses: ${res.status}`);
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null)
        throw new ServerException("No Courses");
      return (responseData["data"] as Record<string, unknown>[]).map((c) => ({
        id: c["id"] as number,
        courseCode: c["course_code"] as string,
        courseName: c["course_name"] as string,
        semester: c["semester"] as number,
        branchId: c["branch"] as number,
        files: (c["files"] as number[] | null) ?? [],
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
      if (res.status !== 200)
        throw new ServerException(`Failed to load files: ${res.status}`);
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["data"] == null) return [];
      return (responseData["data"] as Record<string, unknown>[]).map((f) =>
        fileFromJson(f),
      );
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async fetchFile(fileId: number): Promise<string> {
    if (MOCK_BACKEND) return mockRemote.fetchFile(fileId);

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/get-file/${fileId}`,
        undefined,
        true,
      );
      if (res.status !== 200)
        throw new ServerException(`Failed to get file: ${res.status}`);
      const responseData = dataEnvelope(res.bodyText);
      if (responseData["url"] == null)
        throw new ServerException("No Such File");
      return responseData["url"] as string;
    } catch (e) {
      if (e instanceof ServerException) throw e;
      throw new ServerException(String(e));
    }
  },

  async addPin(courseId: number): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.addPin(courseId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/add-pin/?course_id=${courseId}`,
      undefined,
      true,
    );
    if (res.status !== 201)
      throw new ServerException(`Failed to add pin: ${res.status}`);
  },

  async removePin(courseId: number): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.removePin(courseId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/remove-pin/?course_id=${courseId}`,
      undefined,
      true,
    );
    if (res.status !== 201)
      throw new ServerException(`Failed to remove pin: ${res.status}`);
  },

  async addBookmark(fileId: number): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.addBookmark(fileId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/add-bookmark/?file_id=${fileId}`,
      undefined,
      true,
    );
    if (res.status !== 201)
      throw new ServerException(`Failed to add bookmark: ${res.status}`);
  },

  async removeBookmark(fileId: number): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.removeBookmark(fileId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/remove-bookmark/?file_id=${fileId}`,
      undefined,
      true,
    );
    if (res.status !== 201)
      throw new ServerException(`Failed to remove bookmark: ${res.status}`);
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
      throw new StorageException(`Failed to download file: ${String(e)}`);
    }
  },

  /// Ask the backend for a presigned S3 URL for a new upload.
  async uploadFile(file: SPFile): Promise<{ s3Url: string; fileId: number }> {
    if (MOCK_BACKEND) return mockRemote.uploadFile();
    const endpoint = `${BACKEND_URL}/api/upload-file`;
    const body = JSON.stringify({
      course_code: file.courseCode,
      filename: file.name,
      description: file.description,
      type: file.type,
      request_id: file.requestId ?? null,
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
    if (responseData["url"] == null || responseData["id"] == null) {
      throw new ServerException("Failed to upload file. Empty URL or file id");
    }
    return {
      s3Url: responseData["url"] as string,
      fileId: responseData["id"] as number,
    };
  },

  async uploadFileComplete(fileId: number): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.uploadFileComplete(fileId);
    const res = await transport(
      "PATCH",
      `${BACKEND_URL}/api/upload-file-complete`,
      JSON.stringify({ id: fileId }),
      true,
    );
    if (res.status !== 200)
      throw new ServerException(`Failed to upload file: ${res.status}`);
  },

  /// PUT the raw bytes straight to S3.
  async uploadFileToS3Bucket(file: SPFile): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.uploadFileToS3Bucket();
    let bytes: Uint8Array | null | undefined = file.bytes;
    if (bytes == null && file.path != null && file.path.trim() !== "") {
      throw new ServerException("Reading files by path is not supported in the browser");
    }
    if (bytes == null) throw new ServerException("No file contents to upload");

    const res = await fetch(file.s3Url, {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream" },
      body: new Blob([bytes.slice().buffer as ArrayBuffer]),
    });
    if (!res.ok) throw new ServerException("Failed to upload file");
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
    if (res.status !== 200 && res.status !== 201) {
      throw new ServerException(`Failed to send file request: ${res.status}`);
    }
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
    const res = await transport(
      "GET",
      `${BACKEND_URL}/api/all-requests?unfulfilled_only=true`,
      undefined,
      true,
    );
    if (res.status !== 200 && res.status !== 201) {
      throw new ServerException(`Failed to fetch activities: ${res.status}`);
    }
    const responseData = dataEnvelope(res.bodyText);
    if (responseData["status"] !== "received") {
      throw new ServerException(
        `Backend error: ${(responseData["message"] ?? "Unknown error") as string}`,
      );
    }
    const dataList = (responseData["data"] ?? []) as Record<
      string,
      unknown
    >[];
    return dataList.map((item) => ({
      id: item["id"] as number,
      name: item["course_code"] as string,
      type: item["type"] as string,
      description: item["description"] as string,
      status: item["status"] as string,
    }));
  },

  async fileReport(request: {
    fileId: number;
    types: ReportType[];
    description: string;
  }): Promise<unknown> {
    if (MOCK_BACKEND) return mockRemote.fileReport(request);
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
    const res = await fetch(url, {
      headers: { Accept: "application/pdf" },
    });
    if (!res.ok || !res.body) {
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
    await downloadedNames.remember(fileName);
  },

  async open({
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
    const url = await resolveRemoteUrl();
    if (url == null || url.trim() === "") {
      viewer.close();
      return false;
    }
    viewer.location.href = url.trim();
    return true;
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
