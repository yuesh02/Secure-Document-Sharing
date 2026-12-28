# How the parts fit

## One website, one server, one enrolled computer

~~~text
  CUSTOMER          SHOP OPERATOR          ADMINISTRATOR
  sets limits       sends request          approves shop
       |                  |                       |
       +-------- React website in browser --------+
                          |
                   API calls and replies
                          |
             Spring Boot application
               |        |         |
               |        |         +---- Encrypted file folder
               |        +-------------- MySQL records
               +----------------------- Key provider

  Windows agent ---- asks the same server for a job
         |     <---- signed printable release for that device
         v
  Windows queue ---- virtual test printer or physical printer
         |
  Agent reports the outcome to Spring Boot.
~~~

**Read from the top.** Customers, shops and administrators can be on different computers. During the demonstration they use separate browser profiles on one PC. The server is the central decision maker. The Windows worker contacts it directly. The shop's browser never has to forward a PDF to a printer.

**Why keep everything in one backend?** Approvals, counters and device jobs depend on one another. A single application can coordinate these writes using a MySQL transaction. The separate agent exists because Windows knows about local printer drivers and queues. A second web service would add operational work without solving that hardware problem.

## Follow the data

| Step | What moves | What stays behind |
|---|---|---|
| 1. Upload | Customer sends a PDF to the server. | Server writes encrypted content and stores a protected document key separately. |
| 2. Share | Customer gives the shop a manual code or shows a QR. | The server keeps the expiry and copy counter. |
| 3. Ask | Shop sends code, chosen device, copies and settings. | Server records which document version and settings the request refers to. |
| 4. Decide | Owner approves or rejects, or an exact advance agreement matches. | A decision is recorded. Approval alone uses no copies. |
| 5. Dispatch | Shop sends a request ID and device choice. | A time-limited job waits for that workstation. |
| 6. Collect | The agent asks for work. The server checks again, charges copies and prepares the release. | A claim prevents the same job from being collected twice. |
| 7. Submit | Agent sends work to Windows and reports the outcome. | The owner sees whether submission was confirmed. |
| 8. Close | Server stops further access and performs eligible cleanup. | Receipt and audit metadata can remain after content deletion. |

## How the database records connect

~~~text
Owner account
  +-- Document --------- Wrapped document key
        +-- Version ---- Encrypted file location
        +-- Policy ----- Optional exact grant to one device
              +-- Shop request ---- Delivery job ---- Device
                       |                                |
                       +------ Shop account ------------+
Audit events describe important actions across these records.
~~~

Read a line as “this record points to or belongs with that one.” A document can have multiple historical versions. An approved request identifies the relevant version. The physical encrypted file is outside the database. A path is a reference, not the contents. The exact table names are in the developer handbook.

## Three different questions

1. **Is access valid?** Check time, revocation and remaining copies. The answer can change between approval and claim.
2. **What happened to delivery?** Queued means waiting. Claimed means the agent has taken the job. Spooled means Windows accepted it. Unknown means the system cannot establish a safe answer.
3. **Has cleanup finished?** Access can be closed while file deletion is still pending. Outstanding deliveries may delay deletion. Older retained uploads follow their own policy.

## Why the numbers matter

Suppose two operators both request the final copy. A weak implementation reads “one remaining” twice, then accepts twice. PrintShare asks MySQL to increase the counter only if the requested number still fits. The second competing operation cannot use the same last copy. This is why the important test uses a real MySQL database.

If power fails just after Windows accepts a job, the server may miss the acknowledgement. Restoring the copy allowance immediately could allow a second print. Review the Windows evidence before deciding. A successful demo should show the difference between a permission, a delivery and a receipt.

## What the optional display does

The local presentation page reads a restricted set of job metadata from the dedicated walkthrough database using a read-only SQL transaction. It does not participate in authorization or submit work. The paper animation illustrates a recorded sequence. The display has no browser sign-in and belongs only on the isolated demonstration machine.
