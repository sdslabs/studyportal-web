import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { remoteDataSource } from "../api/remoteDataSource";
import { httpClient, ServerException } from "../api/client";
import { ReportSheet } from "../components/ReportSheet";
import { SnackbarProvider } from "../services/snackbar";
import { UIHostContext } from "../components/uiHost";
import type { SPFile } from "../types";

describe("remoteDataSource.fileReport backend error reporting", () => {
  it("surfaces backend 400 Bad Request error message directly", async () => {
    vi.spyOn(httpClient, "post").mockResolvedValueOnce({
      status: 400,
      bodyText: JSON.stringify({
        status: "error",
        message: "Invalid file_id: must be a valid UUID",
      }),
    });

    await expect(
      remoteDataSource.fileReport({
        fileId: "invalid-id",
        types: ["brokenLink"],
        description: "Broken link",
      }),
    ).rejects.toThrow("Invalid file_id: must be a valid UUID");
  });

  it("surfaces backend 404 Not Found error message directly", async () => {
    vi.spyOn(httpClient, "post").mockResolvedValueOnce({
      status: 404,
      bodyText: JSON.stringify({
        status: "error",
        message: "File not found",
      }),
    });

    await expect(
      remoteDataSource.fileReport({
        fileId: "00000000-0000-4000-8000-000000000000",
        types: ["wrongContent"],
        description: "Does not exist",
      }),
    ).rejects.toThrow("File not found");
  });

  it("returns report data when backend returns 201 Created", async () => {
    const reportData = {
      id: "00000000-0000-4000-8000-000000000999",
      file_id: "e8a23c21-b578-4f6e-887c-10b1183dbb84",
      types: ["broken_link"],
    };

    vi.spyOn(httpClient, "post").mockResolvedValueOnce({
      status: 201,
      bodyText: JSON.stringify({
        data: reportData,
      }),
    });

    const result = await remoteDataSource.fileReport({
      fileId: "e8a23c21-b578-4f6e-887c-10b1183dbb84",
      types: ["brokenLink"],
      description: "Link broken",
    });

    expect(result).toEqual(reportData);
  });
});

describe("ReportSheet UI error handling", () => {
  const dummyFile: SPFile = {
    id: "e8a23c21-b578-4f6e-887c-10b1183dbb84",
    name: "CHC101_Lecture.pdf",
    courseCode: "CHC-101",
    s3Url: "https://example.com/chc.pdf",
    status: "approved",
    description: "Lecture file",
    type: "notes",
    requestId: null,
  };

  it("shows backend error in snackbar and keeps sheet open on failure", async () => {
    vi.spyOn(remoteDataSource, "fileReport").mockRejectedValueOnce(
      new ServerException("Invalid file_id: must be a valid UUID"),
    );

    const onClose = vi.fn();

    const mockUIHost = {
      openReportSheet: vi.fn(),
      openPreview: vi.fn(),
      openSaveToProject: vi.fn(),
      showSuccess: vi.fn(),
      showLogoutDialog: vi.fn(),
    };

    render(
      <SnackbarProvider>
        <UIHostContext.Provider value={mockUIHost}>
          <ReportSheet file={dummyFile} onClose={onClose} />
        </UIHostContext.Provider>
      </SnackbarProvider>,
    );

    // Select reason "Broken Link"
    const reasonBtn = screen.getByRole("button", { name: /broken link/i });
    fireEvent.click(reasonBtn);

    // Submit report
    const submitBtn = screen.getByRole("button", { name: /submit report/i });
    fireEvent.click(submitBtn);

    // Verify onClose is NOT called on failure
    await waitFor(() => {
      expect(onClose).not.toHaveBeenCalled();
    });

    // The backend error should be visible in the snackbar
    await waitFor(() => {
      expect(screen.getByText("Invalid file_id: must be a valid UUID")).toBeInTheDocument();
    });
  });

  it("shows success toast and closes sheet on success", async () => {
    vi.spyOn(remoteDataSource, "fileReport").mockResolvedValueOnce({
      id: "test-report-id",
    });

    const onClose = vi.fn();
    const mockUIHost = {
      openReportSheet: vi.fn(),
      openPreview: vi.fn(),
      openSaveToProject: vi.fn(),
      showSuccess: vi.fn(),
      showLogoutDialog: vi.fn(),
    };

    render(
      <SnackbarProvider>
        <UIHostContext.Provider value={mockUIHost}>
          <ReportSheet file={dummyFile} onClose={onClose} />
        </UIHostContext.Provider>
      </SnackbarProvider>,
    );

    // Select reason "Duplicate"
    const reasonBtn = screen.getByRole("button", { name: /duplicate/i });
    fireEvent.click(reasonBtn);

    // Submit report
    const submitBtn = screen.getByRole("button", { name: /submit report/i });
    fireEvent.click(submitBtn);

    // Verify onClose IS called on success
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });
});

describe("remoteDataSource project error parsing", () => {
  it("parses 422 changeset errors object into ServerException with structured errors", async () => {
    vi.spyOn(httpClient, "post").mockResolvedValueOnce({
      status: 422,
      bodyText: JSON.stringify({
        errors: {
          name: ["can't be blank"],
        },
      }),
    });

    try {
      await remoteDataSource.createProject("");
      expect.unreachable("Should have thrown ServerException");
    } catch (e) {
      expect(e).toBeInstanceOf(ServerException);
      const serverErr = e as ServerException;
      expect(serverErr.status).toBe(422);
      expect(serverErr.errors).toEqual({ name: ["can't be blank"] });
      expect(serverErr.message).toContain("name: can't be blank");
    }
  });

  it("parses 422 project_full error into ServerException with message and status 422", async () => {
    vi.spyOn(httpClient, "post").mockResolvedValueOnce({
      status: 422,
      bodyText: JSON.stringify({
        error: "Project is full (max 200 files)",
      }),
    });

    try {
      await remoteDataSource.addFileToProject("proj-1", "file-1");
      expect.unreachable("Should have thrown ServerException");
    } catch (e) {
      expect(e).toBeInstanceOf(ServerException);
      const serverErr = e as ServerException;
      expect(serverErr.status).toBe(422);
      expect(serverErr.message).toBe("Project is full (max 200 files)");
    }
  });
});

