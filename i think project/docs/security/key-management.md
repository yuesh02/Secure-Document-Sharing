# Key management

SecurePrint uses envelope encryption. Each document receives an independent
AES-256 data-encryption key (DEK). File content is encrypted with AES-256-GCM,
using a fresh 12-byte IV for each encrypted blob. The IV is prepended to the
ciphertext and the 128-bit GCM tag authenticates the result.

The DEK is wrapped with an AES-GCM key-encryption key (KEK) supplied by the
`KeyProvider` abstraction. The current implementation,
`EnvironmentKeyProvider`, loads a Base64-encoded 32-byte value from
`APP_MASTER_KEY`; it is configuration/secret-store material and is not stored
in MySQL. `document_keys` stores only the wrapped DEK and its KEK version.

`KeyRotationService.rewrapAll()` rotates the wrapping key without decrypting
or rewriting document files: it unwraps each DEK with the recorded source
version and wraps the same DEK with the provider's current version. A future
KMS/HSM adapter can implement `KeyProvider` without changing document storage.
The current environment provider exposes version 1 only; operational rotation
requires deploying a provider that retains old and new KEKs during rewrapping.

## What different attackers can access

- A database-only attacker can read metadata, audit records, hashes, encrypted
  token material, and wrapped DEKs, but cannot decrypt document content without
  the KEK and storage ciphertext.
- A disk-only attacker can read encrypted blobs and random filenames, but not
  plaintext documents or the KEK.
- A malicious authenticated administrator is restricted by application
  authorization from document-content endpoints. This is an application policy,
  not a cryptographic impossibility if the administrator can obtain the runtime
  KEK or execute code in the backend.
- A full backend compromise can access runtime secrets, decrypt documents, and
  modify application behavior. Envelope encryption does not protect against
  compromise of the process that owns the KEK.
