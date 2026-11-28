# Quota invariant proof sketch

For a policy with `current_print_count = Qused` and `max_print_count =
Qmax`, release calls the native conditional update in
`AccessPolicyRepository.consumePrint`:

```sql
UPDATE access_policies
SET current_print_count = current_print_count + 1
WHERE id = :id
  AND revoked = false
  AND current_print_count < max_print_count
  AND expiry_timestamp > :now
```

Under InnoDB's row locking, concurrent updates for one policy serialize on the
same row. A transaction can increment only when the predicate observes
`Qused < Qmax`; the affected-row count is checked by the release service. Thus
each successful increment changes a value in `[0, Qmax - 1]` to one in
`[1, Qmax]`, while a caller racing after the quota is exhausted affects zero
rows. The request claim is also conditional (`APPROVED` to `RELEASED`), so one
approved request cannot be released twice.

This argument assumes InnoDB, committed transactions, and that all release
paths use the guarded update. A real MySQL 8 Testcontainers run is still
required before presenting numerical concurrency evidence; Docker is
unavailable in the current environment.
