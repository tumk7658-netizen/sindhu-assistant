import { beforeEach, describe, expect, it, vi } from "vitest";

const fileState = vi.hoisted(() => ({ files: new Map<string, string>() }));

vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "/sandbox/",
  getInfoAsync: async (uri: string) => ({
    exists: fileState.files.has(uri),
    size: fileState.files.get(uri)?.length ?? 0,
    modificationTime: Date.now() / 1000,
  }),
  readAsStringAsync: async (uri: string) => {
    const value = fileState.files.get(uri);
    if (value === undefined) throw new Error("file missing");
    return value;
  },
  writeAsStringAsync: async (uri: string, value: string) => {
    fileState.files.set(uri, value);
  },
  copyAsync: async ({ from, to }: { from: string; to: string }) => {
    const value = fileState.files.get(from);
    if (value === undefined) throw new Error("source missing");
    if (fileState.files.has(to)) throw new Error("destination exists");
    fileState.files.set(to, value);
  },
  moveAsync: async ({ from, to }: { from: string; to: string }) => {
    const value = fileState.files.get(from);
    if (value === undefined) throw new Error("source missing");
    fileState.files.set(to, value);
    fileState.files.delete(from);
  },
  deleteAsync: async (uri: string) => { fileState.files.delete(uri); },
  readDirectoryAsync: async (directory: string) =>
    [...fileState.files.keys()]
      .filter((uri) => uri.startsWith(directory))
      .map((uri) => uri.slice(directory.length)),
  StorageAccessFramework: {
    requestDirectoryPermissionsAsync: async () => ({
      granted: true,
      directoryUri: "content://memory-export",
    }),
    createFileAsync: async (directoryUri: string, name: string) => `${directoryUri}/${name}`,
  },
}));

import {
  createSindhuNote,
  deleteSindhuNote,
  exportSindhuMemoryToAndroidFolder,
  listSindhuMemoryBackups,
  listSindhuNotes,
  retrieveSindhuNotes,
  updateSindhuNote,
} from "./notes-storage";

describe("Smart Memory local storage", () => {
  beforeEach(() => { fileState.files.clear(); });

  it("creates, edits, retrieves, and deletes notes without losing other notes", async () => {
    const first = await createSindhuNote("வீட்டு வேலை", "வீட்டில் பெயிண்டிங் வேலை திட்டம்");
    const second = await createSindhuNote("பயண நினைவு", "தர்மபுரி பயண விவரம்");

    const updated = await updateSindhuNote(first.id, "மாற்றிய பெயிண்டிங் திட்டம்", "புதிய வேலைத் திட்டம்");
    expect(updated.title).toBe("புதிய வேலைத் திட்டம்");
    expect(await retrieveSindhuNotes("பெயிண்டிங்", 5)).toHaveLength(1);
    expect((await listSindhuNotes()).map((note) => note.id)).toContain(second.id);

    expect(await deleteSindhuNote(first.id)).toBe(true);
    expect((await listSindhuNotes()).map((note) => note.id)).toEqual([second.id]);
  });

  it("creates an automatic pre-change backup and restores the latest valid backup after JSON corruption", async () => {
    const note = await createSindhuNote("முதல் தலைப்பு", "முதல் உள்ளடக்கம்");
    await updateSindhuNote(note.id, "இரண்டாவது உள்ளடக்கம்", "இரண்டாவது தலைப்பு");

    const backups = await listSindhuMemoryBackups();
    expect(backups).toHaveLength(1);
    expect(JSON.parse(fileState.files.get(backups[0].uri) ?? "[]")[0].title).toBe("முதல் தலைப்பு");

    fileState.files.set("/sandbox/sindhu-notes.json", "{broken-json");
    const recovered = await listSindhuNotes();
    expect(recovered[0].title).toBe("முதல் தலைப்பு");
    expect([...fileState.files.keys()].some((uri) => uri.includes(".corrupt-"))).toBe(true);
  });

  it("exports the complete memory collection as a JSON file through Android folder access", async () => {
    await createSindhuNote("Export தலைப்பு", "முழு நினைவக விவரம்");
    const uri = await exportSindhuMemoryToAndroidFolder();
    expect(uri).toContain("content://memory-export/");
    const exported = JSON.parse(fileState.files.get(uri as string) ?? "{}");
    expect(exported.format).toBe("sindhu-memory-export-v1");
    expect(exported.notes).toHaveLength(1);
    expect(exported.notes[0].content).toBe("முழு நினைவக விவரம்");
  });
});
