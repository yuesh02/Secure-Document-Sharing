# PrintShare

[Complete handbook](Project%20Documentation/PrintShare%20Handbook/START%20HERE.html) · **Start here** · [Run locally and present a demo](Project%20Documentation/RUN_AND_DEMO.md) · [Architecture and developer handbook](Project%20Documentation/DEVELOPER_GUIDE.md)

PrintShare lets a document owner authorize a specific shop workstation to print a bounded number of copies. The shop browser handles credentials and job metadata. The native Windows agent receives the signed printable payload.

## Local demonstration

Use Java 17, Maven, Node.js 22, MySQL and a Windows workstation with a registered print queue. Build the backend with `mvn package` in `i think project`. Follow the [local setup guide](i%20think%20project/docs/LOCAL.md) for the database, persistent encryption keys and frontend startup. Use the same backend and agent build.

1. Register user and shop accounts. As an administrator, verify the shop and enroll its printer. Use the five-minute code and follow the [Windows agent setup](Project%20Documentation/WINDOWS_RUNBOOK.md#5-demo-workstation-terminal-three). Start the agent before selecting the printer.
2. Upload a synthetic PDF in My Documents. Set the allowed copies and expiry. For a one-time advance authorization, choose **Preauthorize job**, then choose the shop, printer and copies.
3. Scan the QR or enter its token in the shop portal. Select the enrolled queue and copies. For manual authorization the owner reviews the request before dispatch.
4. Dispatch the approved job to the online agent. The owner can select **Show print receipts** in My Documents to check the released version, quota, printer status and server cleanup.
5. For an ambiguous delivery, review the job in the admin portal. Resolution records the decision. A replacement requires a new allowance from the owner.

## Reproducible checks

From the backend directory run `mvn package`. On a Windows test workstation with MySQL tools on PATH, Python requests, Microsoft Edge, frontend dependencies installed and Microsoft Print to PDF enabled, run `python tests/local_copy_quota.py --workflow`. The harness creates disposable databases and uses synthetic documents. It checks both SQL migration histories, concurrent copy consumption, virtual spool submission, receipt cleanup and the three role portals. Use `npm ci` and `npm run build` in the frontend directory to build the portal.

## Trust and operation

The copy limit measures releases made through PrintShare. Printer firmware, workstation administrators and physical copying remain outside that guarantee. Windows spool submission does not confirm physical output. Server cleanup removes application-managed material; separately delivered output remains under the recipient's control.

See the [implementation and verification record](Project%20Documentation/IMPLEMENTATION_STATUS.md) and [container setup](Project%20Documentation/DOCKER.md). Hardware printing and public HTTPS require separate target-environment acceptance.
