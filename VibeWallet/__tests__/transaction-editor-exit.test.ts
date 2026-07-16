import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(join(__dirname, '..', 'app', 'transaction.tsx'), 'utf8');

describe('transaction editor category edit exit boundary', () => {
  it('dismisses editing on a deferred outside boundary, including blank space', () => {
    expect(source).not.toContain('onTouchStart={() => setEditingCategories(false)}');
    expect(source).toContain('onTouchEnd={() => setEditingCategories(false)}');
    expect(source).toContain('onFocus={() => setEditingCategories(false)}');
    expect(source).toContain('onPress={() => { setEditingCategories(false); setShowDatePicker');
  });

  it('keeps category interactions inside the boundary until their touch has ended', () => {
    expect(source).toContain('onTouchStart={(event) => event.stopPropagation()}');
    expect(source).toContain('onTouchEnd={(event) => event.stopPropagation()}');
  });

  it('exits edit mode before switching transaction type', () => {
    expect(source).toContain("onPress={() => { setEditingCategories(false); setType('expense'); }}");
    expect(source).toContain("onPress={() => { setEditingCategories(false); setType('income'); }}");
  });
});
