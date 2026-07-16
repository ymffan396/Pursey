import { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { theme } from '../src/core/theme';
import { seedDefaultCategories } from '../src/core/database';
import {
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getTransaction,
  listActiveCategories,
  listHiddenCategories,
  createCategory,
  hideCategory,
  restoreCategory,
} from '../src/features/ledger/ledger-repository';
import { CategoryGrid } from '../src/features/ledger/category-grid';
import { parseAmountToCents, formatCents } from '../src/features/ledger/transaction-validation';
import type { TransactionType, Category, LedgerTransaction } from '../src/features/ledger/types';

export default function TransactionEditor() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEditing = !!id;

  const [type, setType] = useState<TransactionType>('expense');
  const [categoryId, setCategoryId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(todayString());
  const [dateObj, setDateObj] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [note, setNote] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEditing);
  const [error, setError] = useState<string | null>(null);
  const [editingCategories, setEditingCategories] = useState(false);
  const [hiddenCategories, setHiddenCategories] = useState<Category[]>([]);

  // Load categories (seed defaults first if DB is empty)
  useEffect(() => {
    async function load() {
      await seedDefaultCategories();
      const cats = await listActiveCategories(type);
      setCategories(cats);
    }
    load();
  }, [type]);

  // Load existing transaction for editing
  useEffect(() => {
    if (!id) return;
    getTransaction(id).then((tx) => {
      if (tx) {
        setType(tx.type);
        setCategoryId(tx.categoryId);
        setAmountText(formatCents(tx.amountCents));
        setDate(tx.occurredOn);
        setDateObj(new Date(tx.occurredOn));
        setNote(tx.note ?? '');
      }
      setInitialLoading(false);
    });
  }, [id]);

  async function handleSave() {
    setEditingCategories(false);
    setError(null);

    const cents = parseAmountToCents(amountText);
    if (isNaN(cents)) {
      setError('金额必须大于 0');
      return;
    }
    if (!categoryId) {
      setError('请选择分类');
      return;
    }

    setLoading(true);
    try {
      if (isEditing) {
        await updateTransaction(id!, {
          type,
          categoryId,
          amountCents: cents,
          occurredOn: date,
          note: note.trim() || null,
        });
      } else {
        await createTransaction({
          type,
          categoryId,
          amountCents: cents,
          occurredOn: date,
          note: note.trim() || null,
        });
      }
      router.back();
    } catch (e: any) {
      setError(e.message ?? '保存失败');
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    setEditingCategories(false);
    Alert.alert(
      '删除账单',
      '删除后不可恢复，确定要删除这条账单吗？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            if (!id) return;
            try {
              await deleteTransaction(id);
              router.back();
            } catch (e: any) {
              setError(e.message ?? '删除失败');
            }
          },
        },
      ],
    );
  }

  function handleDateChange(_event: DateTimePickerEvent, selected?: Date) {
    setShowDatePicker(false);
    if (selected) {
      setDateObj(selected);
      setDate(dateString(selected));
    }
  }

  async function handleCreateCategory() {
    const name = newCategoryName.trim();
    if (!name) return;
    try {
      const id = await createCategory(type, name);
      setNewCategoryName('');
      setShowCategoryModal(false);
      const cats = await listActiveCategories(type);
      setCategories(cats);
      setCategoryId(id);
    } catch (e: any) {
      setError(e.message ?? '创建分类失败');
    }
  }

  async function handleHideCategory(id: string) {
    try {
      await hideCategory(id);
      // If the hidden cat was selected, deselect
      if (categoryId === id) setCategoryId('');
      const cats = await listActiveCategories(type);
      setCategories(cats);
    } catch (e: any) {
      setError(e.message ?? '隐藏分类失败');
    }
  }

  async function handleRestoreCategory(id: string) {
    try {
      await restoreCategory(id);
      const [active, hidden] = await Promise.all([
        listActiveCategories(type),
        listHiddenCategories(type),
      ]);
      setCategories(active);
      setHiddenCategories(hidden);
    } catch (e: any) {
      setError(e.message ?? '恢复分类失败');
    }
  }

  function handleCategoriesReorder(reordered: Category[]) {
    // Update local order — does not persist across restarts
    setCategories(reordered);
  }

  async function openCategoryModal() {
    setNewCategoryName('');
    const hidden = await listHiddenCategories(type);
    setHiddenCategories(hidden);
    setShowCategoryModal(true);
  }

  if (initialLoading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.action} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View
        style={styles.editDismissBoundary}
        onTouchEnd={() => setEditingCategories(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.container}
            scrollEnabled={!editingCategories}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => { setEditingCategories(false); router.back(); }}>
              <Text style={styles.cancelText}>取消</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{isEditing ? '编辑账单' : '记一笔'}</Text>
            <View style={{ width: 44 }} />
          </View>

          {/* Type Selector */}
          <View style={styles.typeRow}>
            <TouchableOpacity
              style={[styles.typeButton, type === 'expense' && styles.typeButtonActive]}
                onPress={() => { setEditingCategories(false); setType('expense'); }}
            >
              <Text style={[styles.typeText, type === 'expense' && styles.typeTextActive]}>
                支出
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeButton, type === 'income' && styles.typeButtonActive]}
                onPress={() => { setEditingCategories(false); setType('income'); }}
            >
              <Text style={[styles.typeText, type === 'income' && styles.typeTextActive]}>
                收入
              </Text>
            </TouchableOpacity>
          </View>

          {/* Category Picker */}
          <View
            onTouchStart={(event) => event.stopPropagation()}
            onTouchEnd={(event) => event.stopPropagation()}
          >
            <Text style={styles.label}>
            分类
            {editingCategories && (
              <Text style={styles.editHint}>  长按拖动排序 · 点 × 隐藏</Text>
            )}
            </Text>
            <CategoryGrid
            categories={categories}
            selectedId={categoryId}
            onSelect={setCategoryId}
            onCategoriesChange={handleCategoriesReorder}
            onHide={handleHideCategory}
            onAddPress={openCategoryModal}
              editing={editingCategories}
              onEditingChange={setEditingCategories}
            />
          </View>

          {/* Amount */}
          <Text style={styles.label}>金额</Text>
          <TextInput
            style={styles.amountInput}
            value={amountText}
            onChangeText={(t) => { setAmountText(t); setError(null); }}
            onFocus={() => setEditingCategories(false)}
            placeholder="0.00"
            placeholderTextColor={theme.colors.subtle}
            keyboardType="decimal-pad"
            autoFocus={!isEditing}
          />

          {/* Date */}
          <Text style={styles.label}>日期</Text>
          <TouchableOpacity
            style={styles.dateInput}
            onPress={() => { setEditingCategories(false); setShowDatePicker((v) => !v); }}
          >
            <Text style={styles.dateText}>{formatDisplayDate(date)}</Text>
            <Text style={styles.dateArrow}>📅</Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={dateObj}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={handleDateChange}
              locale="zh-CN"
              themeVariant="light"
              textColor={theme.colors.text}
              accentColor={theme.colors.action}
            />
          )}

          {/* Note */}
          <Text style={styles.label}>备注（可选）</Text>
          <TextInput
            style={styles.noteInput}
            value={note}
            onChangeText={setNote}
            onFocus={() => setEditingCategories(false)}
            placeholder=" "
            placeholderTextColor={theme.colors.subtle}
            maxLength={200}
            multiline
          />

          {/* Error */}
          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Save Button */}
          <TouchableOpacity
            style={[styles.saveButton, loading && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.saveButtonText}>保存</Text>
            )}
          </TouchableOpacity>

          {/* Delete Button (edit mode only) */}
          {isEditing && (
            <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
              <Text style={styles.deleteButtonText}>删除账单</Text>
            </TouchableOpacity>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {/* Category Management Modal */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              管理{type === 'expense' ? '支出' : '收入'}分类
            </Text>

            {/* Hidden categories — tap to restore */}
            {hiddenCategories.length > 0 && (
              <>
                <Text style={styles.modalSectionLabel}>隐藏的分类</Text>
                <View style={styles.hiddenList}>
                  {hiddenCategories.map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      style={styles.hiddenItem}
                      onPress={() => handleRestoreCategory(cat.id)}
                    >
                      <Text style={styles.hiddenItemPlus}>＋</Text>
                      <Text style={styles.hiddenItemName}>{cat.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {/* Create new category */}
            <Text style={styles.modalSectionLabel}>新建分类</Text>
            <TextInput
              style={styles.modalInput}
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              placeholder="分类名称（1-24 个字）"
              placeholderTextColor={theme.colors.subtle}
              autoFocus={hiddenCategories.length === 0}
              maxLength={24}
              onSubmitEditing={handleCreateCategory}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => { setShowCategoryModal(false); setNewCategoryName(''); }}
              >
                <Text style={styles.modalCancelText}>完成</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmBtn}
                onPress={handleCreateCategory}
              >
                <Text style={styles.modalConfirmText}>创建</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function dateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function todayString(): string {
  return dateString(new Date());
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function formatDisplayDate(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const wd = WEEKDAYS[d.getDay()];
  return `${y} 年 ${m} 月 ${day} 日 ${wd}`;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.page,
  },
  editDismissBoundary: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    paddingHorizontal: theme.layout.inset,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  cancelText: {
    fontSize: 15,
    color: theme.colors.muted,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: theme.colors.text,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  typeButton: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeButtonActive: {
    backgroundColor: theme.colors.action,
    borderColor: theme.colors.action,
  },
  typeText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.muted,
  },
  typeTextActive: {
    color: '#FFFFFF',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.subtle,
    marginBottom: 8,
    marginTop: 16,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
  },
  categoryChipSelected: {
    backgroundColor: theme.colors.action,
    borderColor: theme.colors.action,
  },
  categoryChipText: {
    fontSize: 13,
    color: theme.colors.muted,
  },
  categoryChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  categoryChipAdd: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderStyle: 'dashed' as const,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
  },
  categoryChipAddText: {
    fontSize: 16,
    color: theme.colors.subtle,
    fontWeight: '400',
  },

  editHint: {
    fontSize: 11,
    fontWeight: '400',
    color: theme.colors.subtle,
  },

  // Modal
  modalSectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.subtle,
    marginBottom: 10,
    marginTop: 4,
  },
  hiddenList: {
    marginBottom: 16,
    gap: 8,
  },
  hiddenItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: theme.colors.page,
  },
  hiddenItemPlus: {
    fontSize: 16,
    color: theme.colors.positive,
    fontWeight: '700',
    marginRight: 10,
  },
  hiddenItemName: {
    fontSize: 14,
    color: theme.colors.text,
    fontWeight: '500',
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  modalCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.layout.cardRadius,
    padding: 24,
    width: '100%',
    maxWidth: 320,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 16,
  },
  modalInput: {
    fontSize: 16,
    color: theme.colors.text,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.page,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.muted,
  },
  modalConfirmBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  amountInput: {
    fontSize: 40,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -1,
    paddingVertical: 8,
  },
  dateInput: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dateText: {
    fontSize: 16,
    color: theme.colors.text,
  },
  dateArrow: {
    fontSize: 16,
  },
  noteInput: {
    fontSize: 15,
    color: theme.colors.text,
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 44,
  },
  errorBox: {
    backgroundColor: '#FFF0F0',
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
  },
  errorText: {
    fontSize: 13,
    color: theme.colors.danger,
    textAlign: 'center',
  },
  saveButton: {
    height: theme.layout.primaryButtonHeight,
    backgroundColor: theme.colors.action,
    borderRadius: theme.layout.primaryButtonHeight / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 28,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  deleteButton: {
    alignItems: 'center',
    marginTop: 20,
    paddingVertical: 12,
  },
  deleteButtonText: {
    fontSize: 14,
    color: theme.colors.danger,
    fontWeight: '600',
  },
});
