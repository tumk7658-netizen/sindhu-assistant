import * as FileSystem from "expo-file-system/legacy";

export type SindhuNote = {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
};

function getNotesFilePath(): string {
  const directory = FileSystem.documentDirectory;

  if (!directory) {
    throw new Error("சாதனத்தின் உள்ளூர் சேமிப்பிடம் கிடைக்கவில்லை.");
  }

  return `${directory}sindhu-notes.json`;
}

// Never interpret a failed read as an empty store.
function parseNotes(raw: string): SindhuNote[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(n =>
    n && typeof n.id === "string" && typeof n.title === "string" &&
    typeof n.content === "string" && Number.isFinite(n.createdAt) && Number.isFinite(n.updatedAt)
  )) throw new Error("குறிப்புகளின் தரவு சரியாக இல்லை.");
  return parsed as SindhuNote[];
}

async function readAllNotes(): Promise<SindhuNote[]> {
  const path = getNotesFilePath();
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) return [];
  return parseNotes(await FileSystem.readAsStringAsync(path));
}

async function writeAllNotes(notes: SindhuNote[]): Promise<void> {
  const path = getNotesFilePath();
  const temp = path + ".tmp";
  const raw = JSON.stringify(notes, null, 2);
  await FileSystem.writeAsStringAsync(temp, raw);
  parseNotes(await FileSystem.readAsStringAsync(temp));
  if ((await FileSystem.getInfoAsync(path)).exists) {
    const previous = await FileSystem.readAsStringAsync(path);
    parseNotes(previous);
    await FileSystem.writeAsStringAsync(path + ".bak", previous);
  }
  await FileSystem.writeAsStringAsync(path, raw);
  await FileSystem.deleteAsync(temp, { idempotent: true }).catch(() => {});
}

export async function listSindhuNotes(): Promise<SindhuNote[]> {
  const notes = await readAllNotes();
  return notes.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function createSindhuNote(
  title: string,
  content: string,
): Promise<SindhuNote> {
  const cleanTitle = title.trim();
  const cleanContent = content.trim();

  if (!cleanTitle) {
    throw new Error("குறிப்பின் தலைப்பை வழங்கவும்.");
  }

  if (!cleanContent) {
    throw new Error("குறிப்பின் உள்ளடக்கத்தை வழங்கவும்.");
  }

  const notes = await readAllNotes();
  const now = Date.now();

  const note: SindhuNote = {
    id: `note-${now}-${Math.random().toString(36).slice(2, 8)}`,
    title: cleanTitle,
    content: cleanContent,
    createdAt: now,
    updatedAt: now,
  };

  notes.push(note);
  await writeAllNotes(notes);

  return note;
}

export async function updateSindhuNote(
  id: string,
  content: string,
): Promise<SindhuNote> {
  const notes = await readAllNotes();
  const index = notes.findIndex((note) => note.id === id);

  if (index < 0) {
    throw new Error("இந்தக் குறிப்பு கிடைக்கவில்லை.");
  }

  const cleanContent = content.trim();
  if (!cleanContent) {
    throw new Error("புதிய குறிப்பு உள்ளடக்கத்தை வழங்கவும்.");
  }

  const updated: SindhuNote = {
    ...notes[index],
    content: cleanContent,
    updatedAt: Date.now(),
  };

  notes[index] = updated;
  await writeAllNotes(notes);

  return updated;
}

export async function deleteSindhuNote(id: string): Promise<boolean> {
  const notes = await readAllNotes();
  const filtered = notes.filter((note) => note.id !== id);

  if (filtered.length === notes.length) {
    return false;
  }

  await writeAllNotes(filtered);
  return true;
}
