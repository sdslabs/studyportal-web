/// Port of file_icons.dart.
import type { FileType } from "../types";

const FILE_TYPE_META: Record<FileType, { color: string; title: string }> = {
  notes: { color: "#386ED3", title: "NOTES" },
  book: { color: "#CF4141", title: "BOOK" },
  other: { color: "#892DD1", title: "OTHER" },
  pyq: { color: "#0F871D", title: "PYQS" },
  tutorial: { color: "#946F11", title: "TUT" },
};

export function FileIcons({ fileType }: { fileType: FileType }) {
  const meta = FILE_TYPE_META[fileType] ?? {
    color: "#20284c",
    title: String(fileType || "FILE").slice(0, 4).toUpperCase(),
  };
  return (
    <div className="sp-file-type-icon" style={{ background: meta.color }}>
      {meta.title}
    </div>
  );
}
