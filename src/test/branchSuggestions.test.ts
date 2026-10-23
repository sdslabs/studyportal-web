import { describe, it, expect } from "vitest";
import {
  getBranchCodeFromEmail,
  findBranchForEmail,
  pickSemesterCourses,
  EMAIL_BRANCH_MAP,
} from "../services/branchSuggestions";
import type { Branch, Course } from "../types";

describe("branchSuggestions", () => {
  describe("getBranchCodeFromEmail", () => {
    it("extracts branch code from standard IITR departmental email", () => {
      expect(getBranchCodeFromEmail("anee_j@ma.iitr.ac.in")).toBe("ma");
      expect(getBranchCodeFromEmail("ajain@cs.iitr.ac.in")).toBe("cs");
      expect(getBranchCodeFromEmail("student@ece.iitr.ac.in")).toBe("ece");
      expect(getBranchCodeFromEmail("user@me.iitr.ac.in")).toBe("me");
      expect(getBranchCodeFromEmail("user@ce.iitr.ac.in")).toBe("ce");
    });

    it("returns null for non-departmental or external emails", () => {
      expect(getBranchCodeFromEmail("aarav.sharma@iitr.ac.in")).toBeNull();
      expect(getBranchCodeFromEmail("user@gmail.com")).toBeNull();
      expect(getBranchCodeFromEmail("")).toBeNull();
      expect(getBranchCodeFromEmail(null)).toBeNull();
    });
  });

  describe("findBranchForEmail", () => {
    const branches: Branch[] = [
      { id: "b-cs", name: "Computer Science & Engineering", department: "Department of Computer Science & Engineering" },
      { id: "b-ma", name: "Mathematics and Computing", department: "Department of Mathematics" },
      { id: "b-ee", name: "Electrical Engineering", department: "Department of Electrical Engineering" },
      { id: "b-me", name: "Mechanical Engineering", department: "Department of Mechanical and Industrial Engineering" },
    ];

    it("maps departmental email to correct branch entity", () => {
      const branchCs = findBranchForEmail("ajain@cs.iitr.ac.in", branches);
      expect(branchCs?.id).toBe("b-cs");

      const branchMa = findBranchForEmail("anee_j@ma.iitr.ac.in", branches);
      expect(branchMa?.id).toBe("b-ma");

      const branchEe = findBranchForEmail("student@ee.iitr.ac.in", branches);
      expect(branchEe?.id).toBe("b-ee");
    });

    it("returns null when branch cannot be determined so normal empty state is shown", () => {
      const fallback = findBranchForEmail("user@iitr.ac.in", branches);
      expect(fallback).toBeNull();

      const unknown = findBranchForEmail("user@unknown.iitr.ac.in", branches);
      expect(unknown).toBeNull();
    });
  });

  describe("pickSemesterCourses", () => {
    const courses: Course[] = [
      { id: "1", courseCode: "CS-101", courseName: "Programming", semester: 1, component: "PCC" },
      { id: "2", courseCode: "MA-101", courseName: "Calculus", semester: 1, component: "BSC" },
      { id: "3", courseCode: "CS-102", courseName: "Data Structures", semester: 2, component: "PCC" },
      { id: "4", courseCode: "CS-201", courseName: "Computer Architecture", semester: 3, component: "PCC" },
      { id: "5", courseCode: "CS-202", courseName: "Automata", semester: 4, component: "PCC" },
      { id: "6", courseCode: "CS-301", courseName: "DBMS", semester: 5, component: "PCC" },
      { id: "7", courseCode: "CS-302", courseName: "Operating Systems", semester: 6, component: "PCC" },
      { id: "8", courseCode: "CS-401", courseName: "AI", semester: 7, component: "PEC" },
    ];

    it("picks one course per semester up to semester 6", () => {
      const picked = pickSemesterCourses(courses, 6);
      expect(picked.length).toBe(6);
      expect(picked.map((c) => c.semester)).toEqual([1, 2, 3, 4, 5, 6]);
      // Should prefer PCC over BSC in semester 1
      expect(picked[0].courseCode).toBe("CS-101");
    });
  });

  describe("EMAIL_BRANCH_MAP", () => {
    it("contains mappings for all major IIT Roorkee engineering & science branches", () => {
      expect(EMAIL_BRANCH_MAP["cs"]).toBe("Computer Science & Engineering");
      expect(EMAIL_BRANCH_MAP["ma"]).toBe("Mathematics and Computing");
      expect(EMAIL_BRANCH_MAP["ece"]).toBe("Electronics & Communication Engineering");
      expect(EMAIL_BRANCH_MAP["ee"]).toBe("Electrical Engineering");
      expect(EMAIL_BRANCH_MAP["me"]).toBe("Mechanical Engineering");
      expect(EMAIL_BRANCH_MAP["ce"]).toBe("Civil Engineering");
      expect(EMAIL_BRANCH_MAP["ch"]).toBe("Chemical Engineering");
      expect(EMAIL_BRANCH_MAP["bt"]).toBe("Bioscience & Bioengineering");
      expect(EMAIL_BRANCH_MAP["ar"]).toBe("Architecture");
      expect(EMAIL_BRANCH_MAP["dsai"]).toBe("Data Science and Artificial Intelligence");
    });
  });
});
