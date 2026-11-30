/**
 * "1 piece" / "2 pieces" in both languages, using the same plural-rules
 * polyfill as the app (src/i18n/intlPolyfills.ts replaces Intl.PluralRules
 * here too, so this really tests what runs on the iPhone).
 */
import i18n from '@/i18n';
import { formatQuantity, unitLabel } from '@/i18n/format';

const t = i18n.t.bind(i18n);

describe('singular and plural units', () => {
  afterAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('English: 1 is singular, 0 and 2 are plural', async () => {
    await i18n.changeLanguage('en');
    expect(formatQuantity(t, 1, 'pieces')).toBe('1 piece');
    expect(formatQuantity(t, 2, 'pieces')).toBe('2 pieces');
    expect(formatQuantity(t, 0, 'pieces')).toBe('0 pieces');
    expect(formatQuantity(t, 1, 'boxes')).toBe('1 box');
    expect(unitLabel(t, 'jars', 1)).toBe('jar');
  });

  it('Dutch: 1 is singular, 0 and 2 are plural', async () => {
    await i18n.changeLanguage('nl');
    expect(formatQuantity(t, 1, 'packs')).toBe('1 pak');
    expect(formatQuantity(t, 3, 'packs')).toBe('3 pakken');
    expect(formatQuantity(t, 0, 'cans')).toBe('0 blikken');
    expect(formatQuantity(t, 1, 'boxes')).toBe('1 doos');
  });

  it('her own units are shown as she typed them', async () => {
    await i18n.changeLanguage('en');
    expect(formatQuantity(t, 1, 'trays')).toBe('1 trays');
  });

  it('uses the polyfill, not the built-in version', () => {
    // formatjs marks its implementation; this proves the force-polyfill is active.
    expect(String(Intl.PluralRules)).not.toContain('[native code]');
  });
});
