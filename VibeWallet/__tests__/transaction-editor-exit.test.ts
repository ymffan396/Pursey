import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(join(__dirname, '..', 'app', 'transaction.tsx'), 'utf8');

describe('transaction editor category edit exit boundary', () => {
  it('uses explicit outside interactions instead of dismissing on every page touch', () => {
    expect(source).not.toContain('onTouchStart={() => setEditingCategories(false)}');
    expect(source).toContain('onFocus={() => setEditingCategories(false)}');
    expect(source).toContain('onPress={() => { setEditingCategories(false); setShowDatePicker');
  });

  it('keeps category interactions inside the edit boundary', () => {
    expect(source).toContain('onTouchStart={(event) => event.stopPropagation()}');
  });

  it('exits edit mode before switching transaction type', () => {
    expect(source).toContain("onPress={() => { setEditingCategories(false); setType('expense'); }}");
    expect(source).toContain("onPress={() => { setEditingCategories(false); setType('income'); }}");
  });
});
