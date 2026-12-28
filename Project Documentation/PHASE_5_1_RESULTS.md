# Phase 5.1 verification · 26 December 2026

The high and critical dependency scan gate passed locally. This is a snapshot of the tested builds. No image was published or deployed. No scanner exceptions, severity changes or package exclusions were used.

## Findings

Grype used the Phase 5 scanner image pinned in .github/workflows/verify.yml and its valid schema 6 database built 25 December 2026 at 06:20 UTC. The image scans used Docker archives. Counts are package and advisory matches, which can overlap. All five Grype commands exited 0 with --fail-on high. The JAR scan used the Maven target directory. Its only warning was about deriving the directory name for the scan.

| Target | Phase 5 critical / high | Final critical / high | Medium | Low | Negligible | Tested image ID prefix |
| --- | --- | --- | ---: | ---: | ---: | --- |
| Java package | 4 / 3 | 0 / 0 | 0 | 0 | 0 | Maven clean verify |
| API | 4 / 7 | 0 / 0 | 78 | 32 | 9 | 28d2ebf0409a |
| Portal | 0 / 23 | 0 / 0 | 1 | 0 | 0 | f6d0be4c7d73 |
| MySQL | 2 / 19 | 0 / 0 | 71 | 6 | 0 | 901e2d77c365 |
| Converter | 16 / 271 | 0 / 0 | 657 | 17 | 3 | a588166b7fad |

## Changes and checks

- Updated Spring Boot to 4.2.1, Springdoc to 3.3.1 and moved JSON handling to Jackson 3. Retained Java 17, both installed Flyway histories and the shared migrations. Replaced JJWT with Nimbus JOSE + JWT 10.11.1. Tests verify the existing HS256 claim format, invalid signatures, issuer, audience, algorithm and expiry.
- An early workflow failed during login. Readiness now requires completion of startup runners and database access. An omitted preview flag caused a 400 after the Jackson upgrade. Policy creation now explicitly defaults missing and null preview flags to private. Regression tests cover both changes.
- Replaced gosu with setpriv in the API. Built Caddy with updated Go and Smallstep dependencies. The final binary reports go-jose v4.1.9. Tested local HTTPS in a network-isolated container.
- Built MySQL 8.4 and the headless converter on Ubuntu 26.04. Removed the unused Pebble executable from both images. Verified conversion of a synthetic DOCX under the restricted container settings. Tested a disposable existing MySQL volume and a fresh install. The earlier and updated API images both passed the authenticated smoke check during rollback and recovery. The clean install verified all four running image IDs.
- The end-to-end suite ran against the local JAR, Vite, Edge, disposable MySQL and the Windows virtual queue. The container smoke test separately exercised the portal, readiness, protected API, MFA and cookie refresh. The encrypted restore rerun passed after an intermediate WSL startup error. The JVM warned about dynamic test agent loading and class sharing.

## Selected output

~~~text
Tests run: 77, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS
ci 0
lint 0
build 0
found 0 vulnerabilities
Both migration histories applied. 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.
Owner version preview passed. Shop and unrelated owner denied.
Verified default, unassigned and other shop denial, chosen shop PNG and opt-out.
Revoked, expired and abandoned uploads deleted with files and keys.
Browser to Windows spool: 4 pages confirmed, virtual output removed and owner deletion receipt verified.
Restored document keys rewrapped to version 2 and document opened.
Loopback SMTP verification, reset, single-use links, session invalidation and JSON 429 passed.
DOCX to PDF passed 13793
Portal, readiness, private API, MFA, cookie path and refresh passed
~~~

Use the [Windows test commands](PHASE_3_RESULTS.md) and [container runbook](RELEASE.md). The CI workflow shows the Maven, npm and Grype gates. Scan the actual rebuilt images again before release.

NOT VERIFIED — hosted GitHub Actions, provider-specific infrastructure, trusted public HTTPS, external SMTP, physical printer, real power loss or installed service startup after reboot. A clean high and critical scan does not establish the absence of application vulnerabilities.
