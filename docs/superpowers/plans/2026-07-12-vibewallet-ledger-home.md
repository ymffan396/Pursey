# VibeWallet Ledger and Monthly Receipt Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver categorized income/expense entry, user-managed categories, and the authenticated monthly receipt homepage.

**Architecture:** Ledger repositories update SwiftData immediately, enqueue a remote mutation, and publish date-grouped monthly projections to SwiftUI. The homepage is a single continuous receipt card, not a list of daily cards or a recent-transactions feed.

**Tech Stack:** SwiftUI, SwiftData, XCTest, Supabase Swift, Foundation Calendar APIs.

## Global Constraints

- A transaction has no account, payment method or card field.
- Required entry order is type, category, amount, date, optional note; default type is expense and default date is today.
- Category names are 1–24 characters; money is positive integer cents.
- The homepage shows only month income, month expense, month balance and the continuous monthly receipt.
- Follow the confirmed black/white/warm-gray design tokens.

---

## File Structure

- `VibeWallet/Features/Ledger/LedgerRepository.swift`: local CRUD and mutation enqueue boundary.
- `VibeWallet/Features/Ledger/TransactionEditorViewModel.swift`: field validation and save actions.
- `VibeWallet/Features/Ledger/TransactionEditorView.swift`: type, category, amount, date and note form.
- `VibeWallet/Features/Home/MonthlyLedgerViewModel.swift`: month totals and date grouping.
- `VibeWallet/Features/Home/MonthlyLedgerView.swift`: month header, overview and one receipt card.
- `VibeWallet/Features/Home/ReceiptCardView.swift`: continuous receipt/date-section presentation.
- `VibeWallet/Features/Categories/CategoryRepository.swift`: category lifecycle constraints.
- `VibeWallet/Features/Categories/CategoryManagementView.swift`: custom category UI.
- `VibeWalletTests/TransactionEditorViewModelTests.swift`, `VibeWalletTests/MonthlyLedgerViewModelTests.swift`, `VibeWalletTests/CategoryRepositoryTests.swift`.

### Task 1: Implement category lifecycle rules

**Files:**
- Create: `VibeWallet/Features/Categories/CategoryRepository.swift`, `VibeWallet/Features/Categories/CategoryManagementView.swift`.
- Test: `VibeWalletTests/CategoryRepositoryTests.swift`.

**Interfaces:**
- Produces `CategoryRepository.createCustom(type:name:)`, `rename(id:name:)`, and `retire(id:migrateTo:)`.

- [ ] **Step 1: Write failing lifecycle tests**

```swift
func testUsedCustomCategoryIsRetiredInsteadOfDeleted() throws {
    let repository = CategoryRepository(store: InMemoryCategoryStore())
    let category = try repository.createCustom(type: .expense, name: "宠物")
    try repository.markUsed(category.id)
    try repository.retire(id: category.id, migrateTo: nil)
    XCTAssertTrue(try repository.category(id: category.id).isActive == false)
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/CategoryRepositoryTests`  
Expected: FAIL because `CategoryRepository` is undefined.

- [ ] **Step 3: Implement category APIs**

```swift
enum CategoryError: LocalizedError { case invalidName, builtinCannotBeRemoved, usedCategoryNeedsRetirement }
func createCustom(type: TransactionType, name: String) throws -> LedgerCategory {
    let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
    guard (1...24).contains(trimmed.count) else { throw CategoryError.invalidName }
    return store.insert(type: type, name: trimmed, isBuiltin: false)
}
func retire(id: UUID, migrateTo replacementID: UUID?) throws {
    let category = try category(id: id)
    guard !category.isBuiltin else { throw CategoryError.builtinCannotBeRemoved }
    try store.migrateTransactions(from: id, to: replacementID)
    try store.setActive(id: id, active: false)
}
```

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. Manually verify inactive categories disappear from the editor but remain visible in old transactions.  
Commit: `git add VibeWallet/Features/Categories VibeWalletTests/CategoryRepositoryTests.swift && git commit -m "feat: manage custom ledger categories"`

### Task 2: Build validated income/expense entry

**Files:**
- Create: `VibeWallet/Features/Ledger/LedgerRepository.swift`, `VibeWallet/Features/Ledger/TransactionEditorViewModel.swift`, `VibeWallet/Features/Ledger/TransactionEditorView.swift`.
- Test: `VibeWalletTests/TransactionEditorViewModelTests.swift`.

**Interfaces:**
- Consumes `CategoryRepository` and `SyncEngine`.
- Produces `TransactionEditorViewModel.save()` and a persisted `LedgerTransaction`.

- [ ] **Step 1: Write failing editor tests**

```swift
func testSaveRejectsZeroAmount() async {
    let model = TransactionEditorViewModel(repository: FakeLedgerRepository())
    model.amountText = "0"
    await model.save()
    XCTAssertEqual(model.validationMessage, "金额必须大于 0")
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/TransactionEditorViewModelTests`  
Expected: FAIL because `TransactionEditorViewModel` is undefined.

- [ ] **Step 3: Implement editor model and repository call**

```swift
@MainActor final class TransactionEditorViewModel: ObservableObject {
    @Published var type: TransactionType = .expense
    @Published var categoryID: UUID?
    @Published var amountText = ""
    @Published var occurredOn = Date()
    @Published var note = ""
    @Published var validationMessage: String?
    private let repository: LedgerRepositoryProtocol
    init(repository: LedgerRepositoryProtocol) { self.repository = repository }
    func save() async {
        guard let categoryID else { validationMessage = "请选择分类"; return }
        let normalized = amountText.replacingOccurrences(of: ",", with: "")
        guard let decimal = Decimal(string: normalized), decimal > 0 else { validationMessage = "金额必须大于 0"; return }
        let cents = NSDecimalNumber(decimal: decimal * 100).int64Value
        await repository.insert(type: type, categoryID: categoryID, amountCents: cents, occurredOn: occurredOn, note: note.nilIfBlank)
    }
}
```

Build the UI in this exact order: segmented income/expense selector, active categories for the selected type, amount field with decimal keyboard, date picker defaulting to today, optional note, black 54px `保存` pill.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. Manually add income and expense, edit both, delete one, and verify no account selector is present.  
Commit: `git add VibeWallet/Features/Ledger VibeWalletTests/TransactionEditorViewModelTests.swift && git commit -m "feat: add categorized transaction entry"`

### Task 3: Build the monthly overview and continuous receipt

**Files:**
- Create: `VibeWallet/Features/Home/MonthlyLedgerViewModel.swift`, `VibeWallet/Features/Home/MonthlyLedgerView.swift`, `VibeWallet/Features/Home/ReceiptCardView.swift`.
- Modify: `VibeWallet/Features/AppShell/AppShellView.swift`.
- Test: `VibeWalletTests/MonthlyLedgerViewModelTests.swift`.

**Interfaces:**
- Consumes `LedgerRepository.monthTransactions(containing:)`.
- Produces `MonthlySummary` and `[ReceiptDay]` where a `ReceiptDay` owns one day’s transactions and income/expense subtotals.

- [ ] **Step 1: Write failing grouping test**

```swift
func testReceiptGroupsTransactionsByDayAndCalculatesBothSubtotals() {
    let items = [expense(cents: 1000, day: 12), income(cents: 3000, day: 12)]
    let receipt = MonthlyLedgerViewModel.makeReceipt(items, calendar: .current)
    XCTAssertEqual(receipt.count, 1)
    XCTAssertEqual(receipt[0].expenseCents, 1000)
    XCTAssertEqual(receipt[0].incomeCents, 3000)
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/MonthlyLedgerViewModelTests`  
Expected: FAIL because `MonthlyLedgerViewModel` is undefined.

- [ ] **Step 3: Implement projections and UI**

```swift
struct MonthlySummary: Equatable { let incomeCents: Int64; let expenseCents: Int64; var balanceCents: Int64 { incomeCents - expenseCents } }
struct ReceiptDay: Identifiable { let id: Date; let items: [LedgerTransaction]; let incomeCents: Int64; let expenseCents: Int64 }
static func makeReceipt(_ items: [LedgerTransaction], calendar: Calendar) -> [ReceiptDay] {
    Dictionary(grouping: items, by: { calendar.startOfDay(for: $0.occurredOn) })
        .map { day, values in ReceiptDay(id: day, items: values, incomeCents: values.filter { $0.type == .income }.reduce(0) { $0 + $1.amountCents }, expenseCents: values.filter { $0.type == .expense }.reduce(0) { $0 + $1.amountCents }) }
        .sorted { $0.id > $1.id }
}
```

Render the current month title, one white overview card with income/expense/balance, and one white receipt card containing all `ReceiptDay` sections. Do not add a “today” summary or a separate recent-three list. Place the black 56px add FAB 24px from the lower-right safe area.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. In the simulator seed three dates and verify the screen has one receipt card, multiple date sections, daily income/expense subtotals, and correct monthly totals.  
Commit: `git add VibeWallet/Features/Home VibeWallet/Features/AppShell VibeWalletTests/MonthlyLedgerViewModelTests.swift && git commit -m "feat: add monthly ledger receipt home"`
