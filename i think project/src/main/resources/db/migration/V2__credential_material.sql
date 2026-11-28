ALTER TABLE access_policies
    ADD COLUMN token_hash VARBINARY(32) NULL,
    ADD COLUMN token_ciphertext VARBINARY(512) NULL;

CREATE UNIQUE INDEX uq_access_policy_token_hash ON access_policies(token_hash);
