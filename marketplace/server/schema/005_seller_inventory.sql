-- Keep the original payout destination if a character is renamed or recreated.
ALTER TABLE listings ADD COLUMN seller_inventory_id TEXT;
