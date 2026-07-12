# VibeWallet Expo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build VibeWallet as a Windows-developable Expo React Native app that later produces signed iOS builds through EAS.

**Architecture:** Expo Router renders the mobile UI; React Query coordinates remote state; Expo SQLite is the offline ledger cache and mutation queue; Supabase provides phone OTP, Apple identity-token authentication, Postgres data, and Row Level Security. The application runs on Windows in Expo Go/web during UI work and uses EAS for native iOS development and release builds.

**Tech Stack:** Expo SDK 57, React Native, TypeScript, Expo Router, Expo SQLite, Expo SecureStore, Expo Apple Authentication, Supabase JS, TanStack Query, Jest, React Native Testing Library, EAS Build.

## Global Constraints

- Maintain the approved warm-gray/black VibeChef visual tokens and the Chinese product copy.
- Require phone OTP or Apple login before a user reaches the ledger routes.
- Store amounts as positive integer cents; an expense is represented by its type, never a negative persisted amount.
- Do not model payment accounts or direct WeChat/Alipay/NFC capture.
- The homepage has one monthly summary and one continuous month receipt; it has no daily summary or recent-three list.
- Use prepared SQLite parameters and Supabase RLS for all ledger data.
- Keep `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in ignored local `.env`; never place service-role keys in the app.

---

## File Structure

All source paths in this plan are relative to the `VibeWallet/` application directory. Product and planning documents remain at the repository root.

- `app/_layout.tsx`: providers, SQLite initialization and auth route guard.
- `app/(auth)/index.tsx`: phone OTP and Apple login screen.
- `app/(tabs)/index.tsx`: monthly receipt home.
- `app/(tabs)/analytics.tsx`: month/year analytics.
- `app/(tabs)/settings.tsx`: category, status and account settings.
- `src/core/theme.ts`: approved colors, spacing, radii and typography.
- `src/core/supabase.ts`: Supabase client with SecureStore-backed session storage.
- `src/core/database.ts`: SQLite schema/migrations and parameterized database access.
- `src/features/auth/auth-service.ts`: OTP and Apple identity-token calls.
- `src/features/ledger/ledger-repository.ts`: category/transaction CRUD, receipt projection and mutation queue.
- `src/features/analytics/analytics-service.ts`: month/year and prior-year projections.
- `supabase/migrations/202607120001_initial_schema.sql`: users’ categories/transactions tables, trigger and RLS.
- `__tests__/`: unit and screen tests matching each feature module.

### Task 1: Create the Expo project, Git repository and design foundation

**Files:**
- Create: `package.json`, `app.json`, `app/_layout.tsx`, `src/core/theme.ts`, `.env.example`, `.gitignore`, `__tests__/theme.test.ts`.

**Interfaces:**
- Produces `theme`, a Router root and an `npm test` command.

- [ ] **Step 1: Write the failing design-token test**

```ts
import { theme } from '../src/core/theme';
test('uses the approved primary action token', () => {
  expect(theme.colors.action).toBe('#000000');
  expect(theme.layout.primaryButtonHeight).toBe(54);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- --runInBand __tests__/theme.test.ts`  
Expected: FAIL because `src/core/theme.ts` does not exist.

- [ ] **Step 3: Scaffold and implement the design foundation**

Run `npx create-expo-app@latest VibeWallet --template default@sdk-57`, then install `expo-router`, `expo-sqlite`, `expo-secure-store`, `expo-apple-authentication`, `@supabase/supabase-js`, `@tanstack/react-query`, `jest-expo`, and `@testing-library/react-native` with `npx expo install` where Expo provides the package. Implement:

```ts
export const theme = {
  colors: { page: '#F6F5F2', card: '#FFFFFF', action: '#000000', text: '#000000', muted: '#666666', subtle: '#888888', border: '#EFEFEF', positive: '#1E5631', positiveSurface: '#E4F3E6', danger: '#E05555' },
  layout: { inset: 16, sectionGap: 28, cardRadius: 28, primaryButtonHeight: 54, fabSize: 56 },
} as const;
```

Initialize Git with `git init -b main`, create an ignored `.worktrees/` entry, and commit the clean scaffold before feature work.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. Run `npx expo start --web` and confirm the router starts.  
Commit: `git add . && git commit -m "chore: bootstrap Expo VibeWallet"`

### Task 2: Add secure schema, local database and mandatory authentication

**Files:**
- Create: `supabase/migrations/202607120001_initial_schema.sql`, `src/core/supabase.ts`, `src/core/database.ts`, `src/features/auth/auth-service.ts`, `app/(auth)/index.tsx`, `__tests__/auth-service.test.ts`.

**Interfaces:**
- Produces `sendOtp(phone)`, `verifyOtp(phone, token)`, `signInWithApple(idToken, nonce)`, and `openLedgerDatabase()`.

- [ ] **Step 1: Write failing phone validation test**

```ts
import { validatePhone } from '../src/features/auth/auth-service';
test('requires E.164 phone numbers', () => {
  expect(validatePhone('13800138000')).toBe(false);
  expect(validatePhone('+8613800138000')).toBe(true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --runInBand __tests__/auth-service.test.ts`  
Expected: FAIL because `auth-service.ts` does not exist.

- [ ] **Step 3: Implement database and auth calls**

```ts
export const validatePhone = (phone: string) => /^\+[1-9]\d{7,14}$/.test(phone);
export async function sendOtp(phone: string) {
  if (!validatePhone(phone)) throw new Error('请输入带国家区号的手机号');
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) throw error;
}
export async function verifyOtp(phone: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  if (error) throw error;
}
```

Create `profiles`, `categories`, and `transactions` tables with user-id RLS; the `auth.users` trigger creates the confirmed default income and expense categories. Configure `ios.usesAppleSignIn: true` in `app.json`; call `AppleAuthentication.signInAsync()` and pass the native identity token to Supabase from the authenticated service. Persist sessions in SecureStore, not SQLite.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. In a Supabase development project, verify one test user cannot select another user’s rows. In Expo Go, verify the phone UI’s local validation; verify Apple login only after EAS device build and Apple credentials are configured.  
Commit: `git add app src supabase __tests__ app.json && git commit -m "feat: add secure authentication foundation"`

### Task 3: Implement categories, transaction editor and offline queue

**Files:**
- Create: `src/features/ledger/types.ts`, `src/features/ledger/ledger-repository.ts`, `app/transaction.tsx`, `__tests__/ledger-repository.test.ts`.

**Interfaces:**
- Produces `createTransaction(input)`, `updateTransaction(id,input)`, `deleteTransaction(id)`, `listActiveCategories(type)`, and `syncPendingMutations()`.

- [ ] **Step 1: Write failing transaction test**

```ts
test('rejects a zero-cent transaction before storing it', async () => {
  await expect(createTransaction({ type: 'expense', categoryId: 'food', amountCents: 0, occurredOn: '2026-07-12', note: null })).rejects.toThrow('金额必须大于 0');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --runInBand __tests__/ledger-repository.test.ts`  
Expected: FAIL because `createTransaction` does not exist.

- [ ] **Step 3: Implement local-first ledger behavior**

```ts
export type TransactionInput = { type: 'income' | 'expense'; categoryId: string; amountCents: number; occurredOn: string; note: string | null };
export async function createTransaction(input: TransactionInput) {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new Error('金额必须大于 0');
  const id = crypto.randomUUID();
  await db.runAsync('INSERT INTO transactions (id,type,category_id,amount_cents,occurred_on,note,sync_state) VALUES (?,?,?,?,?,?,?)', id, input.type, input.categoryId, input.amountCents, input.occurredOn, input.note, 'pending');
  await db.runAsync('INSERT INTO pending_mutations (id,kind,entity_id) VALUES (?,?,?)', crypto.randomUUID(), 'upsert_transaction', id);
  return id;
}
```

Create the editor in the confirmed order: expense/income selector, active categories including user-created ones, amount, date defaulting to today, optional note, and a 54px black save button. Do not render account controls. Keep used custom categories as inactive or migrated, never silently delete their historical data.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. With network disabled create a transaction, confirm it appears locally and has a pending mutation; restore network and confirm it syncs exactly once.  
Commit: `git add app/transaction.tsx src/features/ledger __tests__/ledger-repository.test.ts && git commit -m "feat: add offline-first categorized transactions"`

### Task 4: Build the monthly receipt homepage and analytics

**Files:**
- Create: `app/(tabs)/index.tsx`, `src/features/ledger/monthly-receipt.ts`, `app/(tabs)/analytics.tsx`, `src/features/analytics/analytics-service.ts`, `__tests__/monthly-receipt.test.ts`, `__tests__/analytics-service.test.ts`.

**Interfaces:**
- Produces `makeMonthlyReceipt(rows, month)` and `makeAnnualAnalytics(rows, year)`.

- [ ] **Step 1: Write failing receipt and annual tests**

```ts
test('groups one month into day sections with both subtotals', () => {
  const days = makeMonthlyReceipt([expense('2026-07-12', 1000), income('2026-07-12', 3000)], '2026-07');
  expect(days[0]).toMatchObject({ incomeCents: 3000, expenseCents: 1000 });
});
test('returns twelve months for annual comparison', () => {
  expect(makeAnnualAnalytics([expense('2026-01-02', 5000)], 2026).months).toHaveLength(12);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- --runInBand __tests__/monthly-receipt.test.ts __tests__/analytics-service.test.ts`  
Expected: FAIL because projection modules do not exist.

- [ ] **Step 3: Implement projections and screens**

```ts
export function makeMonthlyReceipt(rows: LedgerRow[], month: string) {
  return Object.values(rows.filter(row => row.occurredOn.startsWith(month)).reduce<Record<string, ReceiptDay>>((days, row) => {
    const day = days[row.occurredOn] ?? { date: row.occurredOn, rows: [], incomeCents: 0, expenseCents: 0 };
    day.rows.push(row); if (row.type === 'income') day.incomeCents += row.amountCents; else day.expenseCents += row.amountCents;
    days[row.occurredOn] = day; return days;
  }, {})).sort((a, b) => b.date.localeCompare(a.date));
}
```

Home renders the selected month, one white summary card for month income/expense/balance, and one continuous white receipt card containing every date section. Analytics renders month/year controls, a selected-year picker, monthly category/daily trends, 12-month annual comparison, prior-year comparison and a no-data message. Use black/gray charts and green only for positive state.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. Add transactions in 2025 and 2026, then verify the receipt updates after edits/deletes and annual view includes all 12 month slots plus prior-year data.  
Commit: `git add app/(tabs) src/features/analytics src/features/ledger/monthly-receipt.ts __tests__ && git commit -m "feat: add monthly receipt and annual analytics"`

### Task 5: Add settings, EAS configuration and release verification

**Files:**
- Create: `app/(tabs)/settings.tsx`, `eas.json`, `src/features/settings/sync-status.ts`, `__tests__/sync-status.test.ts`.

**Interfaces:**
- Produces `syncStatusMessage(pendingCount,lastError)` and development/production EAS profiles.

- [ ] **Step 1: Write failing sync status test**

```ts
import { syncStatusMessage } from '../src/features/settings/sync-status';
test('describes queued mutations', () => expect(syncStatusMessage(2, null)).toBe('2 笔记录等待同步'));
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --runInBand __tests__/sync-status.test.ts`  
Expected: FAIL because `sync-status.ts` does not exist.

- [ ] **Step 3: Implement settings and cloud-build configuration**

```ts
export function syncStatusMessage(pendingCount: number, lastError: Error | null) {
  if (pendingCount > 0) return `${pendingCount} 笔记录等待同步`;
  if (lastError) return '同步失败，将在网络恢复后重试';
  return '已同步';
}
```

Settings includes category management, budget entry, statement-import entry, sync status, account identity linking, and confirmed sign-out. Add EAS `development` and `production` profiles. Configure the Supabase phone provider and Apple credentials outside source control, run `eas build:configure`, then create `eas build --platform ios --profile development` after the Apple Developer membership exists.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. Run `npm test -- --runInBand`, `npx expo start --web`, and `npx expo-doctor`. After credentials exist, create an EAS iOS development build and verify OTP, Apple login, offline transaction sync and sign-out on a physical iPhone.  
Commit: `git add app/(tabs)/settings.tsx src/features/settings eas.json __tests__/sync-status.test.ts && git commit -m "feat: add settings and EAS release configuration"`
