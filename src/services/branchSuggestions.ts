import { useState, useEffect } from "react";
import { remoteDataSource } from "../api/remoteDataSource";
import type { Branch, Course } from "../types";

export const EMAIL_BRANCH_MAP: Record<string, string> = {
  cs: "Computer Science & Engineering",
  cse: "Computer Science & Engineering",
  ma: "Mathematics and Computing",
  math: "Mathematics and Computing",
  mnc: "Mathematics and Computing",
  ee: "Electrical Engineering",
  ece: "Electronics & Communication Engineering",
  ec: "Electronics & Communication Engineering",
  me: "Mechanical Engineering",
  mech: "Mechanical Engineering",
  ce: "Civil Engineering",
  civ: "Civil Engineering",
  ch: "Chemical Engineering",
  che: "Chemical Engineering",
  bt: "Bioscience & Bioengineering",
  bsbe: "Bioscience & Bioengineering",
  be: "Bioscience & Bioengineering",
  ar: "Architecture",
  arch: "Architecture",
  mt: "Metallurgical & Materials Engineering",
  mme: "Metallurgical & Materials Engineering",
  pe: "Production & Industrial Engineering",
  pie: "Production & Industrial Engineering",
  ds: "Data Science and Artificial Intelligence",
  dsai: "Data Science and Artificial Intelligence",
  mfs: "Data Science and Artificial Intelligence",
  ep: "Engineering Physics",
  ph: "Physics",
  phy: "Physics",
  cy: "Chemical Sciences",
  es: "Earth Sciences",
  eq: "Earthquake Engineering",
  hy: "Hydrology",
  hs: "Economics",
  hss: "Economics",
  des: "Design",
  design: "Design",
  dod: "Design",
  en: "Energy Engineering",
  hre: "Energy Engineering",
  ms: "Management Studies",
  doms: "Management Studies",
  wr: "Water Resources Development and Management",
  wrdm: "Water Resources Development and Management",
  nano: "Nanotechnology",
  dmm: "Disaster Mitigation and Management",
  ciks: "Indian Knowledge Systems",
};

/** Extracts branch code from [username]@[branch_code].iitr.ac.in */
export function getBranchCodeFromEmail(email?: string | null): string | null {
  if (!email) return null;
  const match = email.trim().toLowerCase().match(/@([a-z0-9_-]+)\.iitr\.ac\.in$/);
  return match ? match[1] : null;
}

/** Matches a student email to a Branch entity from the backend/mock */
export function findBranchForEmail(email: string | null | undefined, branches: Branch[]): Branch | null {
  if (!branches || branches.length === 0) return null;
  const code = getBranchCodeFromEmail(email);
  if (!code) return null;

  const targetBranchName = EMAIL_BRANCH_MAP[code];

  if (targetBranchName) {
    const match = branches.find(
      (b) =>
        b.name.toLowerCase() === targetBranchName.toLowerCase() ||
        b.department.toLowerCase().includes(targetBranchName.toLowerCase()) ||
        b.name.toLowerCase() === code,
    );
    if (match) return match;
  }

  // Also check if any branch name or department directly matches the code
  const directMatch = branches.find(
    (b) =>
      b.name.toLowerCase() === code ||
      b.department.toLowerCase().includes(code),
  );
  if (directMatch) return directMatch;

  // Cannot determine branch: return null so standard "No Pinned Courses" is displayed
  return null;
}

/** Picks 1 representative course from each semester up to maxSem (preferring PCC) */
export function pickSemesterCourses(courses: Course[], maxSem = 6): Course[] {
  const semMap = new Map<number, Course>();

  for (const course of courses) {
    if (course.semester >= 1 && course.semester <= maxSem) {
      const existing = semMap.get(course.semester);
      if (
        !existing ||
        (course.component === "PCC" && existing.component !== "PCC")
      ) {
        semMap.set(course.semester, course);
      }
    }
  }

  return Array.from(semMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([_, c]) => c);
}

export function useBranchSuggestedCourses(userEmail?: string | null, enabled: boolean = true) {
  const [branch, setBranch] = useState<Branch | null>(null);
  const [suggestedCourses, setSuggestedCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setSuggestedCourses([]);
      return;
    }

    const abort = new AbortController();

    async function loadSuggestions() {
      try {
        setLoading(true);

        const branches = await remoteDataSource.fetchBranches(abort.signal);
        if (abort.signal.aborted) return;

        const matchedBranch = findBranchForEmail(userEmail, branches);
        setBranch(matchedBranch);

        if (!matchedBranch) {
          setSuggestedCourses([]);
          setLoading(false);
          return;
        }

        const courses = await remoteDataSource.fetchSuggestedCourses(matchedBranch.id, abort.signal);
        if (abort.signal.aborted) return;

        const picked = pickSemesterCourses(courses, 6);
        setSuggestedCourses(picked);
      } catch {
        if (!abort.signal.aborted) {
          setSuggestedCourses([]);
        }
      } finally {
        if (!abort.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadSuggestions();

    return () => {
      abort.abort();
    };
  }, [userEmail, enabled]);

  return { branch, suggestedCourses, loading };
}
