-- Listofdoctor.pdf, created 2020-05-07. Address takes precedence over locality.
-- Original names preserved for traceability. Marathi display names are transliterations.
ALTER TABLE providers DROP CONSTRAINT providers_status_check;
ALTER TABLE providers ADD CONSTRAINT providers_status_check CHECK(status IN ('pending','verified','sample','hidden','unverified'));
ALTER TABLE listings ALTER COLUMN fee DROP NOT NULL;
ALTER TABLE listings ADD COLUMN source_file text, ADD COLUMN source_page integer,
 ADD COLUMN source_name text, ADD COLUMN source_locality text;
UPDATE providers SET status='hidden' WHERE kind='doctor' AND status='sample' AND id BETWEEN 0 AND 9;

INSERT INTO specialties VALUES
(6,'शल्यचिकित्सक','General surgeon','surgery surgeon शस्त्रक्रिया'),
(7,'पॅथॉलॉजिस्ट','Pathologist','pathology laboratory lab तपासणी'),
(8,'सोनोलॉजिस्ट','Sonologist','sonography ultrasound सोनोग्राफी'),
(9,'नेत्र शल्यचिकित्सक','Eye surgeon','ophthalmology ophthalmologist नेत्र डोळे'),
(10,'स्त्रीरोग तज्ज्ञ','Gynaecologist','gynecology gynecologist gynaecology स्त्रीरोग');
UPDATE specialties SET aliases=aliases||' orthopedic surgeon orthopaedic surgeon' WHERE id=3;

CREATE TEMP TABLE pdf_doctors ON COMMIT DROP AS
SELECT * FROM (VALUES
('ADKAR NEERAJ','Neeraj Adkar','नीरज आडकर','DNB D ORTHO',3),
('JADHAV SANDIP E','Sandip E Jadhav','संदीप ई जाधव','MS',6),
('DATE V T','V T Date','व्ही टी दाते','MD',4),
('DESHMUKH YOGESH S','Yogesh S Deshmukh','योगेश एस देशमुख','MD',7),
('GANDHI SHIRISH S','Shirish S Gandhi','शिरीष एस गांधी','DMRD DNB',8),
('GUNDECHA R L','R L Gundecha','आर एल गुंदेचा','MD DCH',4),
('GUPTE MANISH A K','Manish A K Gupte','मनीष ए के गुप्ते','MS',9),
('JAIN S M','S M Jain','एस एम जैन','MD',4),
('JATHAR (MRS) S R','S R Jathar','एस आर जठार','MD DGO',10),
('JATHAR R B','R B Jathar','आर बी जठार','MS',6),
('JOSHI (MRS) R P','R P Joshi','आर पी जोशी','MD',10),
('JOSHI C R','C R Joshi','सी आर जोशी','MD',10),
('JOSHI M R','M R Joshi','एम आर जोशी','MS DOMS',9),
('JOSHI MANASI','Manasi Joshi','मानसी जोशी','MS',10),
('JOSHI PRADEEP V','Pradeep V Joshi','प्रदीप व्ही जोशी','MNAMS DCH',4),
('JOSHI RAJEEV','Rajeev Joshi','राजीव जोशी','MD',4)
) AS d(original,en,mr,degree,specialty);

CREATE TEMP TABLE pdf_sites ON COMMIT DROP AS
SELECT * FROM (VALUES
(3,'ADKAR NEERAJ',0,'Dhankawadi','Sai Sneh Hospital, Katraj, Pune 411037','11am to 12pm'),
(127,'JADHAV SANDIP E',0,'Dhankawadi','Sai Sneh Hospital, near PMT Bus Stop, Katraj, Pune 411046','9am to 12pm'),
(128,'JADHAV SANDIP E',0,'Bibvewadi','Datt Memorial Hospital, near Wondercity, Katraj, Pune 411046','6pm to 9pm'),
(65,'DATE V T',1,'Bibvewadi','Siddhivinayak Towers, Bibwewadi, opposite Kothari Blocks, Pune','5pm to 7pm'),
(74,'DESHMUKH YOGESH S',1,'Bibvewadi','Ganesh Pathology Laboratory, Shop 7, Ganesh Complex, Goraj Co-op Society, near Bharat Jyoti Stop, Bibwewadi, Pune 411037','10 to 2.30pm, 4 to 8.30pm'),
(100,'GANDHI SHIRISH S',1,'Bibvewadi','Gandhi Diagnostic Centre, Shop 21–22, Ground Floor, Ashoka Centre, Bibvewadi Crossing, Pune Satara Road, Pune 411009','9am to 2pm & 5.30 to 8.30pm'),
(115,'GUNDECHA R L',1,'Bibvewadi','State Bank Society, Shop 1, Building A, 672/3, near Kalubai Temple, Bibvewadi, Pune 411037','10am to 1pm & 6pm to 9pm'),
(118,'GUPTE MANISH A K',1,'Bibvewadi','Shriram Eye Care Centre, 11 Ayodhya Complex, opposite Canara Bank, Bibwewadi Main Road, Pune 411037','10.30am to 1pm by appt, 5.30 to 9pm'),
(130,'JAIN S M',1,'Bibvewadi','Flat 2, Shivganga Society, 686 Bibvewadi, opposite Kale Hospital, Pune 411037','8am to 10am & 8pm to 10pm'),
(132,'JATHAR (MRS) S R',1,'Bibvewadi','Ameya Nursing Home, 205-F, Building Ramya-Nagari, Bibvewadi, Pune 411037','11am to 1pm & 6.30pm to 8pm'),
(132,'JATHAR R B',1,'Bibvewadi','Ameya Hospital, F-205 Ramyanagar, Bibvewadi, Pune 411037','10am to 12.30pm & 6.30pm to 8.30pm'),
(138,'JOSHI (MRS) R P',1,'Bibvewadi','Sangam Hospital, 34 Sangam Nagar, Bibwewadi, Pune 411037','10.30am to 12.30pm & 5.30pm to 7.30pm'),
(141,'JOSHI C R',1,'Bibvewadi','Atharva Harmony Society, Bibwewadi Kondhwa Road, 588/2B Bibwewadi, Pune 411037','9am to 11am & 4pm to 6pm'),
(143,'JOSHI M R',1,'Bibvewadi','Pushpa Chambers, Aniket Society, Bibvewadi Road, near Bank of Maharastra, Pune 411037','10 to 11am by appt.'),
(143,'JOSHI MANASI',1,'Bibvewadi','Shree J Hospital, opposite Chintamani Nagar, Bibwewadi, Pune 411037','10am to 1pm & 6.30pm to 8.30pm'),
(145,'JOSHI PRADEEP V',1,'Satara Rd','Sangam Hospital, 34 Sangam Nagar, Bibvewadi, Pune 411037','9.30am to 12noon & 5.30pm to 7.30pm'),
(146,'JOSHI RAJEEV',1,'Bibvewadi','Shrre J Hospital, opposite Chintamani Nagar, Bibvewadi, Pune 411037','10am to 12.30pm & 6pm to 8.30pm')
) AS s(page,original,area,locality,address,hours);

DO $$
DECLARE doc record; site record; pid integer; fid integer;
BEGIN
 FOR doc IN SELECT * FROM pdf_doctors ORDER BY original LOOP
   INSERT INTO providers(name_mr,name_en,kind,specialty_id,degree,status)
   VALUES ('डॉ. '||doc.mr,'Dr '||doc.en,'doctor',doc.specialty,doc.degree,'unverified') RETURNING id INTO pid;
   FOR site IN SELECT * FROM pdf_sites WHERE original=doc.original ORDER BY page LOOP
     INSERT INTO facilities(area_id,address) VALUES(site.area,site.address) RETURNING id INTO fid;
     INSERT INTO listings(provider_id,facility_id,hours,source_file,source_page,source_name,source_locality)
     VALUES(pid,fid,site.hours,'Listofdoctor.pdf',site.page,'DR '||doc.original,site.locality);
   END LOOP;
 END LOOP;
 IF (SELECT count(*) FROM listings WHERE source_file='Listofdoctor.pdf')<>17 THEN RAISE EXCEPTION 'PDF listing count mismatch'; END IF;
END $$;

CREATE OR REPLACE VIEW public_directory AS
 SELECT l.id, p.name_mr, p.name_en, f.area_id AS area, p.specialty_id AS specialty,
 p.degree,l.hours,l.fee,p.kind='hospital' AS hospital,p.status='sample' AS sample,
 lower(concat_ws(' ',p.name_mr,p.name_en,s.name_mr,s.name_en,s.aliases,
 a.name_mr,a.name_en,p.degree,p.kind,f.address,l.source_name,l.source_locality)) AS terms,
 f.address,l.source_file,l.source_page,p.status='unverified' AS unverified
 FROM listings l JOIN providers p ON p.id=l.provider_id
 JOIN facilities f ON f.id=l.facility_id JOIN areas a ON a.id=f.area_id
 JOIN specialties s ON s.id=p.specialty_id
 WHERE p.status IN ('sample','verified','unverified');
