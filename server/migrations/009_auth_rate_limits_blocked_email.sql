ALTER TABLE auth_rate_limits ADD COLUMN IF NOT EXISTS blocked_email_hash CHAR(64);
