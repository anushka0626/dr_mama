ALTER TABLE listings ADD COLUMN phones text[] NOT NULL DEFAULT '{}',
 ADD COLUMN demo_fee integer CHECK (demo_fee > 0);
-- Assign once, without overwriting a real fee.
UPDATE listings SET demo_fee=300+50*floor(random()*11)::int
 WHERE source_file='Listofdoctor.pdf' AND fee IS NULL;

CREATE VIEW directory_prices AS SELECT d.*, CASE WHEN d.fee IS NULL THEN l.demo_fee END AS demo_fee
 FROM public_directory d JOIN listings l USING(id);
CREATE VIEW directory_details AS SELECT d.*,l.phones
 FROM directory_prices d JOIN listings l USING(id);
GRANT SELECT ON directory_prices,directory_details TO directory_reader;

