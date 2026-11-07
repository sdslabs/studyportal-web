import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectCard } from "../components/ProjectCard";
import { SharedProjectPage } from "../pages/ProjectsPages";
import { remoteDataSource } from "../api/remoteDataSource";
import type { SPProject } from "../types";

const project = { id: "existing-shared", name: "My project", description: "Notes", isPublic: true, shareToken: "existing-token", files: [] } as unknown as SPProject;

describe("project sharing rollout", () => {
  it("hides sharing on existing shared cards while retaining edit and delete", () => {
    const edit = vi.fn();
    render(<ProjectCard project={project} onClick={vi.fn()} onShare={vi.fn()} onEdit={edit} onDelete={vi.fn()} />);
    expect(screen.queryByLabelText("Shared link active")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Private project")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Project actions" }));
    expect(screen.queryByText("Share link...")).not.toBeInTheDocument();
    expect(screen.getByText("Delete project")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Edit details"));
    expect(edit).toHaveBeenCalledWith(project);
  });

  it("does not load an existing shared link", () => {
    const fetchShared = vi.spyOn(remoteDataSource, "fetchSharedProject");
    render(<SharedProjectPage token="existing-token" />);
    expect(screen.getByText("Project sharing is currently unavailable")).toBeInTheDocument();
    expect(fetchShared).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Go to StudyPortal Home" })).toHaveAttribute("href", "/");
    fetchShared.mockRestore();
  });
});
