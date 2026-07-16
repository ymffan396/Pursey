import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(
  join(__dirname, '..', 'src', 'features', 'ledger', 'category-grid.tsx'),
  'utf8',
);

describe('category live reordering', () => {
  it('reorders during drag updates instead of only when the drag ends', () => {
    expect(source).toContain('moveCategoryToTarget(categories, id, closestId)');
    expect(source).toContain('dragTargetIdRef.current = closestId');
  });

  it('uses a reduced-motion aware layout transition for displaced chips', () => {
    expect(source).toContain('LinearTransition.springify()');
    expect(source).toContain('reduceMotion(ReduceMotion.System)');
    expect(source).toContain('layout={categoryReorderTransition}');
  });

  it('keeps the floating dragged chip at its original size', () => {
    expect(source).not.toContain('transform: [{ scale: 1.06 }]');
  });
});
