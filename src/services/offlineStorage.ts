import { openDB, type DBSchema, type IDBPDatabase } from "idb";

interface OfflinePDFRecord {
  fileId: string;
  name: string;
  courseCode?: string;
  bytes: ArrayBuffer;
  sizeBytes: number;
  cachedAt: number;
}

interface OfflinePDFDB extends DBSchema {
  offline_pdfs: {
    key: string;
    value: OfflinePDFRecord;
  };
}

const DB_NAME = "studyportal-offline-pdfs";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<OfflinePDFDB>> | null = null;

function getDB(): Promise<IDBPDatabase<OfflinePDFDB>> {
  if (!dbPromise) {
    dbPromise = openDB<OfflinePDFDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("offline_pdfs")) {
          db.createObjectStore("offline_pdfs", { keyPath: "fileId" });
        }
      },
      terminated() {
        dbPromise = null;
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export const offlineStorage = {
  async save(fileId: string, bytes: Uint8Array | ArrayBuffer, meta: { name: string; courseCode?: string }): Promise<void> {
    if (!fileId) return;
    try {
      const db = await getDB();
      // Safely clone ArrayBuffer without throwing if detached
      let buffer: ArrayBuffer;
      if (bytes instanceof Uint8Array) {
        if (bytes.buffer.byteLength === 0) {
          return;
        }
        try {
          buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        } catch {
          return;
        }
      } else {
        if (bytes.byteLength === 0) return;
        try {
          buffer = bytes.slice(0);
        } catch {
          return;
        }
      }

      const record: OfflinePDFRecord = {
        fileId,
        name: meta.name,
        courseCode: meta.courseCode,
        bytes: buffer,
        sizeBytes: buffer.byteLength,
        cachedAt: Date.now(),
      };

      await db.put("offline_pdfs", record);
    } catch (e) {
      console.warn("Failed to save PDF to offline storage:", e);
    }
  },

  async get(fileId: string): Promise<Uint8Array | null> {
    if (!fileId) return null;
    try {
      const db = await getDB();
      const record = await db.get("offline_pdfs", fileId);
      if (!record || !record.bytes) return null;
      return new Uint8Array(record.bytes);
    } catch (e) {
      console.warn("Failed to retrieve PDF from offline storage:", e);
      return null;
    }
  },

  async has(fileId: string): Promise<boolean> {
    if (!fileId) return false;
    try {
      const db = await getDB();
      const count = await db.count("offline_pdfs", fileId);
      return count > 0;
    } catch {
      return false;
    }
  },

  async remove(fileId: string): Promise<void> {
    if (!fileId) return;
    try {
      const db = await getDB();
      await db.delete("offline_pdfs", fileId);
    } catch (e) {
      console.warn("Failed to remove PDF from offline storage:", e);
    }
  },

  async listAll(): Promise<Array<{ fileId: string; name: string; sizeBytes: number; cachedAt: number }>> {
    try {
      const db = await getDB();
      const all = await db.getAll("offline_pdfs");
      return all.map((r) => ({
        fileId: r.fileId,
        name: r.name,
        sizeBytes: r.sizeBytes,
        cachedAt: r.cachedAt,
      }));
    } catch {
      return [];
    }
  },
};
