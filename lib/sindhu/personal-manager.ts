import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

export type SindhuPersonalTask = {
  id: string;
  title: string;
  description: string;
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  dueAt: number | null;
  reminderId: string | null;
  createdAt: number;
  updatedAt: number;
};

const FILE_NAME = "sindhu-personal-tasks.json";
let queue: Promise<unknown> = Promise.resolve();

function locked<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work, work);
  queue = result.then(() => undefined, () => undefined);
  return result;
}
function filePath(): string {
  if (!FileSystem.documentDirectory) throw new Error("சாதனச் சேமிப்பிடம் கிடைக்கவில்லை.");
  return FileSystem.documentDirectory + FILE_NAME;
}
function validTask(value: unknown): value is SindhuPersonalTask {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && !!v.id.trim() &&
    typeof v.title === "string" && !!v.title.trim() && v.title.length <= 180 &&
    typeof v.description === "string" && !!v.description.trim() && v.description.length <= 4000 &&
    ["PENDING", "COMPLETED", "CANCELLED"].includes(String(v.status)) &&
    (v.dueAt === null || (typeof v.dueAt === "number" && Number.isFinite(v.dueAt))) &&
    (v.reminderId === null || typeof v.reminderId === "string") &&
    typeof v.createdAt === "number" && Number.isFinite(v.createdAt) &&
    typeof v.updatedAt === "number" && Number.isFinite(v.updatedAt);
}
async function readTasks(): Promise<SindhuPersonalTask[]> {
  const path = filePath();
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) return [];
  const parsed: unknown = JSON.parse(await FileSystem.readAsStringAsync(path));
  if (!Array.isArray(parsed) || !parsed.every(validTask)) {
    throw new Error("Personal Manager JSON சேதமடைந்துள்ளது; பழைய கோப்பை மாற்றவில்லை.");
  }
  const ids = new Set<string>();
  for (const task of parsed) {
    if (ids.has(task.id)) throw new Error("Task JSON-ல் duplicate ID உள்ளது.");
    ids.add(task.id);
  }
  return parsed;
}
async function writeTasks(tasks: SindhuPersonalTask[]): Promise<void> {
  const path = filePath();
  const temp = path + ".tmp";
  const info = await FileSystem.getInfoAsync(path);
  await FileSystem.writeAsStringAsync(temp, JSON.stringify(tasks, null, 2));
  const check: unknown = JSON.parse(await FileSystem.readAsStringAsync(temp));
  if (!Array.isArray(check) || !check.every(validTask)) {
    await FileSystem.deleteAsync(temp, { idempotent: true });
    throw new Error("Task JSON சரிபார்ப்பு தோல்வி.");
  }
  let backup: string | null = null;
  if (info.exists) {
    backup = path + ".backup-" + Date.now() + ".bak";
    await FileSystem.copyAsync({ from: path, to: backup });
  }
  try {
    if (info.exists) await FileSystem.deleteAsync(path);
    await FileSystem.moveAsync({ from: temp, to: path });
  } catch (error) {
    await FileSystem.deleteAsync(temp, { idempotent: true }).catch(() => undefined);
    if (backup && !(await FileSystem.getInfoAsync(path)).exists) {
      await FileSystem.copyAsync({ from: backup, to: path }).catch(() => undefined);
    }
    throw error;
  }
}
export async function listPersonalTasks(): Promise<SindhuPersonalTask[]> {
  return locked(async () => (await readTasks()).sort((a, b) =>
    (a.dueAt ?? Number.MAX_SAFE_INTEGER) - (b.dueAt ?? Number.MAX_SAFE_INTEGER)));
}
export async function createPersonalTask(input: {
  title: string; description: string; dueAt?: number | null;
}): Promise<SindhuPersonalTask> {
  const title = input.title.trim();
  const description = input.description.trim();
  if (!title || !description) throw new Error("Task தலைப்பும் விளக்கமும் கட்டாயம்.");
  if (title.length > 180 || description.length > 4000) throw new Error("Task உரை அனுமதிக்கப்பட்ட அளவை மீறுகிறது.");
  const dueAt = input.dueAt ?? null;
  if (dueAt !== null && (!Number.isFinite(dueAt) || dueAt <= Date.now())) {
    throw new Error("Reminder நேரம் எதிர்காலத்தில் இருக்க வேண்டும்.");
  }
  return locked(async () => {
    const tasks = await readTasks();
    const now = Date.now();
    let reminderId: string | null = null;
    if (dueAt !== null) reminderId = await scheduleTaskReminder(title, description, dueAt);
    const task: SindhuPersonalTask = {
      id: "task-" + now + "-" + Math.random().toString(36).slice(2, 8),
      title, description, status: "PENDING", dueAt, reminderId,
      createdAt: now, updatedAt: now,
    };
    try {
      await writeTasks([...tasks, task]);
      return task;
    } catch (error) {
      if (reminderId) await Notifications.cancelScheduledNotificationAsync(reminderId).catch(() => undefined);
      throw error;
    }
  });
}
async function scheduleTaskReminder(title: string, description: string, dueAt: number): Promise<string> {
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error("Reminder அனுப்ப Notification அனுமதி தேவை.");
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("sindhu-reminders", {
      name: "Sindhu reminders",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  return Notifications.scheduleNotificationAsync({
    content: { title: "சிந்து நினைவூட்டல்: " + title, body: description, sound: true, data: { source: "personal-manager" } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(dueAt), channelId: "sindhu-reminders" },
  });
}
export async function updatePersonalTaskStatus(id: string, status: SindhuPersonalTask["status"]): Promise<void> {
  return locked(async () => {
    const tasks = await readTasks();
    const index = tasks.findIndex(task => task.id === id);
    if (index < 0) throw new Error("Task கிடைக்கவில்லை.");
    const task = tasks[index];
    tasks[index] = { ...task, status, reminderId: null, updatedAt: Date.now() };
    await writeTasks(tasks);
    // Persist the status first; only then cancel the reminder. If storage fails,
    // the original task and its scheduled reminder remain consistent.
    if (task.reminderId) {
      await Notifications.cancelScheduledNotificationAsync(task.reminderId).catch((error: unknown) =>
        console.error("Could not cancel completed task reminder:", error),
      );
    }
  });
}
export async function deletePersonalTask(id: string): Promise<boolean> {
  return locked(async () => {
    const tasks = await readTasks();
    const task = tasks.find(item => item.id === id);
    if (!task) return false;
    if (task.reminderId) await Notifications.cancelScheduledNotificationAsync(task.reminderId).catch(() => undefined);
    await writeTasks(tasks.filter(item => item.id !== id));
    return true;
  });
}
