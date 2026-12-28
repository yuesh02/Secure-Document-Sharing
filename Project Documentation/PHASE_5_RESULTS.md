# Phase 5 local checks · 26 December 2026

**Release blocked by dependency scans.** Nothing was pushed or deployed. See [release operations](RELEASE.md) and [Windows suite](PHASE_3_RESULTS.md) for reproduction.

## What ran

- Maven clean verify used a separate copy of the source and updated POM. Docker also ran the backend tests. The JVM warned about dynamic Byte Buddy loading and class sharing. The Windows agent reported the existing commons-logging discovery warning.
- A clean npm install, lint, build with VITE_API_BASE_URL=/api and npm audit passed. The first audit found one low, one moderate and one critical issue. The updated lockfile cleared all three. No separate frontend unit test command exists.
- With PRINTSHARE_TEST_JAR set to the upgraded package, startup security, agent restart, supervisor, installer preflight, local SMTP, encrypted restore, disposable MySQL and Edge workflow exited 0. The full browser workflow used Vite and the standalone JAR.
- Both HTTPS configurations passed Compose validation. Missing hostname, invalid administrator email and accidental credential overwrite were rejected. Caddy served the login page over local TLS in a network-isolated container. The test skipped certificate trust validation.
- The first Docker run inherited an unrelated DB_PASSWORD and refused startup. The stack wrapper now isolates Compose from host application variables. The proxy readiness check now accepts HTTP 204.
- An early rollback lacked the old tag and a repeated MFA login failed. That run was discarded. A new stack used separate image tags, fresh volumes and image ID checks before smoke testing. This tests compatible releases sharing one schema. The separate restore drill used a new empty database.

## Selected actual output

~~~text
Tests run: 74, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS
✓ built in 16.21s
found 0 vulnerabilities
Both migration histories applied. 24 concurrent two-copy updates: 1 accepted, 23 rejected, 2 copies consumed.
401 and 403 JSON, malformed PDF, four concurrent upload retries and mismatched retry checks passed.
Offline workstation blocked before release. Agent will report recovery and claim the same job.
Browser to Windows spool: 4 pages confirmed, virtual output removed and owner deletion receipt verified.
Revoked, expired and abandoned uploads deleted with files and keys.
Restored document keys rewrapped to version 2 and document opened.
Encrypted backup restored into an empty database; restored account authenticated and its protected document opened.
Portal, readiness, private API, MFA, cookie path and refresh passed
install IDs and smoke passed
rollback IDs and smoke passed
recover IDs and smoke passed
~~~

## Release gate

Grype returned exit 2 at the high threshold. Counts are package and advisory matches. They overlap across libraries and images. Exploitability was not assessed. The offline MySQL scan logged an unavailable scanner version check after the vulnerability database had been updated.

| Artifact | Critical | High |
| --- | ---: | ---: |
| Java package before upgrades | 40 | 77 |
| Java package after upgrades | 4 | 3 |
| API runtime including Java | 4 | 7 |
| Portal runtime | 0 | 23 |
| Converter runtime | 16 | 271 |
| MySQL runtime | 2 | 19 |

The remaining Java matches involve Spring Boot auto-configuration, Spring MVC, Spring Beans, Spring Web and JJWT. Do not promote these images. Resolve outstanding findings and repeat the gates before rollout. No exceptions were added.

NOT VERIFIED — GitHub-hosted CI execution, trusted public HTTPS, hosted recovery, external mailbox delivery, physical printing, service startup on reboot and real power failure.
