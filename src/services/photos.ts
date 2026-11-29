/**
 * Saving, showing and deleting item photos on the phone.
 *
 * Each photo is shrunk to at most 1024 px and saved as a JPEG (about
 * 100–200 KB), so photos stay small and backups don't get huge.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { findUnusedPhotos, PHOTOS_FOLDER, photoPathFor } from '@/logic/photos';

const MAX_SIZE = 1024;
const JPEG_QUALITY = 0.7;

function photosDirectory(): Directory {
  const directory = new Directory(Paths.document, PHOTOS_FOLDER);
  if (!directory.exists) {
    directory.create({ intermediates: true });
  }
  return directory;
}

/** A random file name like 'm3k9x2-4f8a1c.jpg'. */
function randomFileName(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.jpg`;
}

/** The full address of a stored photo, for showing it in an <Image>. */
export function photoUri(relativePath: string): string {
  return new File(Paths.document, relativePath).uri;
}

/**
 * Shrinks the photo at `sourceUri` (from the camera or photo library),
 * stores it in the photos folder and returns its relative path.
 */
export async function savePhoto(sourceUri: string): Promise<string> {
  const original = await ImageManipulator.manipulate(sourceUri).renderAsync();
  const tooBig = Math.max(original.width, original.height) > MAX_SIZE;
  const image = tooBig
    ? await ImageManipulator.manipulate(sourceUri)
        .resize(original.width >= original.height ? { width: MAX_SIZE } : { height: MAX_SIZE })
        .renderAsync()
    : original;
  const result = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });

  const fileName = randomFileName();
  new File(result.uri).moveSync(new File(photosDirectory(), fileName));
  return photoPathFor(fileName);
}

/** Deletes a stored photo. Never throws: a leftover file is harmless. */
export function deletePhoto(relativePath: string | null): void {
  if (!relativePath) return;
  try {
    const file = new File(Paths.document, relativePath);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('Could not delete photo', relativePath, error);
  }
}

export function deletePhotos(relativePaths: string[]): void {
  relativePaths.forEach(deletePhoto);
}

/** Deletes photo files that no item uses (see findUnusedPhotos). */
export function deleteUnusedPhotos(usedPaths: (string | null)[]): void {
  const directory = new Directory(Paths.document, PHOTOS_FOLDER);
  if (!directory.exists) return;
  const fileNames = directory
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .map((file) => file.name);
  deletePhotos(findUnusedPhotos(fileNames, usedPaths));
}
