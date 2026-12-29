# PrintShare

PrintShare lets you send a print shop permission to print a PDF without sending the original file to the operator. You set the copy limit and expiry, then share a QR code or a short code.

The shop selects a registered printer and submits a request. You can approve it from your account or authorize a specific printer and settings in advance. A Windows agent sends the approved job to the printer.

The copy limit counts releases through PrintShare. A job marked **Sent to printer** has reached the Windows print queue. It doesn't confirm that a page came out or prevent someone from copying the printed sheet.

## Run on Windows

Install JDK 21, Maven 3.9, Node.js 22.12 or later in the 22.x series, and MySQL Server 8.4 or 9.x with the command-line client. Make sure the tools are on PATH and the MySQL service is running.

1. Double-click **Start PrintShare.cmd**. The first run downloads dependencies and asks for your local MySQL root password to create the `printshare` database and its application account.
2. Open [PrintShare](http://127.0.0.1:3000/login) if the browser doesn't open automatically.
3. Run **shortcuts/Login Details.cmd** to copy the initial password for `admin@secureprint.local`. Paste it into the sign-in form, then press Enter in the helper to clear the clipboard.
4. Register a customer and a print shop using separate email addresses. Sign in as the administrator and approve the shop under **Print shops**.

For later runs, use **Start PrintShare.cmd**. When jobs have finished, open **Stop PrintShare.cmd** and type `STOP`. MySQL stays running.

## Try a print

Enable **Microsoft Print to PDF** in Windows. In the admin account, open **Print shops → Active → Register printer** and enter that exact queue name. Run **shortcuts/Pair Printer.cmd** and enter the pairing code within five minutes. Run Start again and check that **Virtual Printer 1** appears online in the shop account.

Use separate browser profiles for the customer and shop. Upload a sample PDF, allow one copy and choose manual approval. Enter the code at the shop, submit the request, approve it as the customer and send it to the printer. Check **Print history** for the outcome and remaining copies.

For a physical printer, print a Windows test page first. The agent requires a trusted HTTPS endpoint for the same backend. Set `PRINTER_MODE=physical`, `PRINTER_NAME` and `PRINTER_API_URL` in the root `.env`, then register and pair the exact Windows queue name.

On this installation, `https://127.0.0.1:8443` forwards printer requests to the local API. Start PrintShare launches the HTTPS listener when the local certificate bundle is present. Keep `printer.p12`, `printer-pass.xml`, `printer.pem` and `printer.jks` in `backend/.local` private and together. Renew the certificate and update both trust files before it expires.

## Development

The React frontend runs on port 3000, the Spring Boot API on 8080 and MySQL on 3306. The [readiness check](http://127.0.0.1:8080/ready) returns HTTP 204 when the API is ready.

Start creates `.env` from `.env.example`. Windows protects the saved credentials and encryption keys under `backend/.local`. Keep that folder private. Back up the database, encrypted files and keys together before moving an installation.

Run `mvn verify` in `backend` and `npm run lint` followed by `npm run build` in `frontend`.
