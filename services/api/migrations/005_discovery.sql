ALTER TABLE providers ADD COLUMN languages text[] NOT NULL DEFAULT '{}';
ALTER TABLE listings ADD COLUMN windows jsonb NOT NULL DEFAULT '[]';
ALTER TABLE facilities ADD COLUMN landmark text, ADD COLUMN geo_source text;
-- Minutes after midnight IST. Hours in the PDF do not specify days of the week.
UPDATE listings SET windows = CASE source_page
 WHEN 3 THEN '[[660,720]]'
 WHEN 65 THEN '[[1020,1140]]'
 WHEN 74 THEN '[[600,870],[960,1230]]'
 WHEN 100 THEN '[[540,840],[1050,1230]]'
 WHEN 115 THEN '[[600,780],[1080,1260]]'
 WHEN 118 THEN '[[630,780],[1050,1260]]'
 WHEN 127 THEN '[[540,720]]'
 WHEN 128 THEN '[[1080,1260]]'
 WHEN 130 THEN '[[480,600],[1200,1320]]'
 WHEN 132 THEN CASE WHEN source_name='DR JATHAR R B' THEN '[[600,750],[1110,1230]]' ELSE '[[660,780],[1110,1200]]' END
 WHEN 138 THEN '[[630,750],[1050,1170]]'
 WHEN 141 THEN '[[540,660],[960,1080]]'
 WHEN 143 THEN CASE WHEN source_name='DR JOSHI M R' THEN '[[600,660]]' ELSE '[[600,780],[1110,1230]]' END
 WHEN 145 THEN '[[570,720],[1050,1170]]'
 WHEN 146 THEN '[[600,750],[1080,1230]]'
 ELSE '[]' END::jsonb WHERE source_file='Listofdoctor.pdf';

-- Coordinates refer to the named building or landmark. Never use them as routing destinations.
UPDATE facilities f SET coordinates=ST_SetSRID(ST_MakePoint(g.lon,g.lat),4326)::geography,
 landmark=g.label,geo_source=g.url
FROM (VALUES
 ('Sai Sneh Hospital,%',18.4466665,73.8594718,'Sai Sneh Hospital','https://katraj.com/item/sai-sneh-hospital/'),
 ('Datt Memorial Hospital,%',18.44994,73.85348,'Wonder City bus stop','https://mapcarta.com/N12895623505'),
 ('Sangam Hospital,%',18.4757105,73.8578707,'Sangam Hospital','https://www.latlong.net/poi/sangam-hospital-pune-366025'),
 ('Gandhi Diagnostic Centre,%',18.4872354,73.8570822,'Ashoka Centre','https://www.latlong.net/poi/rahee-health-care-398825'),
 ('Ganesh Pathology Laboratory,%',18.47173,73.86357,'Bharat Jyoti bus stop','https://mapcarta.com/N10772958286'),
 ('Sh% J Hospital, opposite Chintamani Nagar,%',18.4653028,73.864194,'Shree J Hospital','https://www.latlong.net/poi/shree-j-hospital-366113')
) g(pattern,lat,lon,label,url) WHERE f.address LIKE g.pattern AND f.coordinates IS NULL;
CREATE VIEW discovery AS SELECT d.*,p.languages,l.windows,f.landmark,
 ST_Y(f.coordinates::geometry) AS latitude, ST_X(f.coordinates::geometry) AS longitude
 FROM directory_details d JOIN listings l ON l.id=d.id JOIN providers p ON p.id=l.provider_id
 JOIN facilities f ON f.id=l.facility_id;
GRANT SELECT ON discovery TO directory_reader;
