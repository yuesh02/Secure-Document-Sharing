# Feature comparison (scope-limited)

This table compares the implemented prototype against broad product
categories. Product capabilities vary by edition and configuration; cells
marked `verify` require checking the vendor's current licensing and deployment
documentation before publication.

| Capability | SecurePrint | Expiring share link | Secure print release | Enterprise DRM/IRM |
|---|---|---|---|---|
| Temporary access | Yes | Yes | Partial | Yes |
| Owner approval per action | Yes for PRINT/EDIT | No | Partial | Partial |
| Per-use print quota | Yes | No | Partial | verify |
| Server-side policy revalidation | Yes | Partial | Yes | Yes |
| Encrypted at rest | Yes | verify | verify | Yes |
| Transaction watermarking | Yes | Partial | verify | Partial |
| Versioned edit approval | Yes | No | No | Partial |
| Append-only audit trail | Yes | Partial | Yes | Yes |
| Automatic deletion after use | Yes | Partial | No | verify |
| Physical printer integration | No | No | Yes | verify |
| Post-release control | Limited | Limited | Limited | Partial |
| Self-hosted | Yes | No | verify | verify |

This is a prototype comparison, not a claim of feature parity with any vendor
product. Vendor-specific citations and access dates must be added after an
official-documentation review.
