import { checkBarcodeAvailable, normalizeBarcode } from '@/logic/barcode';

describe('normalizeBarcode', () => {
  it('treats empty input as "no barcode"', () => {
    expect(normalizeBarcode(null)).toBeNull();
    expect(normalizeBarcode(undefined)).toBeNull();
    expect(normalizeBarcode('')).toBeNull();
    expect(normalizeBarcode('   ')).toBeNull();
  });

  it('removes whitespace', () => {
    expect(normalizeBarcode(' 8 711200 123456 ')).toBe('8711200123456');
  });

  it('turns a 12-digit UPC-A into the EAN-13 form iOS reports', () => {
    expect(normalizeBarcode('012345678905')).toBe('0012345678905');
    expect(normalizeBarcode('0012345678905')).toBe('0012345678905');
  });

  it('leaves EAN-13, EAN-8 and text codes alone', () => {
    expect(normalizeBarcode('8711200123456')).toBe('8711200123456');
    expect(normalizeBarcode('96385074')).toBe('96385074');
    expect(normalizeBarcode('ABC-123')).toBe('ABC-123');
  });
});

describe('checkBarcodeAvailable', () => {
  it('is fine when nobody has the barcode', () => {
    expect(checkBarcodeAvailable(null, null)).toEqual({ ok: true });
  });

  it('is fine when the item being edited already has it', () => {
    expect(checkBarcodeAvailable({ id: 7, name: 'Milk' }, 7)).toEqual({ ok: true });
  });

  it('names the other item that already has it', () => {
    expect(checkBarcodeAvailable({ id: 7, name: 'Milk' }, null)).toEqual({ ok: false, conflictItemName: 'Milk' });
    expect(checkBarcodeAvailable({ id: 7, name: 'Milk' }, 8)).toEqual({ ok: false, conflictItemName: 'Milk' });
  });
});
