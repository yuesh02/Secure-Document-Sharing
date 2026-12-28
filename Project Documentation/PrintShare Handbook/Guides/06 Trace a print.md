# Trace a print from click to receipt

Open the project root in an editor. Use Ctrl+P in VS Code to find a file by name and Ctrl+Shift+F to find a method across files. The names below are search terms in the source snapshot.

## A. Upload and permission

1. **PrintSetup.jsx** builds a multipart request for `POST /documents`. The file is sent separately from the later policy settings. A retry key identifies one logical upload.
2. **DocumentController.upload** gets the owner from the authenticated session. Accepting an owner ID from a form would let someone claim another account's identity.
3. **RetryService.upload** compares the actor, key and request fingerprint. A repeat can return the same result. Reusing a key for different input is a conflict.
4. **DocumentService.upload** locks the owner's upload record, checks storage and validates input. **CryptoService** generates a 256-bit AES document key and uses authenticated encryption. **FileStorageService** manages encrypted bytes. The wrapped key is separate.
5. Back in **PrintSetup.jsx**, search for `/policy` and `/exact-grant`. The first creates limits. The second binds advance permission. A crash between upload and policy creation explains the separate abandoned-upload cleanup rule.

## B. Shop request and decision

In **RequestService.create**, read from top to bottom. It resolves the supplied code, requires a PRINT action, checks the policy and remaining allowance, rejects another pending request from the same shop, and finds the registered printer. It checks printer support and binds the operation to the active version and a digest of its encrypted content.

Search for `redeemGrant`. An exact match can become approved immediately. Otherwise the owner must decide through **PendingApprovals.jsx** and the server's approver checks. A different version, setting or device must never silently inherit the original authorization.

Settings travel in a compact form. `DEFAULT/DEFAULT/DEFAULT/ALL` means printer defaults for color, sides and paper, then all pages. `MONO/DUPLEX/A4/1-3` means black and white, both sides, A4 and pages 1 through 3. The latter is an example only. The queue must support it and the document must have at least three pages.

## C. Press Send to printer

The exact frontend call in **ShopApprovedJobs.jsx** is

~~~js
const { data } = await api.post("/requests/" + job.id + "/dispatch", { device: job.device });
~~~

- `api` is the shared HTTP client. `post` asks the server to perform an action.
- The request ID selects the approved request. The body identifies the device. There is no printable PDF in this call.
- `await` pauses this function until the reply arrives. The returned job ID lets the screen track delivery. At this point Windows may still know nothing about the job.

**DeviceController.dispatch** passes the authenticated shop, request ID and device to **DeviceJobs.queue**. Follow its SQL to see the checks and queue deadline. Later **PrintAgent** contacts `/agent/claim`, using its own credential. **DeviceJobs.claim** locks an eligible job and calls **AccessService.release**.

## D. Where a copy is actually spent

Search **AccessService.java** for `claimApproved` followed by `consumePrint`. The former guards the request. The latter guards the policy. Open **AccessPolicyRepository.java**. The database update checks that the policy is active and enough copies remain. It increments by the requested quantity. When the budget is exhausted, the credential fields are cleared.

| Example | Before claim | Requested | Result |
|---|---|---|---|
| First job | 2 remaining | 1 | 1 remains |
| Second job using the other code | 1 remaining | 1 | 0 remain |
| Another attempt | 0 remaining | 1 | Denied |
| Separate fresh policy | 2 remaining | 2 | 0 remain in one release |

The release path decrypts authorized content and applies the watermark. **JobSignature** covers the release so the enrolled agent can check it. A signature is not a substitute for HTTPS.

## E. When the agent restarts

Read **PrintAgent.java** around `agent.lock`, `.pending` and `.submitted`. The local journal remembers work across interruptions. On startup the worker reports outstanding results according to the available evidence. Retrying a result message is different from submitting the same document to the printer again. Never delete that journal to clear an error.

**DeviceJobs.finish** records the reported outcome. **ExactPrintController.receipts** combines release and cleanup records. Read the checks for the document deletion flag, missing key and outstanding blob deletion together. A missing blob alone cannot establish a successful print.

## F. Watch this happen without modifying code

Use synthetic content only. In the browser press F12 → Network → Fetch/XHR. Clear the list, submit one operation and inspect the method, path and status. Look for the upload, policy, request and dispatch in the corresponding profiles. The agent claim happens outside the shop browser. Keep credentials, response bodies and authorization headers off the projector. Do not share exported network logs.

A good debugging note records the role, page, operation, approximate time, expected result and actual status. Do not attach the customer PDF, private code, token or password.
