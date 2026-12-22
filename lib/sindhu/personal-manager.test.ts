import { beforeEach, describe, expect, it, vi } from "vitest";

const files = new Map<string, string>();
const scheduled: string[] = [];
const cancelled: string[] = [];
let permissionGranted = true;
let failWrites = false;

vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///docs/",
  getInfoAsync: async (p: string) => ({ exists: files.has(p) }),
  readAsStringAsync: async (p: string) => {
    const v = files.get(p);
    if (v === undefined) throw new Error("ENOENT");
    return v;
  },
  writeAsStringAsync: async (p: string, c: string) => {
    if (failWrites) throw new Error("disk full");
    files.set(p, c);
  },
  copyAsync: async ({ from, to }: { from: string; to: string }) => { files.set(to, files.get(from) ?? ""); },
  moveAsync: async ({ from, to }: { from: string; to: string }) => { files.set(to, files.get(from) ?? ""); files.delete(from); },
  deleteAsync: async (p: string) => { files.delete(p); },
}));
vi.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  AndroidImportance: { HIGH: 4 },
  getPermissionsAsync: async () => ({ granted: permissionGranted }),
  requestPermissionsAsync: async () => ({ granted: permissionGranted }),
  setNotificationChannelAsync: async () => undefined,
  scheduleNotificationAsync: async () => { const id = "n" + (scheduled.length + 1); scheduled.push(id); return id; },
  cancelScheduledNotificationAsync: async (id: string) => { cancelled.push(id); },
}));

import {
  createPersonalTask, deletePersonalTask, listPersonalTasks, updatePersonalTaskStatus,
} from "./personal-manager";

const future = () => Date.now() + 3_600_000;
const FILE = "file:///docs/sindhu-personal-tasks.json";

beforeEach(() => {
  files.clear(); scheduled.length = 0; cancelled.length = 0;
  permissionGranted = true; failWrites = false;
});

describe("Personal Manager", () => {
  it("creates, lists and persists a task", async () => {
    const t = await createPersonalTask({ title: " Buy milk ", description: "2 litres" });
    expect(t).toMatchObject({ title: "Buy milk", status: "PENDING", reminderId: null });
    expect((await listPersonalTasks()).map(x => x.id)).toEqual([t.id]);
  });

  it("rejects empty, oversized and past-due input", async () => {
    await expect(createPersonalTask({ title: "", description: "x" })).rejects.toThrow();
    await expect(createPersonalTask({ title: "a".repeat(181), description: "x" })).rejects.toThrow();
    await expect(createPersonalTask({ title: "a", description: "x", dueAt: Date.now() - 1000 })).rejects.toThrow();
    expect(await listPersonalTasks()).toEqual([]);
  });

  it("schedules a reminder and cancels it on completion", async () => {
    const t = await createPersonalTask({ title: "a", description: "b", dueAt: future() });
    expect(t.reminderId).toBe("n1");
    await updatePersonalTaskStatus(t.id, "COMPLETED");
    expect(cancelled).toEqual(["n1"]);
    expect((await listPersonalTasks())[0]).toMatchObject({ status: "COMPLETED", reminderId: null });
  });

  it("refuses a reminder without notification permission and saves nothing", async () => {
    permissionGranted = false;
    await expect(createPersonalTask({ title: "a", description: "b", dueAt: future() })).rejects.toThrow();
    expect(scheduled).toHaveLength(0);
    expect(await listPersonalTasks()).toEqual([]);
  });

  it("cancels the reminder when persisting fails", async () => {
    failWrites = true;
    await expect(createPersonalTask({ title: "a", description: "b", dueAt: future() })).rejects.toThrow("disk full");
    expect(cancelled).toEqual(["n1"]);
  });

  it("deletes a task and its reminder; unknown id returns false", async () => {
    const t = await createPersonalTask({ title: "a", description: "b", dueAt: future() });
    expect(await deletePersonalTask("nope")).toBe(false);
    expect(await deletePersonalTask(t.id)).toBe(true);
    expect(cancelled).toEqual(["n1"]);
    expect(await listPersonalTasks()).toEqual([]);
  });

  it("does not overwrite a corrupted file", async () => {
    files.set(FILE, "{not json");
    await expect(listPersonalTasks()).rejects.toThrow();
    await expect(createPersonalTask({ title: "a", description: "b" })).rejects.toThrow();
    expect(files.get(FILE)).toBe("{not json");
  });

  it("serialises concurrent creates without losing tasks", async () => {
    await Promise.all([1, 2, 3, 4, 5].map(i => createPersonalTask({ title: "t" + i, description: "d" })));
    expect(await listPersonalTasks()).toHaveLength(5);
  });

  it("sorts by due date with undated tasks last", async () => {
    const none = await createPersonalTask({ title: "none", description: "d" });
    const late = await createPersonalTask({ title: "late", description: "d", dueAt: future() + 5000 });
    const soon = await createPersonalTask({ title: "soon", description: "d", dueAt: future() });
    expect((await listPersonalTasks()).map(t => t.id)).toEqual([soon.id, late.id, none.id]);
  });
});
