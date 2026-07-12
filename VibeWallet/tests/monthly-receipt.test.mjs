import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMonthlyReceipt } from '../src/features/ledger/monthly-receipt.mjs';

test('groups one day into income and expense subtotals', () => {
  const receipt = makeMonthlyReceipt([
    { id: '1', type: 'income', amountCents: 800000, occurredOn: '2026-07-12', category: '工资', note: null },
    { id: '2', type: 'expense', amountCents: 5800, occurredOn: '2026-07-12', category: '餐饮', note: '和朋友喝咖啡' },
  ], '2026-07');

  assert.deepEqual(receipt, [{ date: '2026-07-12', incomeCents: 800000, expenseCents: 5800, rows: [
    { id: '1', type: 'income', amountCents: 800000, occurredOn: '2026-07-12', category: '工资', note: null },
    { id: '2', type: 'expense', amountCents: 5800, occurredOn: '2026-07-12', category: '餐饮', note: '和朋友喝咖啡' },
  ] }]);
});
