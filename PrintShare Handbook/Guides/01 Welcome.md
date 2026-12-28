# Your first hour with PrintShare

Imagine you need one copy of an application form. Sending the PDF to a shop gives someone a reusable file. With PrintShare, you give them a code. The shop asks to print. You decide what is allowed. A registered computer receives the printable job and sends it to Windows. You can check the result afterwards.

## Pick your starting point

| What you want | Where to begin | How to tell it worked |
|---|---|---|
| Understand the idea without installing anything | Read this page and **How the parts fit**. | You can explain why a shop needs both a login and an enrolled computer. |
| Present on the prepared laptop | **Run and demo**, part A, then **Presenter notes**. | Three separate dashboards and a ready printer. |
| Run on a new Windows PC | Extract the source archive first. Follow **Run and demo**, part B. | A new shop can sign in after approval and the printer appears. |
| Change something | **First code change** and **Trace a print**. | A local edit appears on screen and lint and build pass. |
| Maintain the system | **Developer handbook**, **Code index** and **Troubleshooting**. | You can find the code, test and storage record for one operation. |

## Open the right folder

- **On the original laptop** use the project folder containing README.md, tools, i think project and printshare frontend. Do not start a second copy of the database.
- **On another PC** open the handbook folder. Right-click **PrintShare-source.zip** → Extract All. Choose a short path such as `C:\Projects`. Open the extracted **PrintShare** folder. This is the project root. It contains source code, installation scripts and tests, without the original laptop's accounts or data. If you already have the repository, use that instead.
- **To follow the commands** open this root in File Explorer. Click the address bar, type `powershell` and press Enter. Each new terminal needs to start in the same root. Run `Get-Location` to see where you are and `Get-ChildItem -Name` to check the folder names.
- **To read or edit** use File → Open Folder in your editor. A .md file is ordinary text with headings. The HTML handbook opens in a browser without installing a reader. Ctrl+F finds words. Ctrl+P lets you save a PDF of the handbook.

## The four people and programs in the story

| Actor | What they do | What they should never need |
|---|---|---|
| Customer | Select a PDF, choose limits, authorize and read the receipt. | A printer driver on the customer's device. |
| Shop operator | Enter the code, propose settings and send an approved request. | The original PDF in the shop browser. |
| Administrator | Approve shops, manage devices and investigate uncertain outcomes. | Customer passwords or a copy of the document. |
| Windows agent | Report which queue is ready, collect the authorized release and report submission. | A shop employee opening a PDF viewer. |

The first three use the same website. Their accounts determine what they see. The agent is a background program. The optional virtual printer display is a local teaching aid. Closing the display does not stop the agent.

## Try a small example before reading the code

Open **Examples → Practice form.html** in a browser. Press Ctrl+P and choose Save as PDF. Save the file outside the project. Imagine allowing two copies for 15 minutes. If the shop is approved for two copies and the workstation collects them together, zero remain. A scan of the QR cannot create another allowance. If only one is released, the unused allowance can keep the policy open. For a fast deletion demonstration start with one copy.

**What is private?** The server can decrypt a document to prepare a release. The enrolled machine processes printable content. A permitted first-page preview exposes visible details. The system limits access by the shop operator and tracks software events. It cannot prevent someone photographing the paper.

## Words you will see

| Word | Plain meaning |
|---|---|
| Frontend / React | The screens and buttons in the browser. |
| Backend / Spring Boot | The Java program that checks permissions and makes decisions. |
| API | An agreed way for one program to ask another to do something. |
| Endpoint | A specific API address and action, such as POST /documents for upload. |
| Database / MySQL | Organized records of accounts, permissions, jobs and events. |
| SQL / migration | SQL is the database language. A migration is a numbered change to its structure. |
| Encryption / key | Scrambling content so it takes the right secret to recover it. |
| Token / QR | A private access credential and a way to represent it for scanning. |
| Agent / spooler | PrintShare's Windows worker and the Windows service that queues print work. |
| Port / localhost | A numbered entrance to a program on this computer. 127.0.0.1 means this computer. |
| Terminal / PowerShell | A window where you type commands. Keep it open when it runs a server. |
| Dependency / build | A library the project uses and the process that turns code into runnable files. |
| Branch / commit | A separate line of work and a saved checkpoint in Git. |

**First milestone** — explain what happens between the shop clicking Send and the owner seeing a receipt. If that is unclear, follow the numbered architecture walkthrough next.
