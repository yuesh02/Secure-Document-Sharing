# Phase 4 · Local verification

The shared React layout, navigation, typography, responsive forms, tables, dialogs, dashboard tiles and account screens now use the approved teal design. Approval choices are keyboard-accessible radios. The owner can open the document preview on demand. The shop keeps the separate permission-checked image path. Privacy and terms are drafts for review.

## Reproduction

Use the Windows prerequisites and commands in PHASE_3_RESULTS.md. For this run Maven could not rename the standard target JAR, so the unchanged backend src and pom.xml were copied into .local/p4backend and built with mvn -B -f .local/p4backend/pom.xml package. The packaged JAR was copied back to target. PRINTSHARE_TEST_JAR pointed to the isolated build. The restore drill now honors this variable, starts the JVM directly, uses a fresh restore port and checks all key versions before and after reading the restored PDF. The previous Windows launcher left the original port occupied.

## Results

- Maven reported Tests run: 72, Failures: 0, Errors: 0, Skipped: 0. BUILD SUCCESS.
- npm.cmd run lint and npm.cmd run build exited 0. Vite built in 2.44s. Largest JavaScript chunk was the lazy QR scanner at 369.12 kB. No separate frontend unit test script is defined.
- Startup security, agent restart, service supervisor, installer validation, encrypted restore, loopback SMTP and disposable MySQL/browser workflow passed. Spring reported a commons-logging classpath warning.
- 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.
- Both approval paths passed. Edge captured 33 pairs at 1440 and 390 CSS pixels with horizontal overflow checks. Visual review used contact sheets. The screenshots and disposable test artifacts stay outside Git.
- Browser to Windows spool: 4 pages confirmed, virtual output removed and owner deletion receipt verified.
- Restored document keys rewrapped to version 2 and document opened.

NOT VERIFIED — physical printer, service at reboot, external email, public HTTPS, full accessibility compliance and real mobile hardware. No deployment.
