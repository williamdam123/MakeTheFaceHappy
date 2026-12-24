const STORAGE_KEY = "make-the-face-happy-saves-v1";
export const MAX_SAVE_SLOTS = 15;

export function readSaveSlots() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return Array(MAX_SAVE_SLOTS).fill(null);
    return Array.from({ length: MAX_SAVE_SLOTS }, (_, index) => {
      const entry = parsed[index];
      return entry && typeof entry === "object" ? entry : null;
    });
  } catch (error) {
    console.error("Could not read game save slots.", error);
    return Array(MAX_SAVE_SLOTS).fill(null);
  }
}

export function writeSaveSlot(slotIndex, gameState) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_SAVE_SLOTS) {
    throw new RangeError("Save slot must be between 1 and 15.");
  }
  const slots = readSaveSlots();
  slots[slotIndex] = { ...gameState, savedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
  return slots[slotIndex];
}

export function deleteSaveSlot(slotIndex) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_SAVE_SLOTS) {
    throw new RangeError("Save slot must be between 1 and 15.");
  }
  const slots = readSaveSlots();
  if (!slots[slotIndex]) return false;
  slots[slotIndex] = null;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
  return true;
}

export function getSaveSlot(slotIndex) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_SAVE_SLOTS) return null;
  return readSaveSlots()[slotIndex];
}
