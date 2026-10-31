/// Port of file_icons.dart.
import type { FileType } from "../types";

const FILE_TYPE_META: Record<FileType, { color: string; title: string; palette: string }> = {
  notes: { color: "#386ED3", title: "NOTES", palette: "blue" },
  book: { color: "#CF4141", title: "BOOK", palette: "red" },
  other: { color: "#892DD1", title: "OTHER", palette: "slate" },
  pyq: { color: "#0F871D", title: "PYQS", palette: "green" },
  tutorial: { color: "#946F11", title: "TUT", palette: "slate" },
};

export function FileIcons({ fileType }: { fileType: FileType }) {
  const meta = FILE_TYPE_META[fileType] ?? {
    color: "#20284c",
    palette: "slate",
    title: String(fileType || "FILE").slice(0, 4).toUpperCase(),
  };
  return (
    <div className="sp-file-type-icon" style={{ background: `var(--sp-card-${meta.palette}, ${meta.color})` }}>
      {meta.title}
    </div>
  );
}
