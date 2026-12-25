ALTER TABLE sp_print_devices
    ADD pairing_hash BINARY(32) NULL UNIQUE,
    ADD pairing_deadline TIMESTAMP(6) NULL,
    ADD printer_ready BOOLEAN NOT NULL DEFAULT FALSE,
    ADD features VARCHAR(128) NOT NULL DEFAULT '',
    ADD copy_limit INT NOT NULL DEFAULT 1;
