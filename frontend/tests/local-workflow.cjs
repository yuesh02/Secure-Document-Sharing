const { shot, visit } = require("./browser-helpers.cjs");
const { chromium } = require("playwright-core");
const { randomUUID, randomBytes } = require("node:crypto");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const base = process.env.SECURE_PRINT_API_URL || "http://127.0.0.1:8080";
    const portal = process.env.TEST_PORTAL || "http://localhost:3000";
    const id = randomUUID(),
      password = randomBytes(24).toString("hex");
    async function api(path, body, token) {
      const res = await fetch(base + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw Error(path + " " + res.status);
      return res.status === 204 ? null : res.text().then((t) => (t ? JSON.parse(t) : null));
    }
    const email = "shop-" + id + "@example.test",
      owner = "owner-" + id + "@example.test";
    async function register(email, role) {
      const page = await browser.newPage();
      await page.goto(portal + "/register");
      await page
        .getByPlaceholder("Enter your full name")
        .fill(role === "PRINT_SHOP" ? "Campus Copy Centre" : "Asha Rao");
      await page.getByPlaceholder("Enter your email").fill(email);
      await page.getByPlaceholder("Minimum 8 characters").fill(password);
      await page.locator("select").selectOption(role);
      const signup = page.waitForResponse((r) => r.url().endsWith("/auth/signup"));
      await page.locator("button[type=submit]").click();
      const registered = await (await signup).json();
      await page.waitForURL("**/login");
      await page.close();
      return registered.id;
    }
    if (process.env.PRINTSHARE_DISPOSABLE === "1" && process.env.PRINTSHARE_SCREENSHOTS) {
      const visitor = await browser.newPage();
      for (const route of ["login", "register", "account/reset", "account/verify", "privacy", "terms"])
        await visit(visitor, portal + "/" + route, route.replace("/", "-"));
      await visitor.close();
    }
    const shopId = await register(email, "PRINT_SHOP");
    await register(owner, "USER");
    async function login(email, pw) {
      const page = await browser.newPage();
      page.on("dialog", (d) => d.accept());
      await page.goto(portal + "/login");
      await page.locator("input[type=email]").fill(email);
      await page.locator("input[type=password]").fill(pw);
      await page.getByRole("button", { name: "Sign In", exact: true }).click();
      await page.waitForURL("**/dashboard");
      return page;
    }
    const admin = await login("admin@secureprint.local", process.env.LOCAL_VERIFY_ADMIN);
    await admin.goto(portal + "/admin/print-shops");
    const row = admin.getByRole("row").filter({ hasText: email });
    await row.waitFor();
    await shot(admin, "admin-shops");
    await row.getByTitle("Approve").click();
    await admin.getByRole("dialog").getByRole("button", { name: "Approve shop" }).click();
    await row.waitFor({ state: "detached" });
    if (process.env.PRINTSHARE_DISPOSABLE === "1") {
      await admin.getByRole("combobox", { name: "Status" }).selectOption("ACTIVE");
      await row.getByRole("button", { name: "Register printer" }).click();
      await shot(admin, "admin-enrollment");
      await admin.keyboard.press("Escape");
      await admin.getByRole("button", { name: "Revoke device" }).click();
      await shot(admin, "admin-revoke");
      await admin.keyboard.press("Escape");
      await admin.getByRole("button", { name: "Account menu" }).focus();
      await admin.keyboard.press("Enter");
      await admin.getByRole("dialog").waitFor();
      await admin.keyboard.press("Escape");
      await admin.getByRole("dialog").waitFor({ state: "hidden" });
      console.log("Keyboard menu and device dialogs passed.");
    }
    console.log("Administrator approved registered shop in browser");
    const adminSession = await admin.evaluate(() =>
      JSON.parse(sessionStorage.getItem("securePrintSession")),
    );
    const enrollment = await api(
      "/admin/print-devices",
      { shopId, printer: "Microsoft Print to PDF" },
      adminSession.token,
    );
    if (enrollment.secret || !enrollment.code) throw Error("Admin must only receive a pairing code");
    const device = await api("/agent/pair", {code: enrollment.code, printer: "Microsoft Print to PDF"});
    const report = (mode = "--report-only") => require("node:child_process").execFileSync("java", [
      "-Dloader.main=com.secureprint.agent.PrintAgent", "-cp", process.env.PRINTSHARE_TEST_JAR,
      "org.springframework.boot.loader.launch.PropertiesLauncher", "Microsoft Print to PDF", mode,
    ], { env: {...process.env, SECURE_PRINT_DEVICE_SECRET: device.secret}, timeout: 90000 });
    report();
    const shop = await login(email, password),
      user = await login(owner, password);
    const session = await user.evaluate(() => JSON.parse(sessionStorage.getItem("securePrintSession")));
    const cookie = (await user.context().cookies()).find((c) => c.name === "secure_print_refresh");
    if (!cookie?.httpOnly || session.refreshToken) throw Error("Refresh credential exposed to page");
    const refresh = () =>
      fetch(base + "/auth/refresh", {
        method: "POST",
        headers: { "X-Session-Request": "1", Cookie: cookie.name + "=" + cookie.value },
      });
    if (!(await refresh()).ok || (await refresh()).status !== 401)
      throw Error("Refresh rotation failed");
    await user.goto(portal + "/user/documents");
    await user.getByRole("button", { name: "New print" }).click();
    await shot(user, "user-upload");
    await user
      .locator("input[type=file]")
      .setInputFiles({
        name: "Campus study.pdf",
        mimeType: "application/pdf",
        buffer: require("node:fs").readFileSync(process.env.TEST_PDF),
      });
    await user.getByRole("button", { name: "Upload & Continue" }).click();
    await user.getByLabel("Code expires in").fill("15");
    await user.getByRole("button", {name:"Preview document"}).click();
    const preview = user.getByAltText("Watermarked document preview");
    await preview.evaluate(img => img.decode());
    await user.getByRole("button", {name:"Next",exact:true}).click();
    await user.getByText("Page 2 of 2").waitFor();
    await user.getByLabel("Zoom in").click();
    await user.getByText("125%", {exact:true}).waitFor();
    await user.getByRole("button",{name:"Toggle fullscreen"}).click();
    await user.waitForFunction(()=>!!document.fullscreenElement);
    await user.evaluate(()=>document.exitFullscreen());
    await user.getByRole("button",{name:"Hide preview"}).click();
    console.log("Owner preview, navigation, zoom and fullscreen passed.");
    await shot(user, "user-manual");
    await user.getByRole("button", { name: "Create print code" }).click();
    await user.getByRole("button", { name: "Copy code" }).waitFor();
    await user.locator('img[alt*="QR"]').waitFor();
    await shot(user, "user-code", ["img", ".font-mono"]);
    await user.getByText("QR access token", { exact: true }).click();
    await user.getByRole("button", { name: "Copy token" }).waitFor();
    const token = await user.locator("details code").innerText();
    await shop.goto(portal + "/shop/scan-token");
    const qr = await user.locator('img[alt*="QR"]').evaluate(async (img) => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext("2d").drawImage(img, 0, 0);
      return canvas.toDataURL();
    });
    await shot(shop, "shop-code");
    await shop.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext("2d");
        // Vary camera distance to avoid a permanently aliased module grid.
        let frame = 0;
        ctx.imageSmoothingEnabled = false;
        const draw = () => {
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, 640, 480);
          const size = [190, 204, 180, 216, 168, 200][Math.floor(frame++ / 6) % 6];
          ctx.drawImage(img, (640 - size) / 2, (480 - size) / 2, size, size);
        };
        draw();
        const timer = setInterval(draw, 100);
        const stream = canvas.captureStream(10);
        stream.getVideoTracks()[0].addEventListener("ended", () => clearInterval(timer));
        return stream;
      };
    }, qr);
    await shop.getByRole("button", { name: "Scan QR Code" }).click();
    await shop.waitForFunction(
      (expected) => document.querySelector("textarea")?.value === expected,
      token,
    );
    console.log("Camera decoding passed using the actual policy QR and a synthetic video stream");
    await shop.getByLabel("Workstation printer").selectOption(device.id);
    const requestSent = shop.waitForResponse(
      (r) => r.url().endsWith("/requests") && r.request().method() === "POST",
    );
    await shop.getByRole("button", { name: "Submit print request" }).click();
    if (!(await requestSent).ok()) throw Error("Request failed");
    await user.getByRole("link",{name:"Review requests"}).waitFor();
    await user.goto(portal+"/user/settings");
    const alerts = user.getByLabel("Show pending approval alerts");
    await alerts.uncheck();
    await user.getByRole("link",{name:"Review requests"}).waitFor({state:"hidden"});
    await user.getByLabel("Include document and printer details").check();
    await alerts.check();
    await user.getByRole("status").filter({hasText:"Campus study.pdf"}).waitFor();
    await user.getByRole("link",{name:"Review requests"}).click();
    console.log("Live approval notice received.");
    await user.getByRole("button", { name: "Approve", exact: true }).first().waitFor();
    await shot(user, "user-approvals");
    await user.getByRole("button", { name: "Approve", exact: true }).first().click();
    await user.getByRole("button", { name: "Confirm approval" }).click();
    await user.getByText("Print request approved successfully.").waitFor();
    await shop.goto(portal + "/shop/approved-jobs");
    await shop.getByRole("button", { name: "Send to printer" }).waitFor();
    await shot(shop, "shop-jobs");
    await shop.getByRole("button", { name: "Send to printer" }).click();
    await shop.getByText(/Queued for two minutes/).waitFor();
    console.log("Shop dispatched the job approved by its owner to the enrolled workstation.");
    if (process.env.PRINTSHARE_DISPOSABLE === "1") {
      // Simulate an uncertain callback from the test runner, outside the browser.
      const headers = { "X-Device-Secret": device.secret };
      const release = await fetch(base + "/agent/claim", { method: "POST", headers });
      const job = release.headers.get("X-Job-Id");
      if (!release.ok || !job) throw Error("Test device did not receive the job");
      await release.arrayBuffer();
      const result = await fetch(base + "/agent/jobs/" + job + "/result", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ submitted: false }),
      });
      if (!result.ok) throw Error("Test device could not report uncertain delivery");
      await admin.getByRole("button", { name: "Resolve printer delivery" }).click();
      const dialog = admin.getByRole("dialog");
      await dialog.getByRole("combobox").selectOption(job);
      await dialog.getByRole("textbox").fill("Test queue checked. No replacement required.");
      await dialog.getByLabel("Close without reissue").check();
      await shot(admin, "admin-review");
      await dialog.getByRole("button", { name: "Save decision" }).click();
      await dialog.waitFor({ state: "hidden" });
      await admin.goto(portal + "/admin/documents");
      await admin.getByText("sample.pdf", { exact: true }).first().waitFor();
      await user.goto(portal + "/user/audit");
      await user.getByText("Sent to printer", { exact: true }).first().waitFor();
      await shot(user, "user-activity");
      await shot(admin, "admin-documents");
      for (const [page, prefix, routes] of [
        [admin, "admin", ["dashboard", "users", "audit-logs", "settings"]],
        [shop, "shop", ["dashboard", "requests", "settings"]],
        [user, "user", ["dashboard", "documents", "settings"]],
      ]) {
        for (const route of routes)
          await visit(page, portal + "/" + prefix + "/" + route, prefix + "-" + route);
      }
      report();
      await user.goto(portal + "/user/documents?upload=1");
      await user
        .locator("input[type=file]")
        .setInputFiles({
          name: "Research report.pdf",
          mimeType: "application/pdf",
          buffer: require("node:fs").readFileSync(process.env.TEST_PDF),
        });
      await user.getByRole("button", { name: "Upload & Continue" }).click();
      await user.getByRole("radio", { name: /Review each request/ }).waitFor();
      if (!(await user.getByRole("radio", { name: /Review each request/ }).isChecked()))
        throw Error("Manual approval should be the default");
      await user.getByRole("radio", { name: /Approve in advance/ }).check();
      await user.locator("select[name=shop]").waitFor();
      console.log("Advance shop selector loaded");
      await user.locator("select[name=shop]").selectOption({ label: "Campus Copy Centre" });
      await user.locator("select[name=device]").selectOption(device.id);
      await user.getByRole("button", { name: "Add a copy" }).click();
      await user.getByLabel("Allow a first-page preview").check();
      await shot(user, "user-print-settings");
      await user.getByRole("button", { name: "Create print code" }).click();
      await user.getByRole("button", { name: "Copy code" }).waitFor();
      const original = await user.locator(".font-mono").innerText();
      await user.goto(portal+"/user/documents");
      const reportCard = user.locator("article").filter({hasText:"Research report.pdf"});
      await reportCard.getByText("Cancel advance approval").click();
      await user.getByText("Confirm cancellation").click();
      await user.getByRole("dialog").waitFor({state:"hidden"});
      await reportCard.getByText("Manage access").click();
      await user.getByLabel("New expiry").fill("25");
      await user.getByLabel("Total copies including").fill("3");
      await user.getByText("Save and regenerate code").click();
      const manual = await user.locator(".font-mono").innerText();
      if (manual===original) throw Error("Code did not rotate");
      await user.getByRole("dialog").getByLabel("Close").click();
      await reportCard.getByText(/0 of 3 copies used/).waitFor();
      await reportCard.getByText("Manage access").click();
      await user.getByLabel("Total copies including").fill("2");
      await user.getByText("Save and regenerate code").click();
      await user.locator(".font-mono").waitFor();
      await user.getByRole("dialog").getByLabel("Close").click();
      await reportCard.getByText(/0 of 2 copies used/).waitFor();
      await reportCard.getByText("Preauthorize job").click();
      await user.locator("select[name=shop]").selectOption({label:"Campus Copy Centre"});
      await user.locator("select[name=device]").selectOption(device.id);
      await user.getByRole("button",{name:"Add a copy"}).click();
      await user.getByText("Approve job",{exact:true}).click();
      const revised = await user.locator(".font-mono").innerText();
      console.log("Grant cancellation, copy edits, expiry, code rotation and reauthorization passed.");
      await shop.goto(portal + "/shop/scan-token");
      await shop.getByLabel("Customer code").fill(revised);
      await shop.getByRole("button", { name: "Preview first page" }).click();
      await shop.getByAltText("Watermarked first-page preview").waitFor();
      await shop.getByLabel("Workstation printer").selectOption(device.id);
      await shop.getByRole("button", { name: "Add a copy" }).click();
      await shop.getByRole("button", { name: "Submit print request" }).click();
      await shop.getByText(/Approved in advance/).waitFor();
      await shot(shop, "shop-approved");
      await user.goto(portal + "/user/documents");
      await user.getByRole("button", { name: "Show code" }).first().waitFor();
      await shot(user, "user-active-documents");
      console.log("Exact two-copy authorization, manual code and permitted preview passed.");
      await shop.goto(portal + "/shop/approved-jobs");
      await shop.getByRole("button", {name:"Send to printer"}).first().click();
      await shop.getByText(/Queued for two minutes/).waitFor();
      const output = require("node:fs");
      const before = output.readdirSync(process.env.SECURE_PRINT_PDF_OUTPUT);
      const resultText = report("--once").toString();
      if (!resultText.includes("Virtual queue output verified: 4 page(s)."))
        throw Error("Expected two copies of the two-page fixture");
      if (JSON.stringify(before)!==JSON.stringify(output.readdirSync(process.env.SECURE_PRINT_PDF_OUTPUT)))
        throw Error("The interactive queue retained a temporary PDF");
      await shop.getByText("Sent to printer",{exact:true}).first().waitFor();
      if (await shop.getByText(/Queued for two minutes/).count()) throw Error("Stale queue notice");
      await shot(shop,"shop-virtual-sent");
      await user.goto(portal + "/user/dashboard");
      const receipt = user.locator("article").filter({hasText:"Research report.pdf"});
      await receipt.getByText("Deletion complete").waitFor();
      await receipt.getByText("Sent to printer").waitFor();
      await user.goto(portal+"/user/history");
      await receipt.getByText(/2 copies\b/).waitFor();
      await receipt.getByText("Deletion complete").waitFor();
      if (await receipt.getByText(/Receipt details|copies released|total allowed|Transaction |Version |DEFAULT/).count())
        throw Error("Technical receipt details should stay hidden");
      await shot(user,"user-virtual-receipt");
      console.log("Browser to Windows spool: 4 pages confirmed, virtual output removed and owner deletion receipt verified.");
      console.log("Admin resolution dialog, document list and owner audit rendered in browser.");
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
