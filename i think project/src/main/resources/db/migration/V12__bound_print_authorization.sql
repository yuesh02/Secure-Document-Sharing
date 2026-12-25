ALTER TABLE sp_action_requests
 ADD COLUMN authorized_device CHAR(36),
 ADD COLUMN authorized_printer VARCHAR(255),
 ADD COLUMN authorized_version BINARY(16),
 ADD COLUMN authorized_digest BINARY(32);
UPDATE sp_access_policies SET token_hash=UNHEX(SHA2(token,256)), token=NULL WHERE token IS NOT NULL;
