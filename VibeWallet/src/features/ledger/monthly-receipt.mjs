export function makeMonthlyReceipt(rows, month) {
  const byDate = new Map();
  for (const row of rows.filter((item) => item.occurredOn.startsWith(month))) {
    const day = byDate.get(row.occurredOn) ?? { date: row.occurredOn, incomeCents: 0, expenseCents: 0, rows: [] };
    day.rows.push(row);
    if (row.type === 'income') day.incomeCents += row.amountCents;
    else day.expenseCents += row.amountCents;
    byDate.set(row.occurredOn, day);
  }
  return [...byDate.values()].sort((left, right) => right.date.localeCompare(left.date));
}
