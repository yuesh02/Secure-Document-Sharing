# Evidence summary

The current verified baseline is `mvn clean verify` with 49 passing tests and
zero failures. Credential lookup no longer depends on newly stored plaintext
tokens, login lockout is persisted in MySQL, and envelope-key access is behind
`KeyProvider`.

The requested real-container concurrency and performance evidence is incomplete
because Docker is unavailable on the execution host. MySQL 9.4 is installed
locally, but it does not satisfy the requested MySQL 8/Testcontainers condition.
Accordingly, no throughput, latency, invariant, coverage, or ZAP numbers are
presented.
