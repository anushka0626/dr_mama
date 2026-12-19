-- Local demo. All booking times are on the same 15-minute grid.
CREATE TABLE clinic_schedule (
 listing_id integer NOT NULL REFERENCES listings(id),
 weekday smallint NOT NULL CHECK(weekday BETWEEN 1 AND 7),
 start_minute smallint NOT NULL CHECK(start_minute>=0 AND start_minute%15=0),
 end_minute smallint NOT NULL CHECK(end_minute<=1440 AND end_minute%15=0 AND end_minute>start_minute),
 PRIMARY KEY(listing_id,weekday,start_minute)
);
INSERT INTO clinic_schedule
 SELECT l.id,weekday,(w->>0)::int,(w->>1)::int
 FROM listings l CROSS JOIN LATERAL jsonb_array_elements(l.windows) w
 CROSS JOIN generate_series(1,6) weekday
 JOIN providers p ON true
 WHERE p.id=l.provider_id AND p.kind='doctor' AND l.source_file='Listofdoctor.pdf';

CREATE TABLE clinic_closures (
 listing_id integer NOT NULL REFERENCES listings(id),
 closed_on date NOT NULL,
 PRIMARY KEY(listing_id,closed_on)
);
ALTER TABLE listings ADD UNIQUE(id,provider_id);
CREATE TABLE patient_access.appointments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL,
 member_id uuid NOT NULL,
 listing_id integer NOT NULL,
 provider_id integer NOT NULL,
 starts_at timestamptz NOT NULL CHECK (extract(epoch FROM starts_at)%900=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 modified_at timestamptz NOT NULL DEFAULT now(),
 cancelled_at timestamptz,
 revision integer NOT NULL DEFAULT 1,
 FOREIGN KEY(account_id,member_id) REFERENCES patient_access.profiles(account_id,id) ON DELETE CASCADE,
 FOREIGN KEY(listing_id,provider_id) REFERENCES listings(id,provider_id)
);
CREATE UNIQUE INDEX doctor_time ON patient_access.appointments(provider_id,starts_at) WHERE cancelled_at IS NULL;
CREATE UNIQUE INDEX patient_time ON patient_access.appointments(member_id,starts_at) WHERE cancelled_at IS NULL;
CREATE INDEX account_visits ON patient_access.appointments(account_id,starts_at);

CREATE VIEW demo_slots AS
 WITH dates AS (
  SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date + n AS day FROM generate_series(0,13) n
 ), slots AS (
 SELECT DISTINCT l.id AS listing_id,l.provider_id,
   (dates.day+minute_no*interval '1 minute') AT TIME ZONE 'Asia/Kolkata' AS starts_at
 FROM dates JOIN clinic_schedule s ON s.weekday=extract(isodow FROM dates.day)
 JOIN listings l ON l.id=s.listing_id
 JOIN public_directory d ON d.id=l.id AND NOT d.hospital AND NOT d.sample
 CROSS JOIN LATERAL generate_series(s.start_minute::int,s.end_minute::int-15,15) minute_no
 WHERE NOT EXISTS (SELECT FROM clinic_closures c WHERE c.listing_id=l.id AND c.closed_on=dates.day)
 )
 SELECT * FROM slots s WHERE starts_at>now()
 AND NOT EXISTS (SELECT FROM patient_access.appointments a WHERE a.provider_id=s.provider_id AND a.starts_at=s.starts_at AND a.cancelled_at IS NULL);

-- Keep the original clinic visible in the patient's history even after delisting.
CREATE VIEW appointment_clinics AS
 SELECT l.id AS listing_id,ARRAY[p.name_mr,p.name_en] AS doctor,f.address
 FROM listings l JOIN providers p ON p.id=l.provider_id JOIN facilities f ON f.id=l.facility_id;
GRANT SELECT ON appointment_clinics,demo_slots TO patient_auth;
GRANT SELECT ON demo_slots TO directory_reader;
GRANT SELECT,INSERT,UPDATE ON patient_access.appointments TO patient_auth;
