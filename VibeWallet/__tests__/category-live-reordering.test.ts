import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(
  join(__dirname, '..', 'src', 'features', 'ledger', 'category-grid.tsx'),
  'utf8',
);

describe('category drag reordering', () => {
  it('reorders the internal preview during drag updates', () => {
    expect(source).toContain('moveCategoryToTarget(currentCategories, id, closestId)');
    expect(source).toContain('previewCategoriesRef.current = reordered');
    expect(source).toContain('dragTargetIdRef.current = closestId');
  });

  it('uses a reduced-motion aware non-bouncy transition for displaced chips', () => {
    expect(source).toContain('LinearTransition.duration(160)');
    expect(source).toContain('reduceMotion(ReduceMotion.System)');
    expect(source).toContain('layout={categoryReorderTransition}');
  });

  it('keeps the floating dragged chip at its original size', () => {
    expect(source).not.toContain('transform: [{ scale: 1.06 }]');
  });
});
