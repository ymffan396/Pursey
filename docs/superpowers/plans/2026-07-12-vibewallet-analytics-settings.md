# VibeWallet Analytics and Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add month/year analytics, cross-year comparisons, settings, and safe account/sync states to the working ledger app.

**Architecture:** Analytics are deterministic projections computed from the authenticated user’s locally cached transactions. Swift Charts renders a restrained monochrome visual layer; repositories refresh data after local changes and sync completion so analytics and receipt totals are derived from the same records.

**Tech Stack:** SwiftUI, Swift Charts, SwiftData, XCTest, Supabase Swift.

## Global Constraints

- Provide month/year mode plus explicit year selection.
- Annual analytics must compare every month in the selected year and support comparison to the prior year.
- Charts use black/gray/white; `#1E5631` is positive state only.
- Show a meaningful empty state instead of fabricated charts when there are insufficient transactions.
- Keep category management and account settings behind the authenticated app shell.

---

## File Structure

- `VibeWallet/Features/Analytics/AnalyticsRepository.swift`: filtered transaction source.
- `VibeWallet/Features/Analytics/AnalyticsViewModel.swift`: month/year projections.
- `VibeWallet/Features/Analytics/AnalyticsView.swift`: monthly/annual switch and year control.
- `VibeWallet/Features/Analytics/AnnualComparisonChart.swift`: 12-month selected/prior-year comparison.
- `VibeWallet/Features/Settings/SettingsView.swift`: account, sync, categories, budget/import entry points.
- `VibeWallet/Features/Settings/SyncStatusView.swift`: clear pending/error/success state.
- `VibeWalletTests/AnalyticsViewModelTests.swift`.
- `VibeWalletTests/SettingsViewModelTests.swift`.

### Task 1: Implement monthly and annual analytics projections

**Files:**
- Create: `VibeWallet/Features/Analytics/AnalyticsRepository.swift`, `VibeWallet/Features/Analytics/AnalyticsViewModel.swift`.
- Test: `VibeWalletTests/AnalyticsViewModelTests.swift`.

**Interfaces:**
- Produces `MonthlyAnalytics`, `AnnualAnalytics`, `MonthlyPoint`, and `AnalyticsViewModel.load(mode:year:month:)`.

- [ ] **Step 1: Write failing annual aggregation test**

```swift
func testAnnualAnalyticsContainsTwelveMonthsAndPriorYearValues() {
    let model = AnalyticsViewModel(repository: FakeAnalyticsRepository.withJanuaryData())
    let annual = model.makeAnnual(year: 2026)
    XCTAssertEqual(annual.months.count, 12)
    XCTAssertEqual(annual.months[0].expenseCents, 5000)
    XCTAssertEqual(annual.months[0].priorYearExpenseCents, 3000)
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/AnalyticsViewModelTests`  
Expected: FAIL because `AnalyticsViewModel` is undefined.

- [ ] **Step 3: Implement deterministic projections**

```swift
struct MonthlyPoint: Identifiable { let month: Int; let incomeCents: Int64; let expenseCents: Int64; let priorYearExpenseCents: Int64; var id: Int { month } }
struct AnnualAnalytics { let year: Int; let incomeCents: Int64; let expenseCents: Int64; let months: [MonthlyPoint] }
func makeAnnual(year: Int) -> AnnualAnalytics {
    let current = repository.transactions(inYear: year)
    let prior = repository.transactions(inYear: year - 1)
    let months = (1...12).map { month in
        MonthlyPoint(month: month,
          incomeCents: current.filter { calendar.component(.month, from: $0.occurredOn) == month && $0.type == .income }.reduce(0) { $0 + $1.amountCents },
          expenseCents: current.filter { calendar.component(.month, from: $0.occurredOn) == month && $0.type == .expense }.reduce(0) { $0 + $1.amountCents },
          priorYearExpenseCents: prior.filter { calendar.component(.month, from: $0.occurredOn) == month && $0.type == .expense }.reduce(0) { $0 + $1.amountCents })
    }
    return AnnualAnalytics(year: year, incomeCents: months.reduce(0) { $0 + $1.incomeCents }, expenseCents: months.reduce(0) { $0 + $1.expenseCents }, months: months)
}
```

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. Add a test that an empty year returns 12 zero-value months and an explicit `hasData == false` state.  
Commit: `git add VibeWallet/Features/Analytics VibeWalletTests/AnalyticsViewModelTests.swift && git commit -m "feat: add monthly and annual analytics projections"`

### Task 2: Render the analytics screens and cross-year comparison

**Files:**
- Create: `VibeWallet/Features/Analytics/AnalyticsView.swift`, `VibeWallet/Features/Analytics/AnnualComparisonChart.swift`.
- Modify: `VibeWallet/Features/AppShell/AppShellView.swift`.
- Test: `VibeWalletTests/AnalyticsViewSnapshotTests.swift`.

**Interfaces:**
- Consumes `AnalyticsViewModel` projections.
- Produces a visible month/year segmented control and selected-year picker.

- [ ] **Step 1: Write failing rendering-state tests**

```swift
func testEmptyAnalyticsUsesGuidanceInsteadOfChart() {
    let state = AnalyticsScreenState(annual: .empty(year: 2026))
    XCTAssertEqual(state.emptyMessage, "再记录几笔，就能看到你的趋势")
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/AnalyticsViewSnapshotTests`  
Expected: FAIL because `AnalyticsScreenState` is undefined.

- [ ] **Step 3: Implement screen states and restrained Charts UI**

```swift
enum AnalyticsMode: String, CaseIterable { case month = "月", year = "年" }
struct AnalyticsScreenState { let annual: AnnualAnalytics; var emptyMessage: String? { annual.months.allSatisfy { $0.incomeCents == 0 && $0.expenseCents == 0 } ? "再记录几笔，就能看到你的趋势" : nil } }
```

In `AnalyticsView`, place the `月 / 年` picker above a year `Menu`. The month view shows summary, category share, daily trend, and month-over-month change. The year view shows annual summary, twelve-month income/expense bars, annual category ranking, and selected-year versus previous-year expense comparison. Use `Chart` marks tinted black and neutral gray; do not use a rainbow category palette.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. On simulator data for 2025 and 2026, select 2026 and verify January–December exist, previous-year series is visible, and an empty 2024 shows only guidance.  
Commit: `git add VibeWallet/Features/Analytics VibeWallet/Features/AppShell VibeWalletTests/AnalyticsViewSnapshotTests.swift && git commit -m "feat: render annual and cross-year analytics"`

### Task 3: Add settings, synchronization states, and account sign-out

**Files:**
- Create: `VibeWallet/Features/Settings/SettingsView.swift`, `VibeWallet/Features/Settings/SyncStatusView.swift`.
- Modify: `VibeWallet/Features/AppShell/AppShellView.swift`, `VibeWallet/Features/Auth/AuthService.swift`.
- Test: `VibeWalletTests/SettingsViewModelTests.swift`.

**Interfaces:**
- Consumes `SyncEngine.pendingCount`, `AuthServiceProtocol.signOut()`, `CategoryManagementView`.
- Produces settings sections for categories, budget/import entry rows, sync status and sign out.

- [ ] **Step 1: Write failing sync-status tests**

```swift
func testPendingSyncShowsQueuedMessage() {
    XCTAssertEqual(SyncStatusViewModel(pendingCount: 2, lastError: nil).message, "2 笔记录等待同步")
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `xcodebuild test -scheme VibeWallet -destination 'platform=iOS Simulator,name=iPhone 16' -only-testing:VibeWalletTests/SettingsViewModelTests`  
Expected: FAIL because `SyncStatusViewModel` is undefined.

- [ ] **Step 3: Implement settings states**

```swift
struct SyncStatusViewModel {
    let pendingCount: Int; let lastError: Error?
    var message: String {
        if pendingCount > 0 { return "\(pendingCount) 笔记录等待同步" }
        if lastError != nil { return "同步失败，将在网络恢复后重试" }
        return "已同步"
    }
}
```

Render sections for 分类管理, 预算, 账单导入, 同步状态 and 账号. Budget and import are clearly labelled entry points; do not pretend their future workflow is functional. Sign out must ask for confirmation, call `signOut()`, clear only the authenticated session token, retain unsynced local mutations, then return to the mandatory login screen.

- [ ] **Step 4: Verify and commit**

Run the command from Step 2. Expected: PASS. Verify pending status, offline failure message, successful sync message, sign-out confirmation, and that the app cannot access ledger tabs after sign out.  
Commit: `git add VibeWallet/Features/Settings VibeWallet/Features/AppShell VibeWallet/Features/Auth VibeWalletTests/SettingsViewModelTests.swift && git commit -m "feat: add settings and sync status"`
