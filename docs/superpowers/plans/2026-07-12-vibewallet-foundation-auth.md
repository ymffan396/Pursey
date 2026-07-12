# VibeWallet Foundation and Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the iOS project, secure Supabase schema, mandatory phone/Apple authentication, and an offline-first sync foundation.

**Architecture:** A native SwiftUI iOS 17 app uses SwiftData for the local source of truth and Supabase for authentication plus Postgres storage. UI reads SwiftData only; repositories persist local changes first and an actor-backed synchronizer pushes mutations when an authenticated network session is available.

**Tech Stack:** Swift 5.10, SwiftUI, SwiftData, XCTest, Swift Charts, Supabase Swift via SPM, Supabase Auth/Postgres/Row Level Security.

## Global Constraints

- Target iOS 17.0 or later; do not create an Android or web client.
- Require an authenticated account before any ledger UI is reachable.
- Support phone SMS OTP and native Sign in with Apple.
- Store money as integer cents; never use `Double` for persisted money.
- Use `#F6F5F2` page background, `#FFFFFF` cards, `#000000` primary action, `#1E5631` only for positive status.
- Do not model payment accounts, cards, cash accounts, or automatic payment-notification capture.
- Never commit Supabase keys, Apple private keys, SMS-provider credentials, or `.xcconfig` secrets.

---

## File Structure

- `VibeWallet/VibeWalletApp.swift`: application entry point and root session routing.
- `VibeWallet/Core/Configuration/AppConfiguration.swift`: load non-secret Supabase URL and publishable key from `Secrets.xcconfig`.
- `VibeWallet/Core/Design/DesignTokens.swift`: shared color, spacing, typography, shape constants.
- `VibeWallet/Core/Networking/SupabaseClient.swift`: one configured `SupabaseClient` instance.
- `VibeWallet/Core/Persistence/LocalModels.swift`: SwiftData models for categories, transactions and pending mutations.
- `VibeWallet/Core/Sync/SyncEngine.swift`: actor that submits pending mutations and refreshes current-user data.
- `VibeWallet/Features/Auth/AuthService.swift`: phone OTP and Apple identity-token authentication boundary.
- `VibeWallet/Features/Auth/AuthViewModel.swift`: explicit auth-screen state and validation.
- `VibeWallet/Features/Auth/AuthView.swift`: phone-number/OTP and Apple sign-in UI.
- `VibeWallet/Features/AppShell/AppShellView.swift`: authenticated tab shell that owns the Home, Analytics and Settings destinations.
- `VibeWalletTests/AuthViewModelTests.swift`: OTP validation and auth state tests.
- `VibeWalletTests/SyncEngineTests.swift`: pending-operation retry tests using a fake remote gateway.
- `supabase/migrations/202607120001_initial_schema.sql`: tables, functions, indexes and RLS policies.
- `.gitignore`: excludes Xcode user state, `Secrets.xcconfig`, local Supabase state and generated files.

### Task 1: Bootstrap the project and design/configuration boundaries

**Files:**
- Create: `VibeWallet.xcodeproj` using Xcode’s iOS App template.
- Create: `VibeWallet/VibeWalletApp.swift`, `VibeWallet/Core/Configuration/AppConfiguration.swift`, `VibeWallet/Core/Design/DesignTokens.swift`, `VibeWallet/Configuration/Secrets.xcconfig.example`, `.gitignore`.
- Test: `VibeWalletTests/DesignTokensTests.swift`.

**Interfaces:**
- Produces `AppConfiguration.supabaseURL`, `AppConfiguration.supabasePublishableKey`, `DesignTokens` and the `VibeWalletApp` entry point.

- [ ] **Step 1: Create the Xcode project and package dependency**

Create an iOS App named `VibeWallet` with bundle ID `com.yourteam.vibewallet`, SwiftUI lifecycle, SwiftData enabled, and iOS 17. Add `https://github.com/supabase/supabase-swift.git` through Swift Package Manager and link the `Supabase` product. Add `Configuration/Secrets.xcconfig` to Debug and Release configurations; create it locally from the example and keep it ignored.

- [ ] **Step 2: Write the failing token test**

```swift
func testPrimaryButtonUsesBlackAndHasExpectedHeight() {
    XCTAssertEqual(DesignTokens.primaryButtonHeight, 54)
    XCTAssertEqual(DesignTokens.primaryActionHex, "#000000")
}
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/DesignTokensTests`  
Expected: FAIL because `DesignTokens` is undefined.

- [ ] **Step 4: Implement configuration and design tokens**

```swift
enum DesignTokens {
    static let pageBackgroundHex = "#F6F5F2"
    static let cardHex = "#FFFFFF"
    static let primaryActionHex = "#000000"
    static let positiveHex = "#1E5631"
    static let horizontalInset: CGFloat = 16
    static let sectionSpacing: CGFloat = 28
    static let cardCornerRadius: CGFloat = 28
    static let primaryButtonHeight: CGFloat = 54
}

enum AppConfiguration {
    static let supabaseURL = URL(string: Bundle.main.object(forInfoDictionaryKey: "SUPABASE_URL") as! String)!
    static let supabasePublishableKey = Bundle.main.object(forInfoDictionaryKey: "SUPABASE_PUBLISHABLE_KEY") as! String
}
```

Add this to `Secrets.xcconfig.example`:

```text
SUPABASE_URL = https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY = your-publishable-key
```

- [ ] **Step 5: Run the test and commit**

Run the command from Step 3. Expected: PASS.  
Commit: `git add VibeWallet VibeWalletTests .gitignore && git commit -m "chore: bootstrap VibeWallet iOS app"`

### Task 2: Create the secure remote schema and local persistence models

**Files:**
- Create: `supabase/migrations/202607120001_initial_schema.sql`, `VibeWallet/Core/Persistence/LocalModels.swift`.
- Test: `VibeWalletTests/LocalModelsTests.swift`.

**Interfaces:**
- Produces remote `categories`, `transactions`, `profiles` tables and local `LedgerCategory`, `LedgerTransaction`, `PendingMutation` SwiftData models.

- [ ] **Step 1: Write failing local-model tests**

```swift
func testTransactionKeepsMoneyAsCents() {
    let item = LedgerTransaction(type: .expense, categoryID: UUID(), amountCents: 1250, occurredOn: .now)
    XCTAssertEqual(item.amountCents, 1250)
    XCTAssertEqual(item.signedAmountCents, -1250)
}
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/LocalModelsTests`  
Expected: FAIL because `LedgerTransaction` is undefined.

- [ ] **Step 3: Add schema, RLS and models**

```sql
create type public.transaction_type as enum ('income', 'expense');
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
create table public.categories (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  type public.transaction_type not null, name text not null check (char_length(name) between 1 and 24),
  is_builtin boolean not null default false, is_active boolean not null default true,
  created_at timestamptz not null default now(), unique (user_id, type, name)
);
create table public.transactions (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
  type public.transaction_type not null, category_id uuid not null references public.categories(id),
  amount_cents bigint not null check (amount_cents > 0), occurred_on date not null,
  note text check (char_length(note) <= 200), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create index transactions_user_date_idx on public.transactions(user_id, occurred_on desc);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.categories (user_id, type, name, is_builtin) values
    (new.id, 'expense', '餐饮', true), (new.id, 'expense', '交通', true),
    (new.id, 'expense', '购物', true), (new.id, 'expense', '居住', true),
    (new.id, 'expense', '娱乐', true), (new.id, 'expense', '医疗', true),
    (new.id, 'expense', '学习', true), (new.id, 'expense', '其他', true),
    (new.id, 'income', '工资', true), (new.id, 'income', '奖金', true),
    (new.id, 'income', '兼职', true), (new.id, 'income', '理财', true),
    (new.id, 'income', '礼物', true), (new.id, 'income', '其他', true);
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
create policy "users manage own categories" on public.categories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users manage own transactions" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users read own profile" on public.profiles for select using (auth.uid() = id);
```

```swift
enum TransactionType: String, Codable { case income, expense }

@Model final class LedgerTransaction {
    @Attribute(.unique) var id: UUID
    var typeRawValue: String
    var categoryID: UUID
    var amountCents: Int64
    var occurredOn: Date
    var note: String?
    var updatedAt: Date
    var isDeleted: Bool
    var type: TransactionType { TransactionType(rawValue: typeRawValue)! }
    var signedAmountCents: Int64 { type == .expense ? -amountCents : amountCents }
    init(type: TransactionType, categoryID: UUID, amountCents: Int64, occurredOn: Date, note: String? = nil) {
        id = UUID(); typeRawValue = type.rawValue; self.categoryID = categoryID; self.amountCents = amountCents
        self.occurredOn = occurredOn; self.note = note; updatedAt = .now; isDeleted = false
    }
}
```

- [ ] **Step 4: Run tests and apply migration to a development Supabase project**

Run the test command from Step 2. Expected: PASS. Run `supabase db push` only after the developer has created a development Supabase project and authenticated the CLI. Verify RLS using SQL Editor with two different test users: each must read zero rows owned by the other.

- [ ] **Step 5: Commit**

Commit: `git add supabase VibeWallet/Core/Persistence VibeWalletTests/LocalModelsTests.swift && git commit -m "feat: add secure ledger schema"`

### Task 3: Implement mandatory phone OTP and native Apple login

**Files:**
- Create: `VibeWallet/Core/Networking/SupabaseClient.swift`, `VibeWallet/Features/Auth/AuthService.swift`, `VibeWallet/Features/Auth/AuthViewModel.swift`, `VibeWallet/Features/Auth/AuthView.swift`.
- Modify: `VibeWallet/VibeWalletApp.swift`.
- Test: `VibeWalletTests/AuthViewModelTests.swift`.

**Interfaces:**
- Consumes `AppConfiguration` and `SupabaseClient`.
- Produces `AuthServiceProtocol`, `AuthViewModel.sessionState`, and `AppShellView` routing only after an active session.

- [ ] **Step 1: Write failing auth-view-model tests**

```swift
func testPhoneMustUseE164FormatBeforeSendingOTP() async {
    let model = AuthViewModel(service: FakeAuthService())
    model.phone = "13800138000"
    await model.sendCode()
    XCTAssertEqual(model.errorMessage, "请输入带国家区号的手机号")
}
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/AuthViewModelTests`  
Expected: FAIL because `AuthViewModel` is undefined.

- [ ] **Step 3: Implement the auth boundary and UI state**

```swift
protocol AuthServiceProtocol {
    func sendOTP(to phone: String) async throws
    func verifyOTP(phone: String, code: String) async throws
    func signInWithApple(idToken: String, nonce: String) async throws
    func currentSession() async -> Bool
    func signOut() async throws
}

@MainActor final class AuthViewModel: ObservableObject {
    @Published var phone = ""
    @Published var code = ""
    @Published var errorMessage: String?
    private let service: AuthServiceProtocol
    init(service: AuthServiceProtocol) { self.service = service }
    func sendCode() async {
        guard phone.hasPrefix("+") else { errorMessage = "请输入带国家区号的手机号"; return }
        do { try await service.sendOTP(to: phone) } catch { errorMessage = "验证码发送失败，请稍后重试" }
    }
}
```

Use `SignInWithAppleButton` from `AuthenticationServices` and send the returned identity token plus nonce to the live service. Configure the Apple capability in Xcode and the Apple provider in the Supabase dashboard before testing on a physical device. Configure a production-capable SMS provider in Supabase Auth before enabling phone login. After the first native Apple authorization, persist the available name immediately; Apple only supplies it on the first authorization response. In Account settings, let a signed-in user attach a phone by OTP verification; if that phone is already bound to another user, show an account-conflict message and never merge ledgers automatically.

- [ ] **Step 4: Verify flows**

Run the test command from Step 2. Expected: PASS. On a physical device verify: valid OTP signs in, invalid/expired OTP yields a readable error, canceling Apple login leaves the user signed out, and relaunch restores a valid session.

- [ ] **Step 5: Commit**

Commit: `git add VibeWallet/Features/Auth VibeWallet/Core/Networking VibeWallet/VibeWalletApp.swift VibeWalletTests/AuthViewModelTests.swift && git commit -m "feat: add mandatory phone and Apple login"`

### Task 4: Add local-first mutation queue and authenticated app shell

**Files:**
- Create: `VibeWallet/Core/Sync/SyncEngine.swift`, `VibeWallet/Features/AppShell/AppShellView.swift`.
- Modify: `VibeWallet/VibeWalletApp.swift`, `VibeWallet/Core/Persistence/LocalModels.swift`.
- Test: `VibeWalletTests/SyncEngineTests.swift`.

**Interfaces:**
- Produces `SyncEngine.enqueue(_:)`, `SyncEngine.syncNow()` and an app shell reachable only for an authenticated session.

- [ ] **Step 1: Write a failing retry test**

```swift
func testFailedMutationRemainsQueuedUntilGatewaySucceeds() async throws {
    let gateway = FakeLedgerGateway(failNextWrite: true)
    let engine = SyncEngine(gateway: gateway)
    await engine.enqueue(.upsertTransaction(id: UUID()))
    await engine.syncNow()
    XCTAssertEqual(await engine.pendingCount, 1)
    await engine.syncNow()
    XCTAssertEqual(await engine.pendingCount, 0)
}

func testRemoteDeleteWinsOverAnOlderLocalEdit() {
    let merged = SyncEngine.merge(local: .updated(at: .now), remote: .deleted(at: .now.addingTimeInterval(1)))
    XCTAssertEqual(merged, .deleted)
}
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/SyncEngineTests`  
Expected: FAIL because `SyncEngine` is undefined.

- [ ] **Step 3: Implement queue semantics**

```swift
enum LedgerMutation: Codable, Equatable { case upsertTransaction(id: UUID), deleteTransaction(id: UUID) }
enum MergeOutcome: Equatable { case local, remote, deleted }
struct RemoteRecordState {
    let updatedAt: Date
    let isDeleted: Bool
    static func updated(at date: Date) -> Self { .init(updatedAt: date, isDeleted: false) }
    static func deleted(at date: Date) -> Self { .init(updatedAt: date, isDeleted: true) }
}

actor SyncEngine {
    private(set) var pending: [LedgerMutation] = []
    private let gateway: LedgerGatewayProtocol
    init(gateway: LedgerGatewayProtocol) { self.gateway = gateway }
    var pendingCount: Int { pending.count }
    func enqueue(_ mutation: LedgerMutation) { pending.append(mutation) }
    func syncNow() async {
        while let next = pending.first {
            do { try await gateway.apply(next); pending.removeFirst() }
            catch { return }
        }
    }
    static func merge(local: RemoteRecordState, remote: RemoteRecordState) -> MergeOutcome {
        if remote.isDeleted { return .deleted }
        return remote.updatedAt > local.updatedAt ? .remote : .local
    }
}
```

Route the app root to `AuthView` if no session exists, otherwise `AppShellView`; do not expose a guest ledger route.

- [ ] **Step 4: Run tests and verify offline recovery**

Run the command from Step 2. Expected: PASS. Disable simulator networking, enqueue a test transaction, re-enable networking, trigger `syncNow()`, and verify the mutation reaches Supabase exactly once. Create a newer remote deletion and an older local edit for the same record; verify the deleted record does not reappear.

- [ ] **Step 5: Commit**

Commit: `git add VibeWallet/Core/Sync VibeWallet/Features/AppShell VibeWallet/VibeWalletApp.swift VibeWalletTests/SyncEngineTests.swift && git commit -m "feat: add offline sync foundation"`
