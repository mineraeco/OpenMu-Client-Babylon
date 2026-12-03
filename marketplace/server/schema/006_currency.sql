ALTER TABLE listings ADD COLUMN currency TEXT NOT NULL DEFAULT 'zen' CHECK (currency IN ('zen','wcoinc','bless','soul','chaos','life','creation'));
ALTER TABLE listings ADD COLUMN announce INTEGER NOT NULL DEFAULT 0;
ALTER TABLE offers ADD COLUMN announce INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS listings_to_announce ON listings(created_at) WHERE announce = 1;
CREATE INDEX IF NOT EXISTS offers_to_announce ON offers(created_at) WHERE announce = 1;
