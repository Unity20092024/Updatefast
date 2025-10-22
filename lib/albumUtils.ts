/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

export interface AlbumEntry {
  id: string;
  sourceImage?: string; // The original image data URL - now optional
  generatedImage: string; // The generated image data URL
  prompt: string;
  decade: string;
  createdAt: string;
}

const ALBUM_STORAGE_KEY = 'photo-album-entries';
const MAX_ALBUM_ENTRIES = 50; // Cap the album size to prevent storage issues

/**
 * Loads all album entries from localStorage.
 * @returns An array of album entries.
 */
export function loadAlbumEntries(): AlbumEntry[] {
  try {
    const storedEntries = localStorage.getItem(ALBUM_STORAGE_KEY);
    return storedEntries ? JSON.parse(storedEntries) : [];
  } catch (error) {
    console.error("Failed to load album entries from localStorage:", error);
    return [];
  }
}

/**
 * Saves an array of album entries to localStorage, automatically pruning old entries.
 * @param entries The array of entries to save.
 */
export function saveAlbumEntries(entries: AlbumEntry[]): void {
  try {
    // Prune the array to only keep the most recent entries
    const entriesToSave = entries.slice(0, MAX_ALBUM_ENTRIES);
    localStorage.setItem(ALBUM_STORAGE_KEY, JSON.stringify(entriesToSave));
  } catch (error) {
    console.error("Failed to save album entries to localStorage:", error);
    // If we failed, it might be because we're still over quota.
    // Try clearing it and saving a smaller chunk.
    if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22)) {
      try {
        console.warn("Quota exceeded, attempting to save a smaller, pruned list of entries.");
        const prunedEntries = entries.slice(0, 20); // Save a much smaller number as a fallback
        localStorage.setItem(ALBUM_STORAGE_KEY, JSON.stringify(prunedEntries));
      } catch (e) {
        console.error("Fallback save failed after quota error:", e);
      }
    }
  }
}

/**
 * Adds a new entry to the album.
 * @param newEntry The new album entry to add.
 */
export function addAlbumEntry(newEntry: AlbumEntry): void {
  const entries = loadAlbumEntries();
  // Add to the beginning of the array
  const updatedEntries = [newEntry, ...entries];
  saveAlbumEntries(updatedEntries);
}