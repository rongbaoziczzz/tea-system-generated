ALTER TABLE tea_history_records
  ADD COLUMN ingest_key VARCHAR(160) NULL,
  ADD UNIQUE KEY uq_history_ingest_key (ingest_key)
