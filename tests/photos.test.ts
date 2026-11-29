import { findUnusedPhotos, photoPathFor, photosToDeleteAfterEdit } from '@/logic/photos';

describe('photo paths', () => {
  it('stores a relative path, never the full path', () => {
    expect(photoPathFor('abc.jpg')).toBe('photos/abc.jpg');
  });
});

describe('findUnusedPhotos', () => {
  it('finds files that no item uses', () => {
    expect(findUnusedPhotos(['a.jpg', 'b.jpg', 'c.jpg'], ['photos/a.jpg', null, 'photos/c.jpg'])).toEqual([
      'photos/b.jpg',
    ]);
  });

  it('finds nothing when every file is used', () => {
    expect(findUnusedPhotos(['a.jpg'], ['photos/a.jpg'])).toEqual([]);
  });
});

describe('photosToDeleteAfterEdit', () => {
  it('after saving a new photo: deletes the old one', () => {
    expect(photosToDeleteAfterEdit('photos/old.jpg', ['photos/new.jpg'], 'photos/new.jpg')).toEqual(['photos/old.jpg']);
  });

  it('after taking two photos and keeping the second: deletes the first and the old one', () => {
    expect(
      photosToDeleteAfterEdit('photos/old.jpg', ['photos/try1.jpg', 'photos/try2.jpg'], 'photos/try2.jpg'),
    ).toEqual(['photos/old.jpg', 'photos/try1.jpg']);
  });

  it('after removing the photo and saving: deletes the old one', () => {
    expect(photosToDeleteAfterEdit('photos/old.jpg', [], null)).toEqual(['photos/old.jpg']);
  });

  it('after cancelling: keeps the old one and deletes the new ones', () => {
    expect(photosToDeleteAfterEdit('photos/old.jpg', ['photos/new.jpg'], 'photos/old.jpg')).toEqual([
      'photos/new.jpg',
    ]);
  });

  it('after saving without photo changes: deletes nothing', () => {
    expect(photosToDeleteAfterEdit('photos/old.jpg', [], 'photos/old.jpg')).toEqual([]);
    expect(photosToDeleteAfterEdit(null, [], null)).toEqual([]);
  });
});
