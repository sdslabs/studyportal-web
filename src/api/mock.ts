/// In-browser mock backend used whenever VITE_BACKEND_URL is empty —
/// the README's "demo mode": seeded IITR-style data, instant fake sign-in
/// and simulated uploads/downloads so every page stays explorable offline.
import type { Branch, Course, SPActivity, SPFile, SPRequest, User } from "../types";
import type { ReportType } from "../types";
import { prefs } from "../services/storage";

export const MOCK_USER: User = {
  id: 42,
  name: "Aarav Sharma",
  enrollmentNumber: 2311045,
  googleId: "mock-google-id",
  email: "aarav.sharma@iitr.ac.in",
  avatar: "",
};

const MOCK_JWT =
  "eyJhbGciOiJIUzI1NiJ9." +
  btoa(JSON.stringify({ sub: "42", exp: Math.floor(Date.now() / 1000) + 86_400_000 })) +
  ".mock-signature";

const BRANCHES: Branch[] = [
  { id: 1, name: "MA", department: "Mathematics" },
  { id: 2, name: "PH", department: "Physics" },
  { id: 3, name: "CS", department: "Computer Science & Engineering" },
  { id: 4, name: "EE", department: "Electrical Engineering" },
  { id: 5, name: "ME", department: "Mechanical Engineering" },
  { id: 6, name: "CE", department: "Civil Engineering" },
];

interface SeedCourse {
  id: number;
  courseCode: string;
  courseName: string;
  semester: number;
  branchId: number;
}

const COURSES: SeedCourse[] = [
  { id: 1, courseCode: "MA-101", courseName: "Calculus & Linear Algebra", semester: 1, branchId: 1 },
  { id: 2, courseCode: "MA-102", courseName: "Probability & Statistics", semester: 2, branchId: 1 },
  { id: 3, courseCode: "MA-201", courseName: "Differential Equations", semester: 3, branchId: 1 },
  { id: 4, courseCode: "MA-202", courseName: "Numerical Methods", semester: 4, branchId: 1 },
  { id: 5, courseCode: "PH-101", courseName: "Classical Mechanics", semester: 1, branchId: 2 },
  { id: 6, courseCode: "PH-201", courseName: "Quantum Mechanics I", semester: 3, branchId: 2 },
  { id: 7, courseCode: "PH-301", courseName: "Solid State Physics", semester: 5, branchId: 2 },
  { id: 8, courseCode: "CS-201", courseName: "Data Structures & Algorithms", semester: 3, branchId: 3 },
  { id: 9, courseCode: "CS-202", courseName: "Discrete Mathematics", semester: 4, branchId: 3 },
  { id: 10, courseCode: "CS-301", courseName: "Operating Systems", semester: 5, branchId: 3 },
  { id: 11, courseCode: "CS-302", courseName: "Computer Networks", semester: 5, branchId: 3 },
  { id: 12, courseCode: "CS-401", courseName: "Machine Learning", semester: 7, branchId: 3 },
  { id: 13, courseCode: "CS-402", courseName: "Compiler Design", semester: 7, branchId: 3 },
  { id: 14, courseCode: "EE-101", courseName: "Electric Circuits", semester: 1, branchId: 4 },
  { id: 15, courseCode: "EE-201", courseName: "Signals & Systems", semester: 3, branchId: 4 },
  { id: 16, courseCode: "EE-301", courseName: "Power Electronics", semester: 5, branchId: 4 },
  { id: 17, courseCode: "EE-401", courseName: "Control Systems", semester: 7, branchId: 4 },
  { id: 18, courseCode: "ME-101", courseName: "Engineering Drawing", semester: 1, branchId: 5 },
  { id: 19, courseCode: "ME-201", courseName: "Thermodynamics", semester: 3, branchId: 5 },
  { id: 20, courseCode: "ME-301", courseName: "Fluid Mechanics", semester: 5, branchId: 5 },
  { id: 21, courseCode: "ME-401", courseName: "Heat Transfer", semester: 7, branchId: 5 },
  { id: 22, courseCode: "CE-101", courseName: "Engineering Mechanics", semester: 1, branchId: 6 },
  { id: 23, courseCode: "CE-201", courseName: "Structural Analysis", semester: 3, branchId: 6 },
  { id: 24, courseCode: "CE-301", courseName: "Geotechnical Engineering", semester: 5, branchId: 6 },
];

let nextCourseId = 25;

interface SeedFile {
  id: number;
  name: string;
  courseCode: string;
  status: string;
  description: string;
  type: SPFile["type"];
}

let fileId = 1000;
function seed(
  courseCode: string,
  name: string,
  type: SPFile["type"],
  description = "Shared by a senior, verified by moderators.",
): SeedFile {
  return { id: fileId++, name, courseCode, status: "approved", description, type };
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
    id: 900,
    name: "CS-401",
    type: "notes",
    description: "Shrinkage Methods in Statistical Learning — full unit notes",
    status: "pending",
  },
  {
    id: 901,
    name: "EE-401",
    type: "pyq",
    description: "Root Locus PYQ set from 2023 end-sem",
    status: "approved",
  },
  {
    id: 902,
    name: "ME-301",
    type: "tutorial",
    description: "Boundary layer tutorial sheets (scanned)",
    status: "rejected",
  },
  {
    id: 903,
    name: "MA-202",
    type: "notes",
    description: "Interpolation & curve fitting worked notes",
    status: "pending",
  },
];

// Mutable per-session pin / bookmark sets (like SharedPreferences-backed lists).
let pins: Set<number> = new Set([3, 8]);
let bookmarks: Set<number> = new Set(
  FILES.filter((f) => f.courseCode === "CS-201" || f.id === 16)
    .slice(0, 4)
    .map((f) => f.id),
);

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

  async fetchCourses(branchId: number): Promise<Course[]> {
    return delay(COURSES.filter((c) => c.branchId === branchId));
  },

  async fetchFiles(courseCode: string): Promise<SPFile[]> {
    return delay(FILES.filter((f) => f.courseCode === courseCode).map(fileOf));
  },

  async fetchFile(_fileId: number): Promise<string> {
    return delay(
      URL.createObjectURL(new Blob([DEMO_DOC_HTML], { type: "text/html" })),
    );
  },

  async addPin(courseId: number): Promise<void> {
    pins.add(courseId);
    await delay(undefined);
  },

  async removePin(courseId: number): Promise<void> {
    pins.delete(courseId);
    await delay(undefined);
  },

  async addBookmark(fileIdArg: number): Promise<void> {
    bookmarks.add(fileIdArg);
    await delay(undefined);
  },

  async removeBookmark(fileIdArg: number): Promise<void> {
    bookmarks.delete(fileIdArg);
    await delay(undefined);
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

  async uploadFile(): Promise<{ s3Url: string; fileId: number }> {
    await delay(undefined);
    return { s3Url: "mock://s3", fileId: 5000 + Math.floor(Math.random() * 1000) };
  },

  async uploadFileToS3Bucket(): Promise<void> {
    await delay(undefined);
  },

  async uploadFileComplete(_fileId: number): Promise<void> {
    await delay(undefined);
  },

  async sendFileRequest(request: SPRequest): Promise<string> {
    ACTIVITIES.push({
      id: 1000 + ACTIVITIES.length,
      name: request.name,
      type: request.type,
      description: request.description,
      status: "pending",
    });
    await delay(undefined);
    return "received";
  },

  async getActivities(): Promise<SPActivity[]> {
    return delay([...ACTIVITIES]);
  },

  async fileReport(request: {
    fileId: number;
    types: ReportType[];
    description: string;
  }): Promise<unknown> {
    await delay(undefined);
    return { reported: request.fileId, types: request.types.length };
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
    void prefs;
  },
};
