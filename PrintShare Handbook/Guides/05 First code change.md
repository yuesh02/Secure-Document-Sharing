# Make your first code change

Use the fresh development setup in Run and demo, part B. Keep the original walkthrough available for demonstrations. The prepared laptop launcher uses a previously built Java archive. Editing Java source alone will not change that running archive.

## 1. Get a safe working copy

A Git clone includes history. The supplied ZIP is a snapshot without Git history. When using the extracted ZIP, keep a second untouched extraction for comparison and skip Git-only commands unless you initialize a repository yourself.

If working in an existing Git clone, open a PowerShell terminal at the project root.

~~~powershell
git status --short
git branch --show-current
~~~

If you see changed files you don't recognize, do the exercise in a separate copy. When working from a clean clone, create a branch.

~~~powershell
git switch -c codex/learn-dashboard
~~~

## 2. Edit one sentence

1. Start the development portal and API. Sign in as a customer. Go to Overview and find **Your print activity**.
2. Open `printshare frontend/src/pages/user/UserDashboard.jsx`. Use Ctrl+F to find the words `Track approvals`.
3. Find this component. It receives two pieces of text called properties.

~~~jsx
<Title title="Your print activity" detail="Track approvals, copy limits and deletion receipts." />
~~~

4. Change only the text inside the quotation marks after detail. For example, use `Check approvals, remaining copies and deletion receipts.` Save the file.
5. Look at the customer dashboard. Vite normally updates the browser automatically. If nothing changes, make sure your editor and the running frontend use the same checkout. Refresh once.
6. Open the shop dashboard. It should still have its own wording. Narrow the browser and check wrapping. Use Tab to check the first links. This edit should not change any permission, database row or print count.
7. Undo your sentence with Ctrl+Z in the editor and save, or keep it if this is your intended change. Never use a broad reset to undo one line.

## 3. Check your work

Open a separate terminal at the project root. Run one command at a time. If any fails, read the first error before continuing.

~~~powershell
Set-Location '.\printshare frontend'
npm.cmd run lint
npm.cmd run build
~~~

Lint checks the code against project rules. Build verifies that the browser application can be bundled. Neither proves permissions or printing. For a Git checkout, inspect only what you changed.

~~~powershell
Set-Location ..
git diff -- 'printshare frontend/src/pages/user/UserDashboard.jsx'
git diff --check
~~~

For a deliberate change you want to save, stage just that file and inspect it before committing.

~~~powershell
git add -- 'printshare frontend/src/pages/user/UserDashboard.jsx'
git diff --cached
git commit -m "Clarify customer dashboard instructions"
~~~

This saves locally. No push or deployment is needed for the exercise.

## 4. Read a backend test before changing Java

Open **CleanupServiceTest.java** using your editor's filename search. Compare a test with the method under test in **CleanupService.java**. Find what the test prepares, which action runs and which result is expected. From a fresh terminal at the project root run

~~~powershell
Set-Location '.\i think project'
mvn -B "-Dtest=CleanupServiceTest" test
~~~

Look for the test count, zero failures, zero errors and BUILD SUCCESS. If the build fails, open the first failing test report in target/surefire-reports. A successful test of one service does not cover the whole application.

For backend changes stop your development API and the agent after settling all jobs. Rebuild and restart both from the same checkout using part B. Test with a new synthetic document. Recheck role boundaries before relying on any change.

## 5. Choose a file by what you want to do

| You want to change | Start here | Also check |
|---|---|---|
| Fonts, colors or spacing | frontend src/index.css | Shared components at mobile width |
| A route or role landing page | src/App.jsx and context/AuthContext.jsx | Direct links and signed-out access |
| Upload form or policy inputs | pages/user/PrintSetup.jsx | Server validation and expiry tests |
| Scan or manual entry | pages/shop/ScanToken.jsx and QrScanner.jsx | Both codes must share the same budget |
| Job result wording | pages/shop/ShopApprovedJobs.jsx | Receipts and uncertainty wording |
| Admin decisions | pages/admin/DeliveryReview.jsx | DeviceJobs.reconcile and authorization |
| Accepted PDF content | DocumentService and PrintableDocument | Malformed, oversized and valid files |
| Copy enforcement | AccessPolicyRepository.consumePrint | Real MySQL race tests |
| Printer features | PrinterProfile and PrintSettings | Request validation, grant matching and actual driver support |
| A database field | New migration in db/common | Entity, queries, DTO, UI and existing rows |

**Stop before changing security rules just to make a test pass.** A rejected request may be the intended outcome. Write down the expected behavior first and add a test that would catch the mistake.
