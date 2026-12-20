import * as FileSystem from "expo-file-system/legacy";

export type SindhuNote = {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
};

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

async function readAllNotes(): Promise<SindhuNote[]> {
  const path = getNotesFilePath();
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) return [];

  let raw: string;
  try {
    raw = await FileSystem.readAsStringAsync(path);
  } catch {
    throw new Error("குறிப்புகள் கோப்பைப் படிக்க முடியவில்லை. அசல் கோப்பை மாற்றாமல் பாதுகாத்துள்ளேன்.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const backup = await preserveUnreadableFile(path);
    throw new Error(
      backup
        ? `JSON கோப்பு பழுதடைந்துள்ளது. அசல் கோப்பையும் பாதுகாப்பு நகலையும் வைத்துள்ளேன்: ${backup}`
        : "JSON கோப்பு பழுதடைந்துள்ளது. பாதுகாப்பு நகல் உருவாக்க முடியவில்லை; அசல் கோப்பை மாற்றாமல் நிறுத்தியுள்ளேன்.",
    );
  }

  if (!Array.isArray(parsed) || !parsed.every(isSindhuNote)) {
    const backup = await preserveUnreadableFile(path);
    throw new Error(
      backup
        ? `குறிப்புகள் JSON வடிவம் தவறாக உள்ளது. தரவை மாற்றாமல் பாதுகாப்பு நகல் வைத்துள்ளேன்: ${backup}`
        : "குறிப்புகள் JSON வடிவம் தவறாக உள்ளது. அசல் கோப்பை மாற்றாமல் நிறுத்தியுள்ளேன்.",
    );
  }

  const ids = new Set<string>();
  for (const note of parsed) {
    if (ids.has(note.id)) {
      const backup = await preserveUnreadableFile(path);
      throw new Error(
        backup
          ? `JSON-ல் ஒரே ID பலமுறை உள்ளது. தரவை மாற்றாமல் பாதுகாப்பு நகல் வைத்துள்ளேன்: ${backup}`
          : "JSON-ல் ஒரே ID பலமுறை உள்ளது. அசல் கோப்பை மாற்றாமல் நிறுத்தியுள்ளேன்.",
      );
    }
    ids.add(note.id);
  }
  return parsed;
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
  const terms = query.toLocaleLowerCase().split(/[^\\p{L}\\p{N}]+/u).filter((term) => term.length > 1);
  if (!terms.length) return [];
  return withStorageLock(async () => {
    const notes = await readAllNotes();
    return notes.map((note) => {
      const title = note.title.toLocaleLowerCase();
      const body = note.content.toLocaleLowerCase();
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
