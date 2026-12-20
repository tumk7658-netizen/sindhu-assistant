import * as FileSystem from "expo-file-system/legacy";

export type SindhuNote = {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
};

// Android-private JSON storage with pre-write backups, Tamil-aware retrieval, and validated recovery.
const MAX_NOTE_TEXT_LENGTH = 20_000;
let storageQueue: Promise<void> = Promise.resolve();

function withStorageLock<T>(operation: () => Promise<T>): Promise<T> {
  const result = storageQueue.then(operation, operation);
  storageQueue = result.then(() => undefined, () => undefined);
  return result;
}

function getNotesFilePath(): string {
  const directory = FileSystem.documentDirectory;
  if (!directory) throw new Error("சாதனத்தின் உள்ளூர் சேமிப்பிடம் கிடைக்கவில்லை.");
  return `${directory}sindhu-notes.json`;
}

function isSindhuNote(value: unknown): value is SindhuNote {
  if (!value || typeof value !== "object") return false;
  const note = value as Record<string, unknown>;
  return typeof note.id === "string" && note.id.trim().length > 0 &&
    typeof note.title === "string" && note.title.trim().length > 0 &&
    typeof note.content === "string" &&
    note.title.length <= MAX_NOTE_TEXT_LENGTH &&
    note.content.length <= MAX_NOTE_TEXT_LENGTH &&
    typeof note.createdAt === "number" && Number.isFinite(note.createdAt) &&
    typeof note.updatedAt === "number" && Number.isFinite(note.updatedAt) &&
    note.createdAt > 0 && note.updatedAt >= note.createdAt;
}

async function preserveUnreadableFile(path: string): Promise<string | null> {
  const backupPath = `${path}.corrupt-${Date.now()}.bak`;
  try {
    await FileSystem.copyAsync({ from: path, to: backupPath });
    return backupPath;
  } catch {
    return null;
  }
}

function parseNotes(raw: string): SindhuNote[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isSindhuNote)) {
    throw new Error("குறிப்புகள் JSON வடிவம் தவறாக உள்ளது.");
  }
  const ids = new Set<string>();
  for (const note of parsed) {
    if (ids.has(note.id)) throw new Error("JSON-ல் ஒரே ID பலமுறை உள்ளது.");
    ids.add(note.id);
  }
  return parsed;
}

async function findValidBackup(path: string): Promise<string | null> {
  const directory = FileSystem.documentDirectory;
  if (!directory) return null;
  const names = await FileSystem.readDirectoryAsync(directory).catch(() => []);
  const candidates = names
    .filter((name) => name.startsWith("sindhu-notes.json.backup-") && name.endsWith(".bak"))
    .sort()
    .reverse();
  for (const name of candidates) {
    const candidate = `${directory}${name}`;
    try {
      parseNotes(await FileSystem.readAsStringAsync(candidate));
      return candidate;
    } catch {
      // Ignore invalid backup and continue to the next older backup.
    }
  }
  return null;
}

async function restoreLatestBackup(path: string, preserveCurrent = true): Promise<boolean> {
  const backup = await findValidBackup(path);
  if (!backup) return false;
  const current = await FileSystem.getInfoAsync(path);
  if (current.exists) {
    if (preserveCurrent) {
      const preserved = await preserveUnreadableFile(path);
      if (!preserved) return false;
    }
    await FileSystem.deleteAsync(path);
  }
  await FileSystem.copyAsync({ from: backup, to: path });
  return true;
}

async function readAllNotes(): Promise<SindhuNote[]> {
  const path = getNotesFilePath();
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) {
    if (await restoreLatestBackup(path)) {
      return parseNotes(await FileSystem.readAsStringAsync(path));
    }
    return [];
  }

  let raw: string;
  try {
    raw = await FileSystem.readAsStringAsync(path);
  } catch {
    throw new Error("குறிப்புகள் கோப்பைப் படிக்க முடியவில்லை. அசல் கோப்பை மாற்றாமல் பாதுகாத்துள்ளேன்.");
  }

  try {
    return parseNotes(raw);
  } catch (error) {
    const backup = await preserveUnreadableFile(path);
    const restored = await restoreLatestBackup(path, false);
    if (restored) {
      return parseNotes(await FileSystem.readAsStringAsync(path));
    }
    throw new Error(
      backup
        ? `JSON கோப்பு பழுதடைந்துள்ளது. அசல் கோப்பையும் பாதுகாப்பு நகலையும் வைத்துள்ளேன்: ${backup}`
        : error instanceof Error ? error.message : "JSON கோப்பு பழுதடைந்துள்ளது. அசல் கோப்பை மாற்றவில்லை.",
    );
  }
}

async function writeAllNotes(notes: SindhuNote[]): Promise<void> {
  const path = getNotesFilePath();
  const tempPath = `${path}.tmp`;
  const currentInfo = await FileSystem.getInfoAsync(path);

  await FileSystem.writeAsStringAsync(tempPath, JSON.stringify(notes, null, 2));
  const verification = JSON.parse(await FileSystem.readAsStringAsync(tempPath)) as unknown;
  if (!Array.isArray(verification) || !verification.every(isSindhuNote)) {
    await FileSystem.deleteAsync(tempPath, { idempotent: true });
    throw new Error("புதிய JSON சரிபார்ப்பில் தோல்வி. பழைய நினைவுகள் மாற்றப்படவில்லை.");
  }

  let backupPath: string | null = null;
  if (currentInfo.exists) {
    backupPath = `${path}.backup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.bak`;
    await FileSystem.copyAsync({ from: path, to: backupPath });
  }

  try {
    if (currentInfo.exists) await FileSystem.deleteAsync(path);
    await FileSystem.moveAsync({ from: tempPath, to: path });
  } catch (error) {
    await FileSystem.deleteAsync(tempPath, { idempotent: true }).catch(() => undefined);
    const targetInfo = await FileSystem.getInfoAsync(path);
    if (!targetInfo.exists && backupPath) {
      await FileSystem.copyAsync({ from: backupPath, to: path }).catch(() => undefined);
    }
    throw error;
  }
}

export async function listSindhuNotes(): Promise<SindhuNote[]> {
  return withStorageLock(async () => (await readAllNotes()).sort((a, b) => b.updatedAt - a.updatedAt));
}

export async function retrieveSindhuNotes(query: string, limit = 5): Promise<SindhuNote[]> {
  const terms = query.normalize("NFKC").toLocaleLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((term) => term.length > 1);
  if (!terms.length) return [];
  return withStorageLock(async () => {
    const notes = await readAllNotes();
    return notes.map((note) => {
      const title = note.title.normalize("NFKC").toLocaleLowerCase();
      const body = note.content.normalize("NFKC").toLocaleLowerCase();
      const score = terms.reduce((total, term) =>
        total + (title.includes(term) ? 4 : 0) + (body.includes(term) ? 1 : 0), 0);
      return { note, score };
    }).filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || b.note.updatedAt - a.note.updatedAt)
      .slice(0, Math.max(1, Math.min(limit, 10)))
      .map((item) => item.note);
  });
}

export async function createSindhuNote(title: string, content: string): Promise<SindhuNote> {
  const cleanTitle = title.trim();
  const cleanContent = content.trim();
  if (!cleanTitle || !cleanContent) throw new Error("குறிப்பின் தலைப்பையும் உள்ளடக்கத்தையும் வழங்கவும்.");
  if (cleanTitle.length > MAX_NOTE_TEXT_LENGTH || cleanContent.length > MAX_NOTE_TEXT_LENGTH) {
    throw new Error("குறிப்பின் அளவு அனுமதிக்கப்பட்ட வரம்பை மீறுகிறது.");
  }
  return withStorageLock(async () => {
    const notes = await readAllNotes();
    const now = Date.now();
    const note: SindhuNote = {
      id: `note-${now}-${Math.random().toString(36).slice(2, 8)}`,
      title: cleanTitle,
      content: cleanContent,
      createdAt: now,
      updatedAt: now,
    };
    await writeAllNotes([...notes, note]);
    return note;
  });
}

export async function updateSindhuNote(
  id: string,
  content: string,
  title?: string,
): Promise<SindhuNote> {
  const cleanContent = content.trim();
  const cleanTitle = title?.trim();
  if (!cleanContent) throw new Error("புதிய குறிப்பு உள்ளடக்கத்தை வழங்கவும்.");
  if (cleanContent.length > MAX_NOTE_TEXT_LENGTH || (cleanTitle !== undefined && (!cleanTitle || cleanTitle.length > MAX_NOTE_TEXT_LENGTH))) {
    throw new Error("புதிய தலைப்பு அல்லது உள்ளடக்கத்தின் அளவு தவறாக உள்ளது.");
  }
  return withStorageLock(async () => {
    const notes = await readAllNotes();
    const index = notes.findIndex((note) => note.id === id);
    if (index < 0) throw new Error("இந்தக் குறிப்பு கிடைக்கவில்லை.");
    const updated: SindhuNote = {
      ...notes[index],
      ...(cleanTitle !== undefined ? { title: cleanTitle } : {}),
      content: cleanContent,
      updatedAt: Math.max(Date.now(), notes[index].updatedAt + 1),
    };
    const next = [...notes];
    next[index] = updated;
    await writeAllNotes(next);
    return updated;
  });
}

export async function deleteSindhuNote(id: string): Promise<boolean> {
  return withStorageLock(async () => {
    const notes = await readAllNotes();
    const filtered = notes.filter((note) => note.id !== id);
    if (filtered.length === notes.length) return false;
    await writeAllNotes(filtered);
    return true;
  });
}


export type SindhuMemoryBackup = { uri: string; name: string; modifiedAt: number; size: number };

export async function listSindhuMemoryBackups(): Promise<SindhuMemoryBackup[]> {
  const directory = FileSystem.documentDirectory;
  if (!directory) throw new Error("சாதனத்தின் உள்ளூர் சேமிப்பிடம் கிடைக்கவில்லை.");
  const names = await FileSystem.readDirectoryAsync(directory);
  const backups = await Promise.all(names
    .filter((name) => name.startsWith("sindhu-notes.json.backup-") && name.endsWith(".bak"))
    .map(async (name) => {
      const uri = `${directory}${name}`;
      const info = await FileSystem.getInfoAsync(uri);
      return {
        uri,
        name,
        modifiedAt: info.exists ? info.modificationTime ?? 0 : 0,
        size: info.exists ? info.size ?? 0 : 0,
      };
    }));
  return backups.sort((a, b) => b.modifiedAt - a.modifiedAt);
}

export async function restoreSindhuMemoryBackup(uri: string): Promise<number> {
  return withStorageLock(async () => {
    const notes = parseNotes(await FileSystem.readAsStringAsync(uri));
    await writeAllNotes(notes);
    return notes.length;
  });
}

export async function exportSindhuMemoryToAndroidFolder(): Promise<string | null> {
  return withStorageLock(async () => {
    const notes = await readAllNotes();
    const saf = FileSystem.StorageAccessFramework;
    const permission = await saf.requestDirectoryPermissionsAsync();
    if (!permission.granted) return null;
    const fileName = `sindhu-memory-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    const uri = await saf.createFileAsync(permission.directoryUri, fileName, "application/json");
    await FileSystem.writeAsStringAsync(uri, JSON.stringify({
      format: "sindhu-memory-export-v1",
      exportedAt: new Date().toISOString(),
      notes,
    }, null, 2));
    return uri;
  });
}


export async function getSindhuMemoryFileStatus(): Promise<{
  exists: boolean;
  size: number;
  backupCount: number;
}> {
  return withStorageLock(async () => {
    await readAllNotes();
    const path = getNotesFilePath();
    const info = await FileSystem.getInfoAsync(path);
    const backups = await listSindhuMemoryBackups();
    return {
      exists: info.exists,
      size: info.exists ? info.size ?? 0 : 0,
      backupCount: backups.length,
    };
  });
}
