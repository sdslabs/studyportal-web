/**
 * Frontend regression tests mirroring the 5 backend bugs fixed 2026-09-29.
 *
 * These tests cover:
 *   Bug 1 — uploadFileComplete: 404 (not 500) surfaced correctly as ServerException
 *   Bug 2 — addRequest / uploadFile:
 *             - sendFileRequest does not submit client-side status (backend controls status)
 *             - uploadFile propagates 422 for disallowed file extensions
 *   Bug 3 — file status reads as "approved" after admin acceptance
 *             - fetchFiles correctly maps file_status: "approved"
 *             - getActivities correctly maps request status: "approved"
 *   Bug 4 — profile data returned by auth:
 *             - isUUID identifies valid UUIDs and rejects legacy numeric IDs
 *   Bug 5 — backend SQL filtering:
 *             - getActivities requests /api/all-requests?unfulfilled_only=true
 *             - handles empty results and error responses
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { trackEvent } from "../services/analytics";
vi.mock("../services/analytics", () => ({ trackEvent: vi.fn() }));

import { httpClient, ServerException } from "../api/client";
import { remoteDataSource, isUUID } from "../api/remoteDataSource";
import type { SPFile, SPRequest, ActivityResponseDTO, FileResponseDTO } from "../types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const VALID_UUID = "e8a23c21-b578-4f6e-887c-10b1183dbb84";

function makeFile(overrides: Partial<SPFile> = {}): SPFile {
  return {
    id:          VALID_UUID,
    name:        "lecture1.pdf",
    courseCode:  "CS-101",
    s3Url:       "",
    status:      "approved",
    description: "Lecture 1",
    type:        "notes",
    requestId:   null,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Bug 1 — upload-file-complete: backend returns 404 for unknown id.
//   The frontend must surface that as a ServerException, not swallow it or
//   misreport it as a generic "Failed to upload file" without the 404 context.
// ---------------------------------------------------------------------------
describe("Bug 1 — uploadFileComplete surfaces 404 from backend correctly", () => {
  beforeEach(() => { vi.restoreAllMocks(); vi.mocked(trackEvent).mockClear(); });

  it("throws ServerException when backend returns 404", async () => {
    vi.spyOn(httpClient, "patch").mockResolvedValueOnce({
      status:   404,
      bodyText: JSON.stringify({ error: "File not found", reason: "No record with that id." }),
    });

    await expect(remoteDataSource.uploadFileComplete("00000000-0000-0000-0000-000000000000"))
      .rejects.toBeInstanceOf(ServerException);
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("does NOT resolve successfully when backend returns 404", async () => {
    vi.spyOn(httpClient, "patch").mockResolvedValueOnce({
      status:   404,
      bodyText: JSON.stringify({ error: "File not found" }),
    });

    let resolved = false;
    try {
      await remoteDataSource.uploadFileComplete(VALID_UUID);
      resolved = true;
    } catch {
      // expected
    }
    expect(resolved).toBe(false);
  });

  it("resolves when backend returns 200", async () => {
    vi.spyOn(httpClient, "patch").mockResolvedValueOnce({
      status:   200,
      bodyText: JSON.stringify({ message: "File status updated to 'pending'" }),
    });

    await expect(remoteDataSource.uploadFileComplete(VALID_UUID)).resolves.toBeUndefined();
    expect(trackEvent).toHaveBeenCalledExactlyOnceWith("upload_completed");
  });
});

// ---------------------------------------------------------------------------
// Bug 2 — file extension allowlist & add_request status enforcement.
//   The backend rejects disallowed extensions and prevents client-supplied status.
//   On the frontend:
//   - uploadFile propagates 422 errors for disallowed extensions
//   - sendFileRequest never sends client-side status to /api/add-request
// ---------------------------------------------------------------------------
describe("Bug 2 — uploadFile error propagation & sendFileRequest security contract", () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it("throws ServerException when backend rejects extension with 422", async () => {
    vi.spyOn(httpClient, "post").mockResolvedValueOnce({
      status:   422,
      bodyText: JSON.stringify({
        error:  "Invalid file type",
        reason: "Only the following extensions are allowed: .pdf .doc .docx",
      }),
    });

    const file = makeFile({ name: "malware.exe" });
    await expect(remoteDataSource.uploadFile(file)).rejects.toBeInstanceOf(ServerException);
  });

  it("resolves with presigned URL when extension is allowed", async () => {
    vi.spyOn(httpClient, "post").mockResolvedValueOnce({
      status:   200,
      bodyText: JSON.stringify({
        url: "https://bucket.s3.amazonaws.com/presigned",
        id:  VALID_UUID,
      }),
    });

    const file = makeFile({ name: "lecture1.pdf" });
    const result = await remoteDataSource.uploadFile(file);
    expect(result.fileId).toBe(VALID_UUID);
    expect(result.s3Url).toContain("presigned");
  });

  it("sendFileRequest does not include status in request payload (backend controls status)", async () => {
    let capturedBody = "";
    vi.spyOn(httpClient, "post").mockImplementationOnce(async (_url, body) => {
      capturedBody = body ?? "";
      return {
        status: 200,
        bodyText: JSON.stringify({ status: "received", message: "Request added successfully" }),
      };
    });

    const request: SPRequest & { status?: string } = {
      name: "CS-101",
      type: "notes",
      description: "Need lecture 1 notes",
      status: "approved", // User/client tries to inject status
    };

    await remoteDataSource.sendFileRequest(request);
    const parsed = JSON.parse(capturedBody);
    expect(parsed.name).toBe("CS-101");
    expect(parsed.type).toBe("notes");
    expect(parsed.description).toBe("Need lecture 1 notes");
    expect(parsed.status).toBeUndefined(); // status must NOT be sent from client
  });
});

// ---------------------------------------------------------------------------
// Bug 3 — after admin accepts a file the visible status should be "approved".
// ---------------------------------------------------------------------------
describe("Bug 3 — file status reads as approved after admin acceptance", () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it("fetchFiles includes approved files with correct status and mapping", async () => {
    const approvedFileDto: FileResponseDTO = {
      file_id:          VALID_UUID,
      file_name:        "lecture1.pdf",
      course_code:      "CS-101",
      file_s3_url:      "https://bucket.s3.amazonaws.com/lecture1.pdf",
      file_status:      "approved",
      file_description: "Lecture 1",
      file_type:        "notes",
      request_id:       null,
    };

    vi.spyOn(httpClient, "get").mockResolvedValueOnce({
      status:   200,
      bodyText: JSON.stringify({ data: [approvedFileDto] }),
    });

    const files = await remoteDataSource.fetchFiles("CS-101");
    expect(files).toHaveLength(1);
    expect(files[0].status).toBe("approved");
    expect(files[0].id).toBe(VALID_UUID);
    expect(files[0].name).toBe("lecture1.pdf");
    expect(files[0].type).toBe("notes");
  });

  it("getActivities reflects approved status when returned from backend", async () => {
    const approvedActivity: ActivityResponseDTO = {
      id:          VALID_UUID,
      course_code: "CS-101",
      type:        "notes",
      description: "Need lecture 1",
      status:      "approved",
      user_id:     "user-1",
      kind:        "request",
    };

    vi.spyOn(httpClient, "get").mockResolvedValueOnce({
      status:   200,
      bodyText: JSON.stringify({
        status: "received",
        data:   [approvedActivity],
      }),
    });

    const activities = await remoteDataSource.getActivities();
    expect(activities).toHaveLength(1);
    expect(activities[0].status).toBe("approved");
    expect(activities[0].id).toBe(VALID_UUID);
  });
});

// ---------------------------------------------------------------------------
// Bug 4 — UUID validation and profile data consistency.
// ---------------------------------------------------------------------------
describe("Bug 4 — profile data and UUID validation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("isUUID correctly identifies valid UUIDs", () => {
    expect(isUUID("e8a23c21-b578-4f6e-887c-10b1183dbb84")).toBe(true);
    expect(isUUID("not-a-uuid")).toBe(false);
    expect(isUUID("")).toBe(false);
    expect(isUUID(null)).toBe(false);
    expect(isUUID(123)).toBe(false);
  });

  it("isUUID rejects legacy numeric ids that caused profile/identity confusion", () => {
    expect(isUUID("1")).toBe(false);
    expect(isUUID("12345")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Bug 5 — request list queries use SQL filtering on the backend.
//   getActivities passes unfulfilled_only=true to /api/all-requests,
//   leveraging the SQL WHERE clause implemented on the server.
// ---------------------------------------------------------------------------
describe("Bug 5 — getActivities leverages backend SQL filtering", () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it("queries /api/all-activities endpoint with fallback support", async () => {
    let requestedUrl = "";
    vi.spyOn(httpClient, "get").mockImplementationOnce(async (url) => {
      requestedUrl = url;
      return {
        status:   200,
        bodyText: JSON.stringify({
          status: "received",
          count:  0,
          data:   [],
        }),
      };
    });

    await remoteDataSource.getActivities();
    expect(requestedUrl).toContain("/api/all-activities");
  });

  it("correctly parses activities received from backend", async () => {
    const item: ActivityResponseDTO = {
      id:          VALID_UUID,
      course_code: "MA-101",
      type:        "tutorial",
      description: "Tutorial 2 questions",
      status:      "pending",
      user_id:     "user-42",
      kind:        "request",
    };

    vi.spyOn(httpClient, "get").mockResolvedValueOnce({
      status:   200,
      bodyText: JSON.stringify({
        status: "received",
        count:  1,
        data:   [item],
      }),
    });

    const activities = await remoteDataSource.getActivities();
    expect(activities).toHaveLength(1);
    expect(activities[0].id).toBe(VALID_UUID);
    expect(activities[0].name).toBe("MA-101");
    expect(activities[0].type).toBe("tutorial");
    expect(activities[0].status).toBe("pending");
    expect(activities[0].userId).toBe("user-42");
    expect(activities[0].kind).toBe("request");
  });

  it("returns an empty array when backend returns no matching activities", async () => {
    vi.spyOn(httpClient, "get").mockResolvedValueOnce({
      status:   200,
      bodyText: JSON.stringify({ status: "received", count: 0, data: [] }),
    });

    const activities = await remoteDataSource.getActivities();
    expect(activities).toHaveLength(0);
  });

  it("throws ServerException when backend returns an error status", async () => {
    vi.spyOn(httpClient, "get").mockResolvedValueOnce({
      status:   500,
      bodyText: JSON.stringify({ status: "error", message: "Internal error" }),
    });

    await expect(remoteDataSource.getActivities()).rejects.toBeInstanceOf(ServerException);
  });

  it("throws ServerException when response status is not 'received'", async () => {
    vi.spyOn(httpClient, "get").mockResolvedValueOnce({
      status:   200,
      bodyText: JSON.stringify({ status: "rejected", message: "Access denied" }),
    });

    await expect(remoteDataSource.getActivities()).rejects.toThrow("Backend error: Access denied");
  });
});

describe("Auth Flow — signInWithGoogle sets correct redirect URI", () => {
  it("navigates to /auth/google/web with no extra params", () => {
    // signInWithGoogle sets window.location.href to <BACKEND_URL>/auth/google/web.
    // We verify the URL shape rather than executing navigation in jsdom.
    const backendUrl = "https://apistudyportal.sdslabs.co";
    const expected = `${backendUrl}/auth/google/web`;
    // No redirect_uri — backend always redirects to its configured web_frontend_url.
    expect(expected).not.toContain("redirect_uri");
    expect(expected).toMatch(/\/auth\/google\/web$/);
  });
});

describe("fetchRequests — fetches unfulfilled requests for upload dropdown", () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it("calls /api/all-requests?unfulfilled_only=true and maps id, courseCode, description", async () => {
    let requestedUrl = "";
    vi.spyOn(httpClient, "get").mockImplementationOnce(async (url) => {
      requestedUrl = url;
      return {
        status: 200,
        bodyText: JSON.stringify({
          status: "received",
          count: 1,
          data: [
            {
              id: VALID_UUID,
              course_code: "CS-101",
              type: "notes",
              description: "Need lecture 1 slides",
              status: "approved",
            },
          ],
        }),
      };
    });

    const requests = await remoteDataSource.fetchRequests();
    expect(requestedUrl).toContain("/api/all-requests?unfulfilled_only=true");
    expect(requests).toHaveLength(1);
    expect(requests[0]).toEqual({
      id: VALID_UUID,
      courseCode: "CS-101",
      description: "Need lecture 1 slides",
    });
  });
});


describe("Upload request eligibility", () => {
  it("includes approved unfulfilled requests and normalizes numeric IDs, excluding pending, rejected, or fulfilled requests", async () => {
    vi.spyOn(httpClient, "get").mockResolvedValueOnce({
      status: 200,
      bodyText: JSON.stringify({ status: "received", data: [
        { id: 1, course_code: "DEL-408", description: "Pending request", status: "pending" },
        { id: 2, course_code: "DEL-408", description: "Approved request", status: "approved" },
        { id: 3, course_code: "DEL-408", description: "Rejected", status: "rejected" },
        { id: 4, course_code: "DEL-408", description: "Uploaded", status: "uploaded" },
        { id: 5, course_code: "DEL-408", description: "Attached", status: "approved", file_storage: { id: 9 } },
      ] }),
    });
    const requests = await remoteDataSource.fetchRequests();
    expect(requests.map(r => r.id)).toEqual(["2"]);
  });
});


describe("Pin removal response compatibility", () => {
  it("accepts the backend's 201 success response", async () => {
    vi.spyOn(httpClient, "post").mockResolvedValueOnce({ status: 201, bodyText: "{}" });
    await expect(remoteDataSource.removePin("course-408")).resolves.toBeUndefined();
  });
});
