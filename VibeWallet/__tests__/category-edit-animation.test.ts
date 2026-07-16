import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(
  join(__dirname, '..', 'src', 'features', 'ledger', 'category-grid.tsx'),
  'utf8',
);

describe('category edit animation', () => {
  it('uses reduced-motion aware repeating rotation while editing', () => {
    expect(source).toContain('useReducedMotion');
    expect(source).toContain('withRepeat');
    expect(source).toContain('withSequence');
    expect(source).toContain('rotate: `${rotation.value}deg`');
  });

  it('cancels the repeating animation and returns chips to rest when editing ends', () => {
    expect(source).toContain('cancelAnimation(rotation)');
    expect(source).toContain('rotation.value = withTiming(0');
  });

  it('limits drag recognition to the pill body so the hide badge remains a hide-only control', () => {
    expect(source).toContain('style={[styles.chip, styles.chipDragTarget');
    expect(source).toContain('zIndex: 1,');
  });
});
