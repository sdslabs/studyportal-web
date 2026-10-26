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
  id: string;
  name: string;
  department: string;
}

export interface Course {
  id: string;
  courseCode: string;
  courseName: string;
  semester: number;
  component?: string | null;
  components?: string[];
  department?: string;
}

export interface CourseResponseDTO {
  id: string;
  course_code: string;
  course_name: string;
  semester: number;
  component?: string | null;
  components?: string[];
  department?: string;
}

/** Local file record. `path`/`bytes` only exist for a picked upload. */
export interface SPFile {
  id: string;
  name: string;
  courseCode: string;
  s3Url: string;
  status: string;
  description: string;
  type: FileType;
  year?: number | null;
  likesCount?: number;
  likedByMe?: boolean;
  courseId?: string;
  userId?: string | null;
  requestId: string | null;
  path?: string;
  bytes?: Uint8Array;
  sizeBytes?: number;
  uploadFields?: Record<string, string>;
  uploadMethod?: string;
}

export interface FileResponseDTO {
  file_id: string;
  file_name: string;
  course_code: string;
  file_s3_url: string;
  file_status: string;
  file_description: string;
  file_type: string;
  year?: number | null;
  likes_count?: number;
  liked_by_me?: boolean;
  course_id?: string;
  user_id?: string | null;
  request_id: string | null;
  path?: string;
}

export function fileFromJson(dto: FileResponseDTO): SPFile {
  return {
    id: dto.file_id,
    name: dto.file_name,
    courseCode: dto.course_code,
    s3Url: dto.file_s3_url,
    status: dto.file_status,
    description: dto.file_description,
    type: fileTypeFromString(dto.file_type),
    year: dto.year ?? null,
    likesCount: dto.likes_count ?? 0,
    likedByMe: dto.liked_by_me ?? false,
    courseId: dto.course_id,
    userId: dto.user_id,
    path: dto.path,
    requestId: dto.request_id,
  };
}

export function fileToJson(file: SPFile): FileResponseDTO {
  return {
    file_id: file.id,
    file_name: file.name,
    course_code: file.courseCode,
    file_s3_url: file.s3Url,
    file_status: file.status,
    file_description: file.description,
    file_type: file.type,
    year: file.year,
    likes_count: file.likesCount,
    liked_by_me: file.likedByMe,
    course_id: file.courseId,
    user_id: file.userId,
    path: file.path,
    request_id: file.requestId,
  };
}

export type ActivityKind = "upload" | "request" | "report";

export interface SPProject {
  id: string;
  name: string;
  description?: string | null;
  isPublic: boolean;
  shareToken?: string | null;
  fileCount?: number;
  files?: SPFile[];
  insertedAt?: string;
  updatedAt?: string;
}

export interface ProjectMembership {
  id: string;
  name: string;
  inProject: boolean;
}

export interface SPActivity {
  id: string;
  name: string;
  type: string;
  description: string;
  status: string;
  userId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  isSelf?: boolean;
  kind?: ActivityKind;
  createdAt?: string;
}

export interface ActivityResponseDTO {
  id: string;
  course_code?: string;
  name?: string;
  type: string;
  description: string;
  status: string;
  user_id?: string | null;
  user_name?: string | null;
  user_email?: string | null;
  is_self?: boolean;
  kind?: ActivityKind;
  inserted_at?: string;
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

export interface SPRequestItem {
  id: string;
  courseCode: string;
  description: string;
}

export interface UserResponseDTO {
  id: string;
  name: string;
  email: string;
  google_id: string;
  avatar: string;
  is_admin: boolean;
}

export interface User {
  id: string;
  name: string;
  googleId: string;
  email: string;
  avatar: string;
  isAdmin: boolean;
}
