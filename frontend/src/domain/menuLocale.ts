import { MENU_SNAPSHOT, type MenuRow } from './menuCatalog';

/** Menu-only adapter. Pass the currently selected language from the existing app.
 * Do not create independent state or use a second localStorage key.
 */
const textKey = (value: string) => value.normalize('NFC').trim().replace(/\s+/gu, ' ');

const translations = new Map<string, string>();
for (const section of MENU_SNAPSHOT) {
  for (const [, es, en] of section) {
    translations.set(textKey(es), en);
  }
}

export function isEnglishMenu(language: string | null | undefined): boolean {
  return language?.trim().toLowerCase().split(/[-_]/u)[0] === 'en';
}

/**
 * Localizes a text value from the actual live catalogue.
 * Unknown/new products retain their original text. Never changes IDs or prices.
 * This is a pure function: React should call it on each render using the global
 * language value (for the category options, headings, product names and notes).
 */
export function translateMenuText(
  value: string,
  language: string | null | undefined,
): string {
  if (!isEnglishMenu(language)) return value;
  return translations.get(textKey(value)) ?? value;
}

/** Search names/notes in both the source language and displayed translation. */
const searchKey = (value: string) => textKey(value)
  .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function matchesMenuSearch(
  sourceText: string,
  query: string,
  language: string | null | undefined,
): boolean {
  const term = searchKey(query);
  return searchKey(sourceText).includes(term) ||
    searchKey(translateMenuText(sourceText, language)).includes(term);
}

/** Convenience for preview/review of the captured snapshot only. */
export function localizeSnapshotRow(row: MenuRow, language: string | null | undefined) {
  const [kind, es] = row;
  const text = translateMenuText(es, language);
  return kind === 'item' ? { kind, text, price: row[3] } : { kind, text };
}
