ALTER TABLE sp_access_policies ADD COLUMN manual_hash VARBINARY(32) UNIQUE, ADD COLUMN manual_ciphertext VARBINARY(512);
ALTER TABLE sp_print_devices ADD COLUMN last_seen TIMESTAMP(6) NULL;
