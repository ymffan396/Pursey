import { useState, useRef, useCallback, useEffect } from 'react';
import { View, Text, Pressable, TouchableOpacity, StyleSheet, LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  LinearTransition,
  ReduceMotion,
  useSharedValue,
  useAnimatedStyle,
  useReducedMotion,
  runOnJS,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { theme } from '../../core/theme';
import { moveCategoryToTarget } from './category-ordering';
import type { Category } from './types';

// ── Types ──────────────────────────────────────────────────────────

interface ChipLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

interface Props {
  categories: Category[];
  selectedId: string;
  onSelect: (id: string) => void;
  onCategoriesChange: (ordered: Category[]) => void;
  onHide: (id: string) => void;
  onAddPress: () => void;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}

// ── Helpers ────────────────────────────────────────────────────────

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}

const categoryReorderTransition = LinearTransition.duration(160)
  .reduceMotion(ReduceMotion.System);

function sameCategoryOrder(left: Category[], right: Category[]): boolean {
  return (
    left.length === right.length &&
    left.every((category, index) => category.id === right[index]?.id)
  );
}

// ── Component ──────────────────────────────────────────────────────

export function CategoryGrid({
  categories,
  selectedId,
  onSelect,
  onCategoriesChange,
  onHide,
  onAddPress,
  editing,
  onEditingChange,
}: Props) {
  const layouts = useRef<Map<string, ChipLayout>>(new Map());
  const [dragId, setDragId] = useState<string | null>(null);
  const [previewCategories, setPreviewCategories] = useState<Category[] | null>(null);
  const dragOriginRef = useRef<ChipLayout | null>(null);
  const dragTargetIdRef = useRef<string | null>(null);
  const previewCategoriesRef = useRef<Category[] | null>(null);
  const initialCategoriesRef = useRef<Category[] | null>(null);
  const displayedCategories = previewCategories ?? categories;

  const floatX = useSharedValue(0);
  const floatY = useSharedValue(0);
  const floatW = useSharedValue(0);
  const floatH = useSharedValue(0);
  const floatVisible = useSharedValue(0);

  const measureChip = useCallback((id: string, e: LayoutChangeEvent) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    layouts.current.set(id, {
      x,
      y,
      width,
      height,
      centerX: x + width / 2,
      centerY: y + height / 2,
    });
  }, []);

  const onDragStart = useCallback(
    (id: string) => {
      const layout = layouts.current.get(id);
      if (!layout) return;
      setDragId(id);
      dragOriginRef.current = layout;
      dragTargetIdRef.current = id;
      initialCategoriesRef.current = categories;
      previewCategoriesRef.current = categories;
      setPreviewCategories(categories);
      floatX.value = layout.x;
      floatY.value = layout.y;
      floatW.value = layout.width;
      floatH.value = layout.height;
      floatVisible.value = 1;
      if (!editing) onEditingChange(true);
    },
    [editing, onEditingChange, floatX, floatY, floatW, floatH, floatVisible],
  );

  const onDragUpdate = useCallback(
    (id: string, dx: number, dy: number) => {
      const layout = dragOriginRef.current;
      if (!layout) return;
      floatX.value = clamp(layout.x + dx, -20, 1000);
      floatY.value = clamp(layout.y + dy, -20, 2000);

      const dragCenterX = layout.x + dx + layout.width / 2;
      const dragCenterY = layout.y + dy + layout.height / 2;
      let closestId: string | null = null;
      let closestDistance = Infinity;

      layouts.current.forEach((otherLayout, otherId) => {
        if (otherId === id) return;
        const distance = Math.hypot(
          dragCenterX - otherLayout.centerX,
          dragCenterY - otherLayout.centerY,
        );
        const targetRadius = Math.max(otherLayout.width, otherLayout.height) / 2;
        if (distance <= targetRadius && distance < closestDistance) {
          closestDistance = distance;
          closestId = otherId;
        }
      });

      if (closestId && closestId !== dragTargetIdRef.current) {
        const currentCategories = previewCategoriesRef.current ?? categories;
        const reordered = moveCategoryToTarget(currentCategories, id, closestId);
        if (reordered !== currentCategories) {
          previewCategoriesRef.current = reordered;
          setPreviewCategories(reordered);
        }
        dragTargetIdRef.current = closestId;
      }
    },
    [categories, floatX, floatY],
  );

  const onDragEnd = useCallback(
    () => {
      const previewCategories = previewCategoriesRef.current;
      const initialCategories = initialCategoriesRef.current;
      if (
        previewCategories &&
        initialCategories &&
        !sameCategoryOrder(previewCategories, initialCategories)
      ) {
        onCategoriesChange(previewCategories);
      }
      previewCategoriesRef.current = null;
      initialCategoriesRef.current = null;
      setPreviewCategories(null);
      floatVisible.value = 0;
      dragOriginRef.current = null;
      dragTargetIdRef.current = null;
      setDragId(null);
    },
    [floatVisible, onCategoriesChange],
  );

  useEffect(() => {
    if (!editing) {
      previewCategoriesRef.current = null;
      initialCategoriesRef.current = null;
      setPreviewCategories(null);
    }
  }, [editing]);

  const floatingStyle = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: floatX.value,
    top: floatY.value,
    width: floatW.value,
    height: floatH.value,
    zIndex: 999,
    opacity: floatVisible.value,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  }));

  const draggedCat = dragId ? displayedCategories.find((c) => c.id === dragId) : undefined;

  return (
    <View style={styles.grid}>
      {displayedCategories.map((cat) => (
        <Chip
          key={cat.id}
          category={cat}
          isSelected={cat.id === selectedId}
          isEditing={editing}
          isDragging={cat.id === dragId}
          onSelect={() => onSelect(cat.id)}
          onHide={() => onHide(cat.id)}
          onLongPress={() => onEditingChange(true)}
          onLayout={(e) => measureChip(cat.id, e)}
          onDragStart={() => onDragStart(cat.id)}
          onDragUpdate={(dx, dy) => onDragUpdate(cat.id, dx, dy)}
          onDragEnd={() => onDragEnd()}
        />
      ))}

      <TouchableOpacity style={styles.addChip} onPress={onAddPress} activeOpacity={0.7}>
        <Text style={styles.addChipText}>＋</Text>
      </TouchableOpacity>

      {draggedCat && (
        <Animated.View
          style={[styles.chip, styles.chipSelected, floatingStyle]}
          pointerEvents="none"
        >
          <Text style={styles.chipTextSelected} numberOfLines={1}>
            {draggedCat.name}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

// ── Individual Chip ────────────────────────────────────────────────

function Chip({
  category,
  isSelected,
  isEditing,
  isDragging,
  onSelect,
  onHide,
  onLongPress,
  onLayout,
  onDragStart,
  onDragUpdate,
  onDragEnd,
}: {
  category: Category;
  isSelected: boolean;
  isEditing: boolean;
  isDragging: boolean;
  onSelect: () => void;
  onHide: () => void;
  onLongPress: () => void;
  onLayout: (e: LayoutChangeEvent) => void;
  onDragStart: () => void;
  onDragUpdate: (dx: number, dy: number) => void;
  onDragEnd: (dx: number, dy: number) => void;
}) {
  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(0);
  const motionSeed = category.id.charCodeAt(category.id.length - 1);
  const direction = motionSeed % 2 === 0 ? 1 : -1;
  const delay = (motionSeed % 5) * 35;

  useEffect(() => {
    cancelAnimation(rotation);

    if (isEditing && !reduceMotion) {
      rotation.value = withRepeat(
        withSequence(
          withDelay(delay, withTiming(direction * 1.5, { duration: 130 })),
          withTiming(direction * -1.5, { duration: 260 }),
          withTiming(0, { duration: 130 }),
        ),
        -1,
        false,
      );
      return () => cancelAnimation(rotation);
    }

    rotation.value = withTiming(0, { duration: 120 });
  }, [delay, direction, isEditing, reduceMotion, rotation]);

  const jiggleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));
  // ── Edit mode: Pan gesture for drag-to-reorder ─────────────────
  // Only active when editing. Tap still works via Gesture.Tap.

  const tap = Gesture.Tap().onEnd(() => {
    runOnJS(onSelect)();
  });

  const pan = Gesture.Pan()
    .activateAfterLongPress(400)
    .onStart(() => {
      runOnJS(onDragStart)();
    })
    .onUpdate((e) => {
      runOnJS(onDragUpdate)(e.translationX, e.translationY);
    })
    .onEnd((e) => {
      runOnJS(onDragEnd)(e.translationX, e.translationY);
    });

  // Simultaneous: tap always works; pan activates only after 400ms long press
  const editGesture = Gesture.Simultaneous(pan, tap);

  // ── Normal mode: plain Pressable (no gesture handler) ─────────

  if (!isEditing) {
    return (
      <Pressable
        style={[styles.chip, isSelected && styles.chipSelected]}
        onPress={onSelect}
        onLongPress={onLongPress}
        onLayout={onLayout}
      >
        <Text
          style={[styles.chipText, isSelected && styles.chipTextSelected]}
          numberOfLines={1}
        >
          {category.name}
        </Text>
      </Pressable>
    );
  }

  // ── Edit mode: GestureDetector with Pan + Tap ─────────────────

  return (
    <GestureDetector gesture={editGesture}>
          <Animated.View
            layout={categoryReorderTransition}
            style={[styles.chip, jiggleStyle, isSelected && styles.chipSelected, isDragging && styles.chipDragging]}
        onLayout={onLayout}
      >
        <Text
          style={[styles.chipText, isSelected && styles.chipTextSelected]}
          numberOfLines={1}
        >
          {category.name}
        </Text>

        {!isDragging && (
          <TouchableOpacity
            style={styles.hideBadge}
            onPress={onHide}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.hideBadgeText}>×</Text>
          </TouchableOpacity>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

// ── Styles ─────────────────────────────────────────────────────────

const CHIP_HEIGHT = 38;

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    position: 'relative',
  },
  chip: {
    position: 'relative',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
    minHeight: CHIP_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipSelected: {
    backgroundColor: theme.colors.action,
    borderColor: theme.colors.action,
  },
  chipDragging: {
    opacity: 0.35,
  },
  chipText: {
    fontSize: 13,
    color: theme.colors.muted,
  },
  chipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  hideBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E53935',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hideBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
  },
  addChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
    minHeight: CHIP_HEIGHT,
  },
  addChipText: {
    fontSize: 16,
    color: theme.colors.subtle,
    fontWeight: '400',
  },
});
