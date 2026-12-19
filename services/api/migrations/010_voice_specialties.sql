-- Extend search without fabricating doctors for specialties missing from the pilot.
UPDATE specialties SET aliases = concat_ws(' ', aliases, 'ophthalmologist नेत्ररोग') WHERE id = 9;
INSERT INTO specialties (id, name_mr, name_en, aliases) VALUES
  (11, 'त्वचारोग तज्ज्ञ', 'Dermatologist', 'skin त्वचा'),
  (12, 'कान नाक घसा तज्ज्ञ', 'ENT', 'ear nose throat'),
  (13, 'दंतवैद्य', 'Dentist', 'dental दात');
