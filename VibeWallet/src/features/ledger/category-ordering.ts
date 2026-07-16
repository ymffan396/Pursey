import type { Category } from './types';

/**
 * Moves a category to the current position of a target category.
 * Moving down places it after the target; moving up places it before.
 */
export function moveCategoryToTarget(
  categories: Category[],
  movingId: string,
  targetId: string,
): Category[] {
  if (movingId === targetId) return categories;

  const fromIndex = categories.findIndex((category) => category.id === movingId);
  const targetIndex = categories.findIndex((category) => category.id === targetId);
  if (fromIndex < 0 || targetIndex < 0) return categories;

  const next = [...categories];
  const [moving] = next.splice(fromIndex, 1);
  next.splice(targetIndex, 0, moving);
  return next;
}
