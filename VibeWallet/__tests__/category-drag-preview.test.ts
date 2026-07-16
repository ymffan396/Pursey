import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(
  join(__dirname, '..', 'src', 'features', 'ledger', 'category-grid.tsx'),
  'utf8',
);

describe('category drag preview', () => {
  it('renders an internal preview order while dragging', () => {
    expect(source).toContain('const [previewCategories, setPreviewCategories] = useState<Category[] | null>(null)');
    expect(source).toContain('const displayedCategories = previewCategories ?? categories');
    expect(source).toContain('const dragBaseCategoriesRef = useRef<Category[] | null>(null)');
    expect(source).toContain('const dragBaseLayoutsRef = useRef<Map<string, ChipLayout>>(new Map())');
    expect(source).toContain('moveCategoryToIndex(dragBaseCategories, id, insertionIndex)');
    expect(source).toContain('setPreviewCategories(preview)');
  });

  it('confirms the preview once when the drag ends', () => {
    expect(source).toContain('onCategoriesChange(previewCategories)');
    expect(source).toContain('setPreviewCategories(null)');
  });

  it('uses a short non-spring layout transition', () => {
    expect(source).toContain('LinearTransition.duration(220)');
    expect(source).not.toContain('LinearTransition.springify()');
  });
});
