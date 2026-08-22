/// Port of the Dart entities/models (lib/features/studymaterial/domain/entities,
/// data/models and lib/core/models).

export type FileType = "notes" | "tutorial" | "book" | "pyq" | "other";

export function fileTypeFromString(value: string): FileType {
  switch (value) {
    case "notes":
      return "notes";
    case "tutorial":
      return "tutorial";
    case "book":
      return "book";
    case "pyq":
      return "pyq";
    default:
      return "other";
  }
}

export interface Branch {
  id: number;
  name: string;
  department: string;
}

export interface Course {
  id: number;
  courseCode: string;
  courseName: string;
  semester: number;
  branchId: number;
  files?: number[] | null;
}

/** Local file record. `path`/`bytes` only exist for a picked upload. */
export interface SPFile {
  id: number;
  name: string;
  courseCode: string;
  s3Url: string;
  status: string;
  description: string;
  type: FileType;
  requestId?: number | null;
  path?: string | null;
  bytes?: Uint8Array | null;
}

export function fileFromJson(map: Record<string, unknown>): SPFile {
  return {
    id: map["file_id"] as number,
    name: map["file_name"] as string,
    courseCode: (map["course_code"] as string) ?? "",
    s3Url: map["file_s3_url"] as string,
    status: (map["file_status"] as string) ?? "approved",
    description: map["file_description"] as string,
    type: fileTypeFromString((map["file_type"] as string) ?? "other"),
    path: (map["path"] as string) ?? "",
    requestId: (map["request_id"] as number) ?? null,
  };
}

export function fileToJson(file: SPFile): Record<string, unknown> {
  return {
    file_id: file.id,
    file_name: file.name,
    course_code: file.courseCode,
    file_s3_url: file.s3Url,
    file_status: file.status,
    file_description: file.description,
    file_type: file.type,
    path: file.path ?? null,
    request_id: file.requestId ?? null,
  };
}

export interface SPActivity {
  id: number;
  name: string;
  type: string;
  description: string;
  status: string;
}

export type ReportType =
  | "brokenLink"
  | "wrongContent"
  | "duplicate"
  | "lowQuality"
  | "wrongLocation"
  | "other";

const REPORT_TYPE_TO_STRING: Record<ReportType, string> = {
  brokenLink: "broken_link",
  wrongContent: "wrong_content",
  duplicate: "duplicate",
  lowQuality: "low_quality",
  wrongLocation: "wrong_location",
  other: "other",
};

function reportTypeFromString(value: string): ReportType {
  switch (value) {
    case "broken_link":
      return "brokenLink";
    case "wrong_content":
      return "wrongContent";
    case "duplicate":
      return "duplicate";
    case "low_quality":
      return "lowQuality";
    case "wrong_location":
      return "wrongLocation";
    default:
      return "other";
  }
}

export { REPORT_TYPE_TO_STRING, reportTypeFromString };

export interface SPRequest {
  name: string;
  type: string;
  description: string;
}

export interface User {
  id: number;
  name: string;
  enrollmentNumber: number;
  googleId: string;
  email: string;
  avatar: string;
}
