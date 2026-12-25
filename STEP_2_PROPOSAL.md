# PrintShare cleanup proposal

Awaiting approval. None of these removals has been performed.

## Proposed removals

|Item|Why and what stays|
|---|---|
|EditController.java, PublicAccessController.java and their shop edit, view and download handlers|They have no active controller registration. Remove dead methods and their exclusive DTOs and PDF overlay helpers. Keep a regression check that shops cannot fetch document bytes.|
|Legacy edit submission and approval code|New print policies do not permit editing. Keep handling needed to read historical records, reject unsupported actions and preserve existing versions. Move owner version listing and content out of EditService before retiring it.|
|Placeholder.jsx and DashboardHome.jsx|No active route imports these components. The three real dashboards remain.|
|Duplicate shop history route and menu item|Both pages render ShopRequests. Redirect the dashboard link to the single filterable request list.|
|User upload, policies and QR redirect aliases|All three lead to the same documents page. Dropping them ends support for these old bookmarks. Keep the real documents page and role redirects.|
|Outer Git link at printshare frontend/secure-print|The working folder contains only .git, but the nested repository has 43 indexed files. Remove only the outer index entry and ignore this path. Preserve the nested repository and its history.|
|Local .github/modernize outputs in the root and backend|Tool-generated upgrade hooks are outside the application. Preserve the root verification workflow. The nested backend workflow duplicates the Maven job and is outside the root workflow discovery path.|
|Unused direct dependencies|No source use found for qrcode.react, spring-security-test or the two Testcontainers dependencies. Keep html5-qrcode for camera scanning and server-side QR generation. Verify with a fresh dependency install, builds and the full workflow.|

## Items to keep

- Keep paper-evidence, all applied SQL migrations, historic schema fields and access to existing data. Do not delete stored customer documents as part of code cleanup.
- Keep the current version identity, content digest, DocumentVersion storage and owner preview endpoints. Authorization, delivery and cleanup depend on them.
- Keep the converter for now. DocumentService and PrintableDocument use it for DOCX, including previously uploaded files. Disabling new non-PDF uploads and removing support for existing documents are separate decisions. Existing data formats are NOT VERIFIED.
- Keep verification and password reset. Login links and account security code actively use them. External email delivery is NOT VERIFIED.
- Keep deployment files and the root CI workflow. They are separate from the demo UI and support the stated deployment goal. Cloud operation is NOT VERIFIED.

## Verification after approval

Rebuild the API and frontend, run Maven tests and lint, run the disposable MySQL workflow, printer restart and backup recovery tests, then commit the approved changes. Show one redesigned screen before changing the other screens.
