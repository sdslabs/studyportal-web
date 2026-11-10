import { trackEvent } from "../services/analytics";
/// Port of lib/features/studymaterial/data/datasources/remote_data_source.dart
import { BACKEND_URL, MOCK_BACKEND } from "../theme/constants";
import { mockRemote } from "./mock";
import { fileHistory } from "../services/fileHistory";
import { offlineStorage } from "../services/offlineStorage";
import { withDeadline, isTransferInterrupted, TRANSFER_IDLE_TIMEOUT_MS } from "../services/deadline";
import {
  fileFromJson,
  type Branch,
  type Course,
  type SPActivity,
  type SPFile,
  type SPProject,
  type ProjectMembership,
  type SPRequest,
  type SPRequestItem,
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
  signal?: AbortSignal,
): Promise<SPResponse> {
  switch (method) {
    case "GET":
      return httpClient.get(url, authenticated, true, signal);
    case "POST":
      return httpClient.post(url, body, authenticated, signal);
    case "PATCH":
      return httpClient.patch(url, body, authenticated, signal);
    default:
      return httpClient.delete(url, authenticated, signal);
  }
}

function checkStatus(res: SPResponse, expected: number | number[], actionMsg: string) {
  const allowed = Array.isArray(expected) ? expected : [expected];
  if (allowed.includes(res.status)) return;
  if (res.status === 429) {
    throw new ServerException("Too many requests. Please wait a moment and try again.", 429);
  }
  try {
    const data = JSON.parse(res.bodyText) as Record<string, unknown>;
    if (data && typeof data === "object") {
      if (data["errors"] && typeof data["errors"] === "object" && !Array.isArray(data["errors"])) {
        const errorsObj = data["errors"] as Record<string, unknown>;
        const normalizedErrors: Record<string, string[]> = {};
        const messages: string[] = [];
        for (const [key, val] of Object.entries(errorsObj)) {
          if (Array.isArray(val)) {
            const list = val.map(String);
            normalizedErrors[key] = list;
            messages.push(`${key}: ${list.join(", ")}`);
          } else if (typeof val === "string") {
            normalizedErrors[key] = [val];
            messages.push(`${key}: ${val}`);
          }
        }
        const combinedMsg = messages.length > 0 ? messages.join("; ") : `${actionMsg}: ${res.status}`;
        throw new ServerException(combinedMsg, res.status, normalizedErrors);
      }
      const msg = data["reason"] ?? data["message"] ?? data["error"];
      if (typeof msg === "string" && msg.trim() !== "") {
        throw new ServerException(msg, res.status);
      }
    }
  } catch (e) {
    if (e instanceof ServerException) throw e;
  }
  throw new ServerException(`${actionMsg}: ${res.status}`, res.status);
}

export const remoteDataSource = {
  async fetchBranches(signal?: AbortSignal): Promise<Branch[]> {
    if (MOCK_BACKEND) return mockRemote.fetchBranches();

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/branches`,
        undefined,
        true,
        signal,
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

  async fetchCourses(branchId: string, component?: string, signal?: AbortSignal): Promise<Course[]> {
    if (MOCK_BACKEND) return mockRemote.fetchCourses(branchId);

    try {
      const query = new URLSearchParams({ branch_id: branchId });
      if (component) query.set("component", component);

      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/courses/?${query.toString()}`,
        undefined,
        true,
        signal,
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

  async fetchSuggestedCourses(branchId: string, signal?: AbortSignal): Promise<Course[]> {
    if (MOCK_BACKEND) return mockRemote.fetchCourses(branchId);

    try {
      const query = new URLSearchParams({ branch_id: branchId });
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/courses/?${query.toString()}`,
        undefined,
        true,
        signal,
      );
      checkStatus(res, 200, "Failed to load suggested courses");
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

  async fetchCampusElectives(params?: { component?: string; department?: string }, signal?: AbortSignal): Promise<Course[]> {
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
        signal,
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

  async fetchFiles(courseCode: string, signal?: AbortSignal): Promise<SPFile[]> {
    if (MOCK_BACKEND) return mockRemote.fetchFiles(courseCode);

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/course-mat/${courseCode}`,
        undefined,
        true,
        signal,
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

  async fetchFile(fileId: string, signal?: AbortSignal): Promise<string> {
    if (MOCK_BACKEND) return mockRemote.fetchFile(fileId);

    try {
      const res = await transport(
        "GET",
        `${BACKEND_URL}/api/get-file/${fileId}`,
        undefined,
        true,
        signal,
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
    // Deployed backend versions return 200/201/204; an absent pin is also harmless.
    checkStatus(res, [200, 201, 204, 404], "Failed to remove pin");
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

  async toggleLike(fileId: string): Promise<{ action: "liked" | "unliked"; likesCount: number; likedByMe: boolean }> {
    if (MOCK_BACKEND) return mockRemote.toggleLike(fileId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/files/${fileId}/like`,
      undefined,
      true,
    );
    checkStatus(res, 200, "Failed to update like");
    const data = JSON.parse(res.bodyText) as {
      action: "liked" | "unliked";
      likes_count: number;
      liked_by_me: boolean;
    };
    return {
      action: data.action,
      likesCount: data.likes_count,
      likedByMe: data.liked_by_me,
    };
  },

  async fetchLikeStatus(fileId: string): Promise<{ likesCount: number; likedByMe: boolean }> {
    if (MOCK_BACKEND) return mockRemote.fetchLikeStatus(fileId);

    const res = await transport(
      "GET",
      `${BACKEND_URL}/api/files/${fileId}/like`,
      undefined,
      true,
    );
    checkStatus(res, 200, "Failed to load like status");
    const data = JSON.parse(res.bodyText) as {
      likes_count: number;
      liked_by_me: boolean;
    };
    return {
      likesCount: data.likes_count,
      likedByMe: data.liked_by_me,
    };
  },

  async fetchProjects(): Promise<SPProject[]> {
    if (MOCK_BACKEND) return mockRemote.fetchProjects();

    const res = await transport("GET", `${BACKEND_URL}/api/projects`, undefined, true);
    checkStatus(res, 200, "Failed to load projects");
    const data = JSON.parse(res.bodyText) as { data: any[] };
    return data.data.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: p.is_public,
      shareToken: p.share_token,
      fileCount: p.file_count ?? 0,
      insertedAt: p.inserted_at,
      updatedAt: p.updated_at,
    }));
  },

  async fetchProject(id: string): Promise<SPProject> {
    if (MOCK_BACKEND) return mockRemote.fetchProject(id);

    const res = await transport("GET", `${BACKEND_URL}/api/projects/${id}`, undefined, true);
    checkStatus(res, 200, "Failed to load project");
    const p = (JSON.parse(res.bodyText) as { data: any }).data;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: p.is_public,
      shareToken: p.share_token,
      files: (p.files || []).map(fileFromJson),
      insertedAt: p.inserted_at,
      updatedAt: p.updated_at,
    };
  },

  async createProject(name: string, description?: string): Promise<SPProject> {
    if (MOCK_BACKEND) return mockRemote.createProject(name, description);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/projects`,
      JSON.stringify({ name, description }),
      true,
    );
    checkStatus(res, 201, "Failed to create project");
    const p = (JSON.parse(res.bodyText) as { data: any }).data;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: p.is_public,
      shareToken: p.share_token,
      fileCount: 0,
      files: [],
      insertedAt: p.inserted_at,
      updatedAt: p.updated_at,
    };
  },

  async updateProject(id: string, name: string, description?: string): Promise<SPProject> {
    if (MOCK_BACKEND) return mockRemote.updateProject(id, name, description);

    const res = await transport(
      "PATCH",
      `${BACKEND_URL}/api/projects/${id}`,
      JSON.stringify({ name, description }),
      true,
    );
    checkStatus(res, 200, "Failed to update project");
    const p = (JSON.parse(res.bodyText) as { data: any }).data;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: p.is_public,
      shareToken: p.share_token,
      insertedAt: p.inserted_at,
      updatedAt: p.updated_at,
    };
  },

  async deleteProject(id: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.deleteProject(id);

    const res = await transport("DELETE", `${BACKEND_URL}/api/projects/${id}`, undefined, true);
    checkStatus(res, 200, "Failed to delete project");
  },

  async addFileToProject(projectId: string, fileId: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.addFileToProject(projectId, fileId);

    const res = await transport(
      "POST",
      `${BACKEND_URL}/api/projects/${projectId}/files`,
      JSON.stringify({ file_id: fileId }),
      true,
    );
    checkStatus(res, 201, "Failed to add file to project");
  },

  async removeFileFromProject(projectId: string, fileId: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.removeFileFromProject(projectId, fileId);

    const res = await transport(
      "DELETE",
      `${BACKEND_URL}/api/projects/${projectId}/files/${fileId}`,
      undefined,
      true,
    );
    checkStatus(res, 200, "Failed to remove file from project");
  },

  async enableProjectShare(projectId: string): Promise<{ isPublic: boolean; shareToken: string }> {
    if (MOCK_BACKEND) return mockRemote.enableProjectShare(projectId);

    const res = await transport("POST", `${BACKEND_URL}/api/projects/${projectId}/share`, undefined, true);
    checkStatus(res, 200, "Failed to enable share");
    const data = JSON.parse(res.bodyText) as { is_public: boolean; share_token: string };
    return { isPublic: data.is_public, shareToken: data.share_token };
  },

  async disableProjectShare(projectId: string): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.disableProjectShare(projectId);

    const res = await transport("DELETE", `${BACKEND_URL}/api/projects/${projectId}/share`, undefined, true);
    checkStatus(res, 200, "Failed to disable share");
  },

  async fetchFileProjectMemberships(fileId: string): Promise<ProjectMembership[]> {
    if (MOCK_BACKEND) return mockRemote.fetchFileProjectMemberships(fileId);

    const res = await transport("GET", `${BACKEND_URL}/api/file-projects/${fileId}`, undefined, true);
    checkStatus(res, 200, "Failed to load project memberships");
    const data = JSON.parse(res.bodyText) as { data: any[] };
    return data.data.map((m) => ({
      id: m.id,
      name: m.name,
      inProject: m.in_project,
    }));
  },

  async fetchSharedProject(token: string): Promise<SPProject> {
    if (MOCK_BACKEND) return mockRemote.fetchSharedProject(token);

    const res = await transport("GET", `${BACKEND_URL}/api/shared/${token}`, undefined, false);
    checkStatus(res, 200, "Failed to load shared project");
    const p = (JSON.parse(res.bodyText) as { data: any }).data;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: true,
      files: (p.files || []).map(fileFromJson),
    };
  },

  /// Download the bytes of [file] with progress, hand them to the browser's
  /// download manager. The store records history for the initiating session.
  async downloadFile(
    file: SPFile,
    onProgress: (progress: number) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.downloadFile(file, onProgress);
    const fileName = file.name.includes(".pdf") ? file.name : `${file.name}.pdf`;
    try {
      await localFileStore.download({
        url: file.s3Url.trim(),
        fileName,
        fileId: file.id,
        courseCode: file.courseCode,
        onProgress,
        signal,
      });
    } catch (e) {
      if (e instanceof StorageException || isTransferInterrupted(e)) throw e;
      throw new StorageException("Unable to download file. Please check your connection and try again.");
    }
  },

  /// Ask the backend for a presigned S3 URL for a new upload.
  async uploadFile(file: SPFile, signal?: AbortSignal): Promise<{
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
    const res = await transport("POST", endpoint, body, true, signal);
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

  async uploadFileComplete(fileId: string, signal?: AbortSignal): Promise<void> {
    if (MOCK_BACKEND) {
      await mockRemote.uploadFileComplete(fileId);
      trackEvent("upload_completed");
      return;
    }
    const res = await transport(
      "PATCH",
      `${BACKEND_URL}/api/upload-file-complete`,
      JSON.stringify({ id: fileId }),
      true,
      signal,
    );
    checkStatus(res, 200, "Failed to upload file");
    trackEvent("upload_completed");
  },

  /// Upload the file contents straight to S3.
  /// Handles both presigned POST (multipart/form-data) and direct PUT.
  async uploadFileToS3Bucket(file: SPFile, signal?: AbortSignal): Promise<void> {
    if (MOCK_BACKEND) return mockRemote.uploadFileToS3Bucket();
    return withDeadline(async requestSignal => {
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
          signal: requestSignal,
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
          signal: requestSignal,
          headers: { "Content-Type": "application/pdf" },
          body: new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" }),
        });
        if (!res.ok && res.status !== 204 && res.status !== 201) {
          throw new ServerException(`Failed to upload file (${res.statusText || res.status})`);
        }
      }
    }, { signal });
  },

  async fetchRecentFiles(userId: string): Promise<SPFile[]> {
    return fileHistory.list(userId, "recents");
  },

  async setRecentFiles(file: SPFile, userId: string): Promise<void> {
    await fileHistory.add(userId, "recents", file);
  },

  async removeRecentFiles(file: SPFile, userId: string): Promise<void> {
    await fileHistory.remove(userId, "recents", file.id);
  },

  async fetchDownloads(userId: string): Promise<SPFile[]> {
    return fileHistory.list(userId, "downloads");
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

  async fetchRequests(signal?: AbortSignal): Promise<SPRequestItem[]> {
    if (MOCK_BACKEND) return mockRemote.fetchRequests();
    const res = await transport(
      "GET",
      `${BACKEND_URL}/api/all-requests?unfulfilled_only=true&status=approved`,
      undefined,
      true,
      signal,
    );
    checkStatus(res, [200, 201], "Failed to fetch requests");
    const responseData = dataEnvelope(res.bodyText);
    if (responseData["status"] !== "received") {
      throw new ServerException(
        `Backend error: ${(responseData["message"] ?? "Unknown error") as string}`,
      );
    }
    const dataList = (responseData["data"] ?? []) as Array<{
      id: string | number;
      course_code: string;
      description: string;
      status?: string;
      file_storage?: unknown;
    }>;
    return dataList
      .filter(item => (!item.status || item.status === "approved") && item.file_storage == null)
      .map(item => ({
        id: String(item.id),
        courseCode: item.course_code,
        description: item.description,
      }));
  },

  async getActivities(signal?: AbortSignal): Promise<SPActivity[]> {
    if (MOCK_BACKEND) return mockRemote.getActivities();
    let res = await transport(
      "GET",
      `${BACKEND_URL}/api/all-activities`,
      undefined,
      true,
      signal,
    );
    if (res.status === 404) {
      res = await transport(
        "GET",
        `${BACKEND_URL}/api/all-requests?unfulfilled_only=true`,
        undefined,
        true,
        signal,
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
    fileId,
    courseCode,
    onProgress,
    signal,
  }: {
    url: string;
    fileName: string;
    fileId?: string;
    courseCode?: string;
    onProgress: (p: number) => void;
    signal?: AbortSignal;
  }): Promise<void> {
    return withDeadline(async (requestSignal, reportProgress) => {
      try {
        const res = await fetch(url, {
          headers: { Accept: "application/pdf" },
          signal: requestSignal,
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
          if (value.length > 0) reportProgress();
          chunks.push(value);
          received += value.length;
          if (total > 0) onProgress(Math.round((received / total) * 100));
        }
        const blob = new Blob(
          chunks.map((c) => c.buffer.slice(c.byteOffset, c.byteOffset + c.byteLength) as ArrayBuffer),
          { type: "application/pdf" },
        );
        requestSignal.throwIfAborted();
        saveBytesToDisk(blob, fileName);
      } catch (err) {
        if (requestSignal.aborted || err instanceof ServerException || isTransferInterrupted(err)) {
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
    }, { signal, idleTimeoutMs: TRANSFER_IDLE_TIMEOUT_MS });
  },

  async open({
    fileName,
    resolveRemoteUrl,
    signal,
  }: {
    fileName: string;
    resolveRemoteUrl: (signal: AbortSignal) => Promise<string | null>;
    signal?: AbortSignal;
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

    return withDeadline(async (requestSignal, reportProgress) => {
      let url: string | null = null;
      try {
        url = await resolveRemoteUrl(requestSignal);
        requestSignal.throwIfAborted();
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
        const res = await fetch(trimmedUrl, { method: "GET", signal: requestSignal });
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
        const chunks: Uint8Array[] = [];
        if (res.body) {
          const reader = res.body.getReader();
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value.length > 0) reportProgress();
            chunks.push(value);
          }
        }
        requestSignal.throwIfAborted();
        const pdfBlob = new Blob(
          chunks.map(chunk => chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer),
          { type: "application/pdf" },
        );
        const objectUrl = URL.createObjectURL(pdfBlob);
        viewer.location.href = objectUrl;
        return true;
      } catch (fetchErr) {
        if (requestSignal.aborted || fetchErr instanceof ServerException || isTransferInterrupted(fetchErr)) {
          throw fetchErr;
        }
        // If direct fetch is blocked by browser restrictions, fall back to navigating:
        viewer.location.href = trimmedUrl;
        return true;
      }
    }, { signal, idleTimeoutMs: TRANSFER_IDLE_TIMEOUT_MS }).catch(error => {
      try { viewer.close(); } catch { /* Viewer may already be closed. */ }
      throw error;
    });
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
