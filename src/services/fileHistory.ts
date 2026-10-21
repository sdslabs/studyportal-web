import { openDB, type DBSchema } from "idb";
import { fileFromJson, fileToJson, type FileResponseDTO, type SPFile } from "../types";

type HistoryKind = "recents" | "downloads";
interface HistoryDB extends DBSchema {
  histories: {
    key: [string, HistoryKind];
    value: { userId: string; kind: HistoryKind; files: FileResponseDTO[] };
  };
}

function openHistory() {
  return openDB<HistoryDB>("studyportal-file-history", 1, {
    upgrade(db) {
      db.createObjectStore("histories", { keyPath: ["userId", "kind"] });
    },
  });
}

// Each operation closes its connection, so failed opens can be retried and
// another tab can upgrade the database. Read-modify-write stays in one
// transaction to avoid losing concurrent additions (including across tabs).
export const fileHistory = {
  async list(userId: string, kind: HistoryKind): Promise<SPFile[]> {
    if (!userId) return [];
    const db = await openHistory();
    try {
      const record = await db.get("histories", [userId, kind]);
      return (record?.files ?? []).map(fileFromJson);
    } finally {
      db.close();
    }
  },

  async add(userId: string, kind: HistoryKind, file: SPFile): Promise<void> {
    await update(userId, kind, (files) => {
      const next = [fileToJson(file), ...files.filter((f) => f.file_id !== file.id)];
      return kind === "recents" ? next.slice(0, 10) : next;
    });
  },

  async remove(userId: string, kind: HistoryKind, fileId: string): Promise<void> {
    await update(userId, kind, (files) => files.filter((f) => f.file_id !== fileId));
  },
};

async function update(
  userId: string,
  kind: HistoryKind,
  change: (files: FileResponseDTO[]) => FileResponseDTO[],
): Promise<void> {
  if (!userId) return;
  const db = await openHistory();
  try {
    const tx = db.transaction("histories", "readwrite");
    // Attach an error handler immediately: request failures also abort tx.done.
    const done = tx.done;
    void done.catch(() => {});
    const record = await tx.store.get([userId, kind]);
    await tx.store.put({ userId, kind, files: change(record?.files ?? []) });
    await done;
  } finally {
    db.close();
  }
}
