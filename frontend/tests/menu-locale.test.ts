import { describe, expect, it } from 'vitest';
import { MENU_SNAPSHOT } from '../src/domain/menuCatalog';
import { isEnglishMenu, localizeSnapshotRow, matchesMenuSearch, translateMenuText } from '../src/domain/menuLocale';

describe('menu bilingual catalogue', () => {
  const rows = MENU_SNAPSHOT.flat();

  it('preserves all categories, subheadings, priced rows and notes captured from production', () => {
    expect(MENU_SNAPSHOT).toHaveLength(10);
    expect(rows.filter(row => row[0] === 'h3')).toHaveLength(14);
    expect(rows.filter(row => row[0] === 'item')).toHaveLength(112);
    expect(rows.filter(row => row[0] === 'p')).toHaveLength(54);
    expect(MENU_SNAPSHOT.every(section => section[0]?.[0] === 'h2')).toBe(true);
  });

  it('has an English translation for every captured text and no conflicting text keys', () => {
    const seen = new Map<string, string>();
    for (const [, es, en] of rows) {
      expect(es.trim()).not.toBe('');
      expect(en.trim()).not.toBe('');
      const key = es.normalize('NFC').trim().replace(/\s+/gu, ' ');
      if (seen.has(key)) expect(seen.get(key)).toBe(en);
      seen.set(key, en);
      expect(translateMenuText(es, 'en')).toBe(en);
    }
  });

  it('changes all text types and can switch back to the original Spanish', () => {
    expect(translateMenuText('Inicia tu día', 'en')).toBe('Start your day');
    expect(translateMenuText('Hasta las 12:00 del mediodía', 'en-US')).toBe('Until 12 noon');
    expect(translateMenuText('Tostada de aguacate', 'en')).toBe('Avocado toast');
    expect(translateMenuText('*No disponible a domicilio*', 'en')).toBe('*Not available for delivery*');
    for (const [, es] of rows) expect(translateMenuText(es, 'es-MX')).toBe(es);
  });

  it('never changes live price strings, including duplicate names at different prices', () => {
    const priced = rows.filter(row => row[0] === 'item');
    for (const row of priced) {
      expect(row[3]).toMatch(/^\+?\$\d+$/);
      expect(localizeSnapshotRow(row, 'en')).toEqual({ kind: 'item', text: row[2], price: row[3] });
      expect(localizeSnapshotRow(row, 'es')).toEqual({ kind: 'item', text: row[1], price: row[3] });
    }
    expect(priced.filter(row => row[1] === 'Bola de helado').map(row => row[3])).toEqual(['$35', '$25']);
  });

  it('falls back to the exact original for new text and unknown locales', () => {
    expect(translateMenuText('Nuevo producto', 'en')).toBe('Nuevo producto');
    expect(translateMenuText('  Tostada de aguacate  ', undefined)).toBe('  Tostada de aguacate  ');
    expect(translateMenuText('Tostada de aguacate', 'fr')).toBe('Tostada de aguacate');
    expect(translateMenuText('  Tostada   de aguacate  ', 'EN_US')).toBe('Avocado toast');
    expect(isEnglishMenu('es')).toBe(false);
  });

  it('finds products by displayed and original text without requiring accents', () => {
    expect(matchesMenuSearch('Tostada de aguacate', 'avocado', 'en')).toBe(true);
    expect(matchesMenuSearch('Tostada de aguacate', 'aguacate', 'en')).toBe(true);
    expect(matchesMenuSearch('Limonada de fresa', 'lemonade', 'es')).toBe(false);
    expect(matchesMenuSearch('Bebidas Clásicas', 'clasicas', 'es')).toBe(true);
    expect(matchesMenuSearch('Bebidas Clásicas', '', 'en')).toBe(true);
  });
});
