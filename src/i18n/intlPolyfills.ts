/**
 * Plural rules ("1 piece" vs "2 pieces", "1 pak" vs "2 pakken").
 *
 * i18next picks the singular or plural text with the standard
 * `Intl.PluralRules` feature. The JavaScript engine on the iPhone (Hermes)
 * didn't get this right, so the app always showed the plural form. These
 * well-known polyfills (from formatjs) supply a correct, pure-JavaScript
 * version with the official language data for English and Dutch.
 *
 * The order matters: the first two only fill in what's missing; the last
 * one always replaces PluralRules ("force"), so every phone behaves the same.
 * This file must be imported before i18next is set up.
 */
import '@formatjs/intl-getcanonicallocales/polyfill.js';
import '@formatjs/intl-locale/polyfill.js';
import '@formatjs/intl-pluralrules/polyfill-force.js';
import '@formatjs/intl-pluralrules/locale-data/en.js';
import '@formatjs/intl-pluralrules/locale-data/nl.js';
