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

function isSindhuNote(value: unknown): value is SindhuNote {
  if (!value || typeof value !== "object") return false;
  const note = value as Record<string, unknown>;
  return (
    typeof note.id === "string" &&
    typeof note.title === "string" &&
    typeof note.content === "string" &&
    typeof note.createdAt === "number" &&
    Number.isFinite(note.createdAt) &&
    typeof note.updatedAt === "number" &&
    Number.isFinite(note.updatedAt)
  );
}

async function readAllNotes(): Promise<SindhuNote[]> {
  const path = getNotesFilePath();
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) return [];

  try {
    const raw = await FileSystem.readAsStringAsync(path);
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isSindhuNote)) {
      throw new Error("குறிப்புகள் கோப்பின் வடிவம் சரியாக இல்லை. தரவைப் பாதுகாக்க மாற்றங்களை நிறுத்தியுள்ளேன்.");
    }
    return parsed;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("குறிப்புகள் கோப்பு படிக்க முடியவில்லை. தரவை அழிக்காமல் பாதுகாப்பாக நிறுத்தியுள்ளேன்.");
    }
    throw error;
  }
}

async function writeAllNotes(notes: SindhuNote[]): Promise<void> {
  const path = getNotesFilePath();

  await FileSystem.writeAsStringAsync(
    path,
    JSON.stringify(notes, null, 2),
  );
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
