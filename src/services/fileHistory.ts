import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from "idb";
import { fileFromJson, fileToJson, type FileResponseDTO, type SPFile } from "../types";

type HistoryKind = "recents" | "downloads";
interface HistoryDB extends DBSchema {
  histories: {
    key: [string, HistoryKind];
    value: { userId: string; kind: HistoryKind; files: FileResponseDTO[] };
  };
}

export const HISTORY_TIMEOUT_MS = 10_000;
type HistoryTransaction = IDBPTransaction<HistoryDB, ["histories"], "readonly" | "readwrite">;

function withHistory<T>(run: (
  db: IDBPDatabase<HistoryDB>, track: (tx: HistoryTransaction) => void,
) => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let db: IDBPDatabase<HistoryDB> | undefined;
    let tx: HistoryTransaction | undefined;
    let finished = false;
    const finish = (error?: unknown, value?: T) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (error && tx) { try { tx.abort(); } catch { /* Already completed. */ } }
      db?.close();
      if (error) reject(error);
      else resolve(value as T);
    };
    const timer = setTimeout(() => finish(new Error("File history timed out. Please try again.")), HISTORY_TIMEOUT_MS);
    let opening: Promise<IDBPDatabase<HistoryDB>>;
    try {
      opening = openDB<HistoryDB>("studyportal-file-history", 1, {
        upgrade(connection) {
          connection.createObjectStore("histories", { keyPath: ["userId", "kind"] });
        },
        blocked() { finish(new Error("File history is busy in another tab. Close that tab and retry.")); },
        blocking() { finish(new Error("File history changed in another tab. Please retry.")); },
        terminated() { finish(new Error("File history connection was interrupted. Please retry.")); },
      });
    } catch (error) { finish(error); return; }
    void opening.then(async connection => {
      db = connection;
      // IndexedDB opens cannot be cancelled. Close a late connection without
      // starting the operation (especially a write) after its deadline.
      if (finished) { db.close(); return; }
      try {
        const value = await run(db, transaction => {
          tx = transaction;
          void tx.done.catch(() => {});
        });
        finish(undefined, value);
      } catch (error) { finish(error); }
    }, error => finish(error));
  });
}

// Each operation closes its connection, so failed opens can be retried and
// another tab can upgrade the database. Read-modify-write stays in one
// transaction to avoid losing concurrent additions (including across tabs).
export const fileHistory = {
  async list(userId: string, kind: HistoryKind): Promise<SPFile[]> {
    if (!userId) return [];
    return withHistory(async (db, track) => {
      const tx = db.transaction("histories", "readonly");
      track(tx);
      const record = await tx.store.get([userId, kind]);
      await tx.done;
      return (record?.files ?? []).map(fileFromJson);
    });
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
  await withHistory(async (db, track) => {
    const tx = db.transaction("histories", "readwrite");
    track(tx);
    // Attach an error handler immediately: request failures also abort tx.done.
    const done = tx.done;
    void done.catch(() => {});
    const record = await tx.store.get([userId, kind]);
    await tx.store.put({ userId, kind, files: change(record?.files ?? []) });
    await done;
  });
}
