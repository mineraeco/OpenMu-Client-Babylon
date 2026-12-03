ALTER TABLE listings ADD COLUMN lot_currency TEXT CHECK(lot_currency IN ('zen','wcoinc') AND lot_currency <> currency);
ALTER TABLE listings ADD COLUMN lot_amount INTEGER CHECK(lot_amount BETWEEN 1 AND 2000000000);
