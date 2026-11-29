/**
 * Photo bookkeeping rules (pure functions; the file work is in
 * src/services/photos.ts).
 *
 * Photos live in the app's document folder as photos/<random name>.jpg.
 * The database stores only that relative path, never the full path: iOS
 * changes the full path of the app's folder after reinstalls and updates.
 */
export const PHOTOS_FOLDER = 'photos';

/** 'photos/abc.jpg' for a file name 'abc.jpg'. */
export function photoPathFor(fileName: string): string {
  return `${PHOTOS_FOLDER}/${fileName}`;
}

/**
 * Which photo files nobody uses any more (e.g. left behind when the app was
 * closed in the middle of editing). Returns their relative paths.
 */
export function findUnusedPhotos(fileNames: string[], usedPaths: (string | null)[]): string[] {
  const used = new Set(usedPaths.filter((path): path is string => path !== null));
  return fileNames.map(photoPathFor).filter((path) => !used.has(path));
}

/**
 * After the item form is saved or cancelled: which photo files to delete.
 *
 * @param originalPath the photo the item had before editing
 * @param newPaths photos taken/picked while the form was open
 * @param finalPath the photo the item has now (after save), or the original
 *   (after cancel)
 */
export function photosToDeleteAfterEdit(
  originalPath: string | null,
  newPaths: string[],
  finalPath: string | null,
): string[] {
  const candidates = originalPath === null ? newPaths : [originalPath, ...newPaths];
  return candidates.filter((path) => path !== finalPath);
}
