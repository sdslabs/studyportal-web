import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { offlineStorage } from "../services/offlineStorage";

describe("offlineStorage", () => {
  it("saves, retrieves, and checks existence of PDF bytes", async () => {
    const fileId = "test-file-123";
    const dummyBytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]); // %PDF-1.4

    expect(await offlineStorage.has(fileId)).toBe(false);
    expect(await offlineStorage.get(fileId)).toBeNull();

    await offlineStorage.save(fileId, dummyBytes, { name: "Quiz1.pdf", courseCode: "MIN-101" });

    expect(await offlineStorage.has(fileId)).toBe(true);
    const retrieved = await offlineStorage.get(fileId);
    expect(retrieved).not.toBeNull();
    expect(Array.from(retrieved!)).toEqual(Array.from(dummyBytes));

    const all = await offlineStorage.listAll();
    expect(all).toHaveLength(1);
    expect(all[0].fileId).toBe(fileId);
    expect(all[0].name).toBe("Quiz1.pdf");

    await offlineStorage.remove(fileId);
    expect(await offlineStorage.has(fileId)).toBe(false);
    expect(await offlineStorage.get(fileId)).toBeNull();
  });
});
