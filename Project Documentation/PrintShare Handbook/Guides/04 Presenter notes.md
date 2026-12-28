# Presenter notes

## Before sharing your screen

- Prepare a PDF from Examples/Practice form.html. Use fictional information throughout.
- Sign in privately in separate browser profiles. Close the password window. Hide notifications and the clipboard history.
- Open the user dashboard, shop job list and administrator shop list. On the prepared machine also open the local virtual printer display. Check printer readiness.
- Start with one copy, defaults, all pages and 15 minutes. Leave preview off. Keep the display visible next to the shop.
- If you cannot start the services, use the included screenshot and label it as a previous run. Never present an animation as proof of physical printing.

## A short script you can actually say

| Time | Action | Suggested explanation |
|---|---|---|
| 0:00 | Show the synthetic form. | “Normally I would send the shop my file. Here I want to give permission for one specific print.” |
| 0:30 | Admin → Print shops | “We approve the shop and separately enroll its workstation. A password alone cannot collect a print job.” |
| 1:00 | Customer → New print | “I upload once, set one copy and an expiry, and choose to review the request.” |
| 2:00 | Show the code and enter it in the shop. | “The QR and typed code unlock the same allowance. The operator can ask to print without receiving a download.” |
| 3:00 | Approve as the customer. | “I check the actual printer, copy count and settings before I agree.” |
| 3:45 | Shop → Print jobs → Send to printer | “The enrolled Windows worker collects the job. Watch the job number change.” |
| 4:15 | Show the virtual queue. | “Windows accepted this test job. This paper illustration explains the handoff. No physical paper was produced.” |
| 5:00 | Owner → Overview and Activity | “The copy is spent. The receipt tells us separately when deletion finishes.” |
| 5:45 | Try the original code again. | “The same code cannot provide another copy once its allowance is exhausted.” |

If time permits, repeat with **Approve in advance**. Choose the exact shop, device and settings. Explain why changing the settings should require a new decision. The complete click sequence is in Run and demo.

## Questions a reviewer might ask

**Why not simply password-protect a PDF?** Once the operator has a reusable file and its password, the application cannot count future prints. This design moves release to a registered computer and counts authorized copies at that boundary.

**Can the shop see anything?** It sees job information. If the customer explicitly permits a first-page preview for the chosen shop, visible information can be captured. The enrolled agent and Windows process printable content.

**Does deletion erase everything everywhere?** The receipt concerns application-managed cleanup. The customer's original, backups, device queues and any paper have separate lifecycles.

**What does encryption protect?** The stored file is encrypted. The server needs the correct wrapping key to recover the individual document key. This is not end-to-end encryption between customer and printer.

**What if the internet fails?** A waiting job can expire. A job that may have reached Windows is reviewed. Replaying the teaching animation never reprints a job.

**What remains to prove?** Physical output and device-specific settings need the target printer. Real mail delivery, reboot under the installed Windows service and an external HTTPS environment need separate tests.
