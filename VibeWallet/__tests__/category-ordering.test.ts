import {
  moveCategoryToIndex,
  moveCategoryToTarget,
} from '../src/features/ledger/category-ordering';
import type { Category } from '../src/features/ledger/types';

const categories = ['a', 'b', 'c'].map((id) => ({
  id,
  userId: 'local',
  type: 'expense' as const,
  name: id,
  isBuiltin: true,
  isActive: true,
  createdAt: '2026-07-16',
})) satisfies Category[];

describe('moveCategoryToTarget', () => {
  it('moves a category after a target below its original position', () => {
    expect(moveCategoryToTarget(categories, 'a', 'c').map((category) => category.id))
      .toEqual(['b', 'c', 'a']);
  });

  it('moves a category before a target above its original position', () => {
    expect(moveCategoryToTarget(categories, 'c', 'a').map((category) => category.id))
      .toEqual(['c', 'a', 'b']);
  });

  it('keeps the original array when no move can be made', () => {
    expect(moveCategoryToTarget(categories, 'a', 'a')).toBe(categories);
    expect(moveCategoryToTarget(categories, 'missing', 'b')).toBe(categories);
  });
});

describe('moveCategoryToIndex', () => {
  it('inserts a category at the requested index after removing it', () => {
    expect(moveCategoryToIndex(categories, 'b', 0).map((item) => item.id))
      .toEqual(['b', 'a', 'c']);
    expect(moveCategoryToIndex(categories, 'b', 2).map((item) => item.id))
      .toEqual(['a', 'c', 'b']);
  });

  it('keeps the original array when the category is missing', () => {
    expect(moveCategoryToIndex(categories, 'missing', 1)).toBe(categories);
  });
});
