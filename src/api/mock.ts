/// In-browser mock backend used whenever VITE_BACKEND_URL is empty —
/// the README's "demo mode": seeded IITR-style data, instant fake sign-in
/// and simulated uploads/downloads so every page stays explorable offline.
import type { Branch, Course, SPActivity, SPFile, SPProject, ProjectMembership, SPRequest, SPRequestItem, User } from "../types";
import type { ReportType } from "../types";
import { ServerException } from "./client";
import { sanitizeInput } from "../utils/sanitize";

export const MOCK_USER: User = {
  id: "00000000-0000-0000-0000-000000000042",
  name: "Aarav Sharma",
  googleId: "mock-google-id",
  email: "aarav.sharma@iitr.ac.in",
  avatar: "",
  isAdmin: false,
};

const MOCK_JWT =
  "eyJhbGciOiJIUzI1NiJ9." +
  btoa(JSON.stringify({ sub: "42", exp: Math.floor(Date.now() / 1000) + 86_400_000 })) +
  ".mock-signature";

const BRANCHES: Branch[] = [
  { id: "branch-ma", name: "MA", department: "Mathematics" },
  { id: "branch-ph", name: "PH", department: "Physics" },
  { id: "branch-cs", name: "CS", department: "Computer Science & Engineering" },
  { id: "branch-ee", name: "EE", department: "Electrical Engineering" },
  { id: "branch-me", name: "ME", department: "Mechanical Engineering" },
  { id: "branch-ce", name: "CE", department: "Civil Engineering" },
];

interface SeedCourse extends Course {
  /** Kept for local mock filtering — not part of the Course API type */
  branchId: string;
}

const COURSES: SeedCourse[] = [
  { id: "c-ma-1", courseCode: "MA-101", courseName: "Calculus & Linear Algebra", semester: 1, branchId: "branch-ma", component: "BSC" },
  { id: "c-ma-2", courseCode: "MA-102", courseName: "Probability & Statistics", semester: 2, branchId: "branch-ma", component: "BSC" },
  { id: "c-ma-3", courseCode: "MA-201", courseName: "Differential Equations", semester: 3, branchId: "branch-ma", component: "BSC" },
  { id: "c-ma-4", courseCode: "MA-202", courseName: "Numerical Methods", semester: 4, branchId: "branch-ma", component: "BSC" },
  { id: "c-ph-5", courseCode: "PH-101", courseName: "Classical Mechanics", semester: 1, branchId: "branch-ph", component: "BSC" },
  { id: "c-ph-6", courseCode: "PH-201", courseName: "Quantum Mechanics I", semester: 3, branchId: "branch-ph", component: "BSC" },
  { id: "c-ph-7", courseCode: "PH-301", courseName: "Solid State Physics", semester: 5, branchId: "branch-ph", component: "PCC" },
  { id: "c-cs-8", courseCode: "CS-201", courseName: "Data Structures & Algorithms", semester: 3, branchId: "branch-cs", component: "PCC" },
  { id: "c-cs-9", courseCode: "CS-202", courseName: "Discrete Mathematics", semester: 4, branchId: "branch-cs", component: "PCC" },
  { id: "c-cs-10", courseCode: "CS-301", courseName: "Operating Systems", semester: 5, branchId: "branch-cs", component: "PCC" },
  { id: "c-cs-11", courseCode: "CS-302", courseName: "Computer Networks", semester: 5, branchId: "branch-cs", component: "PCC" },
  { id: "c-cs-12", courseCode: "CS-401", courseName: "Machine Learning", semester: 7, branchId: "branch-cs", component: "PEC" },
  { id: "c-cs-13", courseCode: "CS-402", courseName: "Compiler Design", semester: 7, branchId: "branch-cs", component: "PCC" },
  { id: "c-ee-14", courseCode: "EE-101", courseName: "Electric Circuits", semester: 1, branchId: "branch-ee", component: "ESC" },
  { id: "c-ee-15", courseCode: "EE-201", courseName: "Signals & Systems", semester: 3, branchId: "branch-ee", component: "PCC" },
  { id: "c-ee-16", courseCode: "EE-301", courseName: "Power Electronics", semester: 5, branchId: "branch-ee", component: "PCC" },
  { id: "c-ee-17", courseCode: "EE-401", courseName: "Control Systems", semester: 7, branchId: "branch-ee", component: "PEC" },
  { id: "c-me-18", courseCode: "ME-101", courseName: "Engineering Drawing", semester: 1, branchId: "branch-me", component: "ESC" },
  { id: "c-me-19", courseCode: "ME-201", courseName: "Thermodynamics", semester: 3, branchId: "branch-me", component: "PCC" },
  { id: "c-me-20", courseCode: "ME-301", courseName: "Fluid Mechanics", semester: 5, branchId: "branch-me", component: "PCC" },
  { id: "c-me-21", courseCode: "ME-401", courseName: "Heat Transfer", semester: 7, branchId: "branch-me", component: "PEC" },
  { id: "c-ce-22", courseCode: "CE-101", courseName: "Engineering Mechanics", semester: 1, branchId: "branch-ce", component: "ESC" },
  { id: "c-ce-23", courseCode: "CE-201", courseName: "Structural Analysis", semester: 3, branchId: "branch-ce", component: "PCC" },
  { id: "c-ce-24", courseCode: "CE-301", courseName: "Geotechnical Engineering", semester: 5, branchId: "branch-ce", component: "PCC" },
  { id: "c-oec-1", courseCode: "MTO-103", courseName: "Materials Engineering Fundamentals", semester: 0, branchId: "branch-me", component: "OEC", components: ["OEC"], department: "Department of Metallurgical & Materials Engineering" },
  { id: "c-oec-2", courseCode: "HSS-201", courseName: "Economics for Engineers", semester: 0, branchId: "branch-cs", component: "HSSEC", components: ["HSSEC"], department: "Department of Humanities and Social Sciences" },
  { id: "c-oec-3", courseCode: "MSI-101", courseName: "Fundamentals of Management", semester: 0, branchId: "branch-cs", component: "OEC", components: ["OEC"], department: "Department of Management Studies" },
  { id: "c-oec-4", courseCode: "CS-451", courseName: "Introduction to Artificial Intelligence", semester: 0, branchId: "branch-cs", component: "OEC", components: ["OEC"], department: "Department of Computer Science & Engineering" },
  { id: "c-oec-5", courseCode: "EE-391", courseName: "Renewable Energy Systems", semester: 0, branchId: "branch-ee", component: "OEC", components: ["OEC"], department: "Department of Electrical Engineering" },
  { id: "c-oec-6", courseCode: "MA-209", courseName: "Applied Linear Algebra", semester: 0, branchId: "branch-ma", component: "MSC", components: ["MSC"], department: "Department of Mathematics" },
];

let nextCourseId = 25;

interface SeedFile {
  id: string;
  name: string;
  courseCode: string;
  status: string;
  description: string;
  type: SPFile["type"];
}

function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return (
    "00000000-0000-4000-8000-" +
    Math.random().toString(16).substring(2, 14).padStart(12, "0")
  );
}

let fileSeedCounter = 1;
function seed(
  courseCode: string,
  name: string,
  type: SPFile["type"],
  description = "Shared by a senior, verified by moderators.",
): SeedFile {
  const hex = (fileSeedCounter++).toString(16).padStart(12, "0");
  return {
    id: `00000000-0000-4000-8000-${hex}`,
    name,
    courseCode,
    status: "approved",
    description,
    type,
  };
}

const FILES: SeedFile[] = [
  seed("CS-201", "DSA Complete Notes (Units 1–5)", "notes"),
  seed("CS-201", "DSA Tutorial Sheets 1–10 with Solutions", "tutorial"),
  seed("CS-201", "DSA End-Sem PYQs 2019–2025", "pyq"),
  seed("CS-201", "Introduction to Algorithms (CLRS) — Selected Chapters", "book"),
  seed("CS-201", "Mid-Sem Exam Formula Sheet", "notes"),
  seed("CS-202", "Discrete Maths Handwritten Notes", "notes"),
  seed("CS-202", "DM Minor 1 & 2 Papers", "pyq"),
  seed("CS-301", "OS Class Notes — Processes to Paging", "notes"),
  seed("CS-301", "OS Lab Manual with Viva Questions", "other"),
  seed("CS-301", "OS PYQ Compilation", "pyq"),
  seed("CS-302", "Computer Networks Slide Deck (Annotated)", "notes"),
  seed("CS-302", "Networks Socket Programming Tutorials", "tutorial"),
  seed("CS-401", "ML Notes — Regression to Neural Nets", "notes"),
  seed("CS-401", "Andrew NG Course Summary Notes", "book"),
  seed("CS-402", "Compiler Design Quick Revision Notes", "notes"),
  seed("MA-201", "ODE & PDE Full Notes", "notes"),
  seed("MA-201", "Differential Equations Tutorial Sheet Solutions", "tutorial"),
  seed("MA-201", "MA-201 End-Sem PYQs", "pyq"),
  seed("MA-201", "Recommended Reference Book Chapters", "book"),
  seed("MA-101", "Calculus Worked Examples", "other"),
  seed("MA-102", "Statistics Cheat Sheet", "notes"),
  seed("PH-201", "Quantum Mechanics Lecture Notes", "notes"),
  seed("PH-201", "QM Problem Sets with Answers", "tutorial"),
  seed("PH-301", "Solid State PYQs 2018–2024", "pyq"),
  seed("EE-201", "Signals & Systems Notes (Fourier, Laplace, Z)", "notes"),
  seed("EE-201", "S&S MATLAB Tutorials", "tutorial"),
  seed("EE-301", "Power Electronics Unit-wise Notes", "notes"),
  seed("ME-201", "Thermo Cycle Summaries & Tables", "notes"),
  seed("ME-201", "Thermodynamics PYQ Bank", "pyq"),
  seed("CE-201", "Structural Analysis Notes & Numericals", "notes"),
];

const ACTIVITIES: SPActivity[] = [
  {
    id: "00000000-0000-4000-8000-000000000900",
    name: "CS-401",
    type: "notes",
    description: "Shrinkage Methods in Statistical Learning — full unit notes",
    status: "pending",
    userName: MOCK_USER.name,
    isSelf: true,
    kind: "upload",
    createdAt: "2026-10-28T14:30:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000901",
    name: "EE-401",
    type: "pyq",
    description: "Root Locus PYQ set from 2023 end-sem",
    status: "approved",
    userName: MOCK_USER.name,
    isSelf: true,
    kind: "request",
    createdAt: "2026-10-27T10:15:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000902",
    name: "ME-301",
    type: "tutorial",
    description: "Boundary layer tutorial sheets (scanned) - low quality scan",
    status: "rejected",
    userName: "Priya Patel",
    isSelf: false,
    kind: "upload",
    createdAt: "2026-10-26T09:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000903",
    name: "MA-202",
    type: "notes",
    description: "Interpolation & curve fitting worked notes",
    status: "pending",
    userName: "Rohan Gupta",
    isSelf: false,
    kind: "request",
    createdAt: "2026-10-25T16:45:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000904",
    name: "CS-201",
    type: "book",
    description: "Reported corrupted download link on CLRS Chapter 4",
    status: "approved",
    userName: MOCK_USER.name,
    isSelf: true,
    kind: "report",
    createdAt: "2026-10-24T11:20:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000905",
    name: "PH-201",
    type: "pyq",
    description: "Reported wrong year label on 2022 mid-sem paper",
    status: "rejected",
    userName: "Ananya Sen",
    isSelf: false,
    kind: "report",
    createdAt: "2026-10-23T13:10:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000906",
    name: "CE-101",
    type: "notes",
    description: "Engineering Mechanics Truss Analysis handwritten sheets",
    status: "pending",
    userName: "Karan Verma",
    isSelf: false,
    kind: "upload",
    createdAt: "2026-10-22T08:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000907",
    name: "EC-202",
    type: "notes",
    description: "Analog Circuits Op-Amp tutorial & lab manual with circuit diagrams",
    status: "approved",
    userName: "Amit Kumar",
    isSelf: false,
    kind: "upload",
    createdAt: "2026-10-21T15:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000908",
    name: "CS-302",
    type: "pyq",
    description: "Database Management Systems mid-sem 2023 question paper",
    status: "pending",
    userName: MOCK_USER.name,
    isSelf: true,
    kind: "request",
    createdAt: "2026-10-20T12:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000909",
    name: "ME-102",
    type: "book",
    description: "Engineering Drawing presentation slides and projection problem sheets",
    status: "approved",
    userName: MOCK_USER.name,
    isSelf: true,
    kind: "upload",
    createdAt: "2026-10-19T10:30:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000910",
    name: "MA-102",
    type: "tutorial",
    description: "Multi-variable calculus problem sets with full worked solutions",
    status: "rejected",
    userName: "Vikram Malhotra",
    isSelf: false,
    kind: "request",
    createdAt: "2026-10-18T09:15:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000911",
    name: "CH-101",
    type: "notes",
    description: "Environmental Studies unit-wise summary notes for end-sem preparation",
    status: "approved",
    userName: "Sneha Reddy",
    isSelf: false,
    kind: "upload",
    createdAt: "2026-10-17T14:00:00Z",
  },
];

// Mutable per-session pin / bookmark sets.
let pins: Set<string> = new Set(["c-ma-3", "c-cs-8"]);
let bookmarks: Set<string> = new Set(
  FILES.filter((f) => f.courseCode === "CS-201")
    .slice(0, 4)
    .map((f) => f.id),
);
let pendingUpload: SPFile | null = null;
let mockLikes: Set<string> = new Set();
let mockLikeCounts: Map<string, number> = new Map();

interface MockProjectState {
  id: string;
  name: string;
  description: string;
  isPublic: boolean;
  shareToken: string | null;
  fileIds: string[];
  updatedAt: string;
}

let mockProjects: MockProjectState[] = [
  {
    id: "proj-1",
    name: "Mid terms Eco Prep",
    description: "Lecture notes and pyqs for eco mids",
    isPublic: false,
    shareToken: null,
    fileIds: [
      FILES[0]?.id || "f-1",
      FILES[1]?.id || "f-2",
    ],
    updatedAt: new Date().toISOString(),
  },
];

function delay<T>(value: T, ms = 220 + Math.random() * 180): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function fileOf(f: SeedFile): SPFile {
  return {
    id: f.id,
    name: `${f.name}.pdf`,
    courseCode: f.courseCode,
    s3Url: "",
    status: f.status,
    description: f.description,
    type: f.type,
    requestId: null,
  };
}

/** Placeholder document handed out when a demo file is opened. */
const DEMO_DOC_HTML =
  "<!doctype html><html><head><meta charset='utf-8'><title>StudyPortal demo</title>" +
  "<style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f0f1f5;color:#20284c}" +
  "div{text-align:center}h1{margin-bottom:8px}</style></head>" +
  "<body><div><h1>This is demo mode</h1><p>Run with a real backend URL to open actual files.</p></div></body></html>";

export const mockRemote = {
  async fetchBranches(): Promise<Branch[]> {
    return delay(BRANCHES);
  },

  async fetchPins(): Promise<Course[]> {
    return delay(COURSES.filter((c) => pins.has(c.id)));
  },

  async fetchCourses(branchId: string, component?: string): Promise<Course[]> {
    return delay(
      COURSES.filter(
        (c) => c.branchId === branchId && (!component || c.component === component),
      ),
    );
  },

  async fetchCampusElectives(params?: { component?: string; department?: string }): Promise<Course[]> {
    return delay(
      COURSES.filter(
        (c) =>
          (c.components?.includes("OEC") ||
            c.components?.includes("HSSEC") ||
            c.components?.includes("MSC") ||
            c.component === "OEC" ||
            c.component === "HSSEC" ||
            c.component === "MSC") &&
          (!params?.component ||
            c.component === params.component ||
            c.components?.includes(params.component)) &&
          (!params?.department || c.department === params.department),
      ),
    );
  },

  async fetchFiles(courseCode: string): Promise<SPFile[]> {
    return delay(FILES.filter((f) => f.courseCode === courseCode).map(fileOf));
  },

  async fetchFile(_fileId: string): Promise<string> {
    return delay(
      URL.createObjectURL(new Blob([DEMO_DOC_HTML], { type: "text/html" })),
    );
  },

  async addPin(courseId: string): Promise<void> {
    pins.add(courseId);
    await delay(undefined);
  },

  async removePin(courseId: string): Promise<void> {
    pins.delete(courseId);
    await delay(undefined);
  },

  async addBookmark(fileIdArg: string): Promise<void> {
    bookmarks.add(fileIdArg);
    await delay(undefined);
  },

  async removeBookmark(fileIdArg: string): Promise<void> {
    bookmarks.delete(fileIdArg);
    await delay(undefined);
  },

  async toggleLike(fileId: string): Promise<{ action: "liked" | "unliked"; likesCount: number; likedByMe: boolean }> {
    const isLiked = mockLikes.has(fileId);
    let count = mockLikeCounts.get(fileId) ?? 0;
    if (isLiked) {
      mockLikes.delete(fileId);
      count = Math.max(0, count - 1);
      mockLikeCounts.set(fileId, count);
      await delay(undefined);
      return { action: "unliked", likesCount: count, likedByMe: false };
    } else {
      mockLikes.add(fileId);
      count += 1;
      mockLikeCounts.set(fileId, count);
      await delay(undefined);
      return { action: "liked", likesCount: count, likedByMe: true };
    }
  },

  async fetchLikeStatus(fileId: string): Promise<{ likesCount: number; likedByMe: boolean }> {
    const likedByMe = mockLikes.has(fileId);
    const likesCount = mockLikeCounts.get(fileId) ?? 0;
    return delay({ likesCount, likedByMe });
  },

  async fetchBookmarks(): Promise<SPFile[]> {
    return delay(FILES.filter((f) => bookmarks.has(f.id)).map(fileOf));
  },

  async downloadFile(
    file: SPFile,
    onProgress: (p: number) => void,
  ): Promise<void> {
    // Simulated transfer: no bytes are written in demo mode, the download is
    // recorded so the Downloads list reflects it.
    for (let p = 12; p <= 100; p += 22) {
      await new Promise((r) => setTimeout(r, 140));
      onProgress(Math.min(p, 100));
    }
    onProgress(100);
  },

  async uploadFile(file?: SPFile): Promise<{
    s3Url: string;
    fileId: string;
    fields?: Record<string, string>;
    method?: string;
  }> {
    await delay(undefined);
    const fileId = generateUUID();
    if (file) {
      pendingUpload = { ...file, id: fileId };
    }
    return { s3Url: "mock://s3", fileId };
  },

  async uploadFileToS3Bucket(): Promise<void> {
    await delay(undefined);
  },

  async uploadFileComplete(_fileId: string): Promise<void> {
    if (pendingUpload) {
      ACTIVITIES.unshift({
        id: generateUUID(),
        name: pendingUpload.courseCode || "Uploaded Material",
        type: pendingUpload.type,
        description: pendingUpload.description || pendingUpload.name,
        status: "pending",
        userId: MOCK_USER.id,
        userName: MOCK_USER.name,
        userEmail: MOCK_USER.email,
        kind: "upload",
        createdAt: new Date().toISOString(),
      });
      pendingUpload = null;
    }
    await delay(undefined);
  },

  async sendFileRequest(request: SPRequest): Promise<string> {
    ACTIVITIES.unshift({
      id: generateUUID(),
      name: request.name,
      type: request.type,
      description: request.description,
      status: "pending",
      userId: MOCK_USER.id,
      userName: MOCK_USER.name,
      userEmail: MOCK_USER.email,
      kind: "request",
      createdAt: new Date().toISOString(),
    });
    await delay(undefined);
    return "received";
  },

  async fetchRequests(): Promise<SPRequestItem[]> {
    const requests: SPRequestItem[] = ACTIVITIES.filter(
      (a) => a.kind === "request" && a.status === "approved",
    ).map((a) => ({
      id: a.id,
      courseCode: a.name,
      description: a.description,
    }));
    return delay(requests);
  },

  async getActivities(): Promise<SPActivity[]> {
    return delay([...ACTIVITIES]);
  },

  async fileReport(request: {
    fileId: string;
    types: ReportType[];
    description: string;
  }): Promise<unknown> {
    ACTIVITIES.unshift({
      id: generateUUID(),
      name: request.fileId,
      type: "other",
      description: request.description ? `Report: ${request.description}` : `Report: Issue on ${request.fileId}`,
      status: "pending",
      userId: MOCK_USER.id,
      userName: MOCK_USER.name,
      userEmail: MOCK_USER.email,
      kind: "report",
      createdAt: new Date().toISOString(),
    });
    await delay(undefined);
    return { reported: request.fileId, types: request.types.length };
  },

  async fetchProjects(): Promise<SPProject[]> {
    return delay(
      mockProjects.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        isPublic: p.isPublic,
        shareToken: p.shareToken,
        fileCount: p.fileIds.length,
        updatedAt: p.updatedAt,
      })),
    );
  },

  async fetchProject(id: string): Promise<SPProject> {
    const p = mockProjects.find((x) => x.id === id);
    if (!p) throw new Error("Project not found");
    const files = FILES.filter((f) => p.fileIds.includes(f.id)).map(fileOf);
    return delay({
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: p.isPublic,
      shareToken: p.shareToken,
      fileCount: files.length,
      files,
      updatedAt: p.updatedAt,
    });
  },

  async createProject(name: string, description?: string): Promise<SPProject> {
    const cleanName = sanitizeInput(name);
    const cleanDesc = description !== undefined ? sanitizeInput(description, true) : "";
    if (!cleanName) {
      throw new ServerException("name: can't be blank", 422, { name: ["can't be blank"] });
    }
    const id = generateUUID();
    const newProj: MockProjectState = {
      id,
      name: cleanName,
      description: cleanDesc,
      isPublic: false,
      shareToken: null,
      fileIds: [],
      updatedAt: new Date().toISOString(),
    };
    mockProjects.unshift(newProj);
    return delay({
      id: newProj.id,
      name: newProj.name,
      description: newProj.description,
      isPublic: false,
      shareToken: null,
      fileCount: 0,
      files: [],
      updatedAt: newProj.updatedAt,
    });
  },

  async updateProject(id: string, name: string, description?: string): Promise<SPProject> {
    const cleanName = sanitizeInput(name);
    if (!cleanName) {
      throw new ServerException("name: can't be blank", 422, { name: ["can't be blank"] });
    }
    const p = mockProjects.find((x) => x.id === id);
    if (!p) throw new Error("Project not found");
    p.name = cleanName;
    if (description !== undefined) p.description = sanitizeInput(description, true);
    p.updatedAt = new Date().toISOString();
    return delay({
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: p.isPublic,
      shareToken: p.shareToken,
      updatedAt: p.updatedAt,
    });
  },

  async deleteProject(id: string): Promise<void> {
    mockProjects = mockProjects.filter((x) => x.id !== id);
    await delay(undefined);
  },

  async addFileToProject(projectId: string, fileId: string): Promise<void> {
    const p = mockProjects.find((x) => x.id === projectId);
    if (!p) throw new Error("Project not found");
    if (p.fileIds.length >= 200) {
      throw new ServerException("Project is full (max 200 files)", 422);
    }
    if (!p.fileIds.includes(fileId)) {
      p.fileIds.push(fileId);
      p.updatedAt = new Date().toISOString();
    }
    await delay(undefined);
  },

  async removeFileFromProject(projectId: string, fileId: string): Promise<void> {
    const p = mockProjects.find((x) => x.id === projectId);
    if (!p) throw new Error("Project not found");
    p.fileIds = p.fileIds.filter((id) => id !== fileId);
    p.updatedAt = new Date().toISOString();
    await delay(undefined);
  },

  async enableProjectShare(projectId: string): Promise<{ isPublic: boolean; shareToken: string }> {
    const p = mockProjects.find((x) => x.id === projectId);
    if (!p) throw new Error("Project not found");
    p.isPublic = true;
    p.shareToken = p.shareToken || `token-${generateUUID().slice(0, 8)}`;
    await delay(undefined);
    return { isPublic: true, shareToken: p.shareToken };
  },

  async disableProjectShare(projectId: string): Promise<void> {
    const p = mockProjects.find((x) => x.id === projectId);
    if (!p) throw new Error("Project not found");
    p.isPublic = false;
    p.shareToken = null;
    await delay(undefined);
  },

  async fetchFileProjectMemberships(fileId: string): Promise<ProjectMembership[]> {
    return delay(
      mockProjects.map((p) => ({
        id: p.id,
        name: p.name,
        inProject: p.fileIds.includes(fileId),
      })),
    );
  },

  async fetchSharedProject(token: string): Promise<SPProject> {
    const p = mockProjects.find((x) => x.shareToken === token && x.isPublic);
    if (!p) throw new Error("Shared project not found");
    const files = FILES.filter((f) => p.fileIds.includes(f.id)).map(fileOf);
    return delay({
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: true,
      files,
    });
  },
};

export const mockAuth = {
  async checkAuth(): Promise<string | null> {
    // Same contract as production: a previously issued token stays valid.
    return localStorage.getItem("x-auth-token");
  },

  async signInWithGoogle(): Promise<string | null> {
    localStorage.setItem("x-auth-token", MOCK_JWT);
    try {
      localStorage.setItem(
        "cached_user_data",
        JSON.stringify(MOCK_USER),
      );
    } catch {
      /* ignore quota errors */
    }
    await delay(undefined);
    return MOCK_JWT;
  },

  async getCurrentUser(): Promise<User> {
    if (localStorage.getItem("x-auth-token") == null)
      throw new Error("No token found");
    return delay({ ...MOCK_USER });
  },

  async logout(): Promise<void> {
    localStorage.removeItem("x-auth-token");
    localStorage.removeItem("cached_user_data");
  },
};
