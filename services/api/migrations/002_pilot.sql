INSERT INTO areas(id,name_mr,name_en) VALUES
(0, 'कात्रज', 'Katraj'),
(1, 'बिबवेवाडी', 'Bibwewadi');
INSERT INTO specialties VALUES
(1, 'जनरल फिजिशियन', 'General physician', 'family general gp फिजिशियन'),
(2, 'हृदयरोग तज्ज्ञ', 'Cardiologist', 'heart cardiac हृदय'),
(3, 'अस्थिरोग तज्ज्ञ', 'Orthopaedic', 'orthopedic ortho bones knee गुडघा हाडे'),
(4, 'बालरोग तज्ज्ञ', 'Paediatrician', 'children pediatric बाल'),
(5, 'बहुविशेषता रुग्णालय', 'Multispeciality hospital', 'hospital हॉस्पिटल रुग्णालय');
INSERT INTO providers VALUES
(0, 'डॉ. स्वाती कुलकर्णी', 'Dr Swati Kulkarni', 'doctor', 1, 'MBBS', 'sample'),
(1, 'डॉ. समीर पाटील', 'Dr Sameer Patil', 'doctor', 3, 'MS Ortho', 'sample'),
(2, 'सह्याद्री केअर सेंटर', 'Sahyadri Care Centre', 'hospital', 5, '', 'sample'),
(3, 'डॉ. नेहा जोशी', 'Dr Neha Joshi', 'doctor', 2, 'DM Cardiology', 'sample'),
(4, 'डॉ. अनिल शिंदे', 'Dr Anil Shinde', 'doctor', 1, 'MBBS', 'sample'),
(5, 'डॉ. मीरा देशमुख', 'Dr Meera Deshmukh', 'doctor', 2, 'DM Cardiology', 'sample'),
(6, 'आरोग्य रुग्णालय', 'Arogya Hospital', 'hospital', 5, '', 'sample'),
(7, 'डॉ. आदित्य मोरे', 'Dr Aditya More', 'doctor', 3, 'MS Ortho', 'sample'),
(8, 'डॉ. सई कदम', 'Dr Sai Kadam', 'doctor', 4, 'MD Pediatrics', 'sample'),
(9, 'डॉ. अमोल दाते', 'Dr Amol Date', 'doctor', 4, 'MD Pediatrics', 'sample');
INSERT INTO facilities(id,area_id) VALUES
(0, 0),
(1, 0),
(2, 0),
(3, 0),
(4, 1),
(5, 1),
(6, 1),
(7, 1),
(8, 1),
(9, 0);
INSERT INTO listings VALUES
(0, 0, 0, '09:00 – 13:00', 300),
(1, 1, 1, '10:00 – 16:00', 500),
(2, 2, 2, '08:00 – 20:00', 400),
(3, 3, 3, '11:00 – 15:00', 600),
(4, 4, 4, '10:00 – 14:00', 250),
(5, 5, 5, '09:00 – 15:00', 550),
(6, 6, 6, '08:00 – 21:00', 350),
(7, 7, 7, '16:00 – 20:00', 450),
(8, 8, 8, '10:00 – 17:00', 400),
(9, 9, 9, '09:00 – 18:00', 350);
SELECT setval(pg_get_serial_sequence('providers','id'),max(id)) FROM providers;
SELECT setval(pg_get_serial_sequence('facilities','id'),max(id)) FROM facilities;
SELECT setval(pg_get_serial_sequence('listings','id'),max(id)) FROM listings;
