CREATE TABLE patient_access.records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 member_id uuid NOT NULL REFERENCES patient_access.profiles(id) ON DELETE CASCADE,
 doctor varchar(120) NOT NULL,
 visited date NOT NULL,
 notes varchar(1600) NOT NULL DEFAULT '',
 mime text CHECK (mime IN ('image/jpeg','image/png','application/pdf')),
 attachment bytea CHECK (octet_length(attachment) BETWEEN 1 AND 5242880),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((mime IS NULL)=(attachment IS NULL)),
 UNIQUE(member_id,id)
);
CREATE TABLE patient_access.plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 member_id uuid NOT NULL REFERENCES patient_access.profiles(id) ON DELETE CASCADE,
 record_id uuid,
 kind text NOT NULL CHECK (kind IN ('medicine','followup')),
 title varchar(120) NOT NULL,
 instructions varchar(300) NOT NULL DEFAULT '',
 starts date NOT NULL,
 days smallint NOT NULL CHECK(days BETWEEN 1 AND 90),
 times text[] NOT NULL CHECK(cardinality(times) BETWEEN 1 AND 4),
 CHECK(kind='medicine' OR (days=1 AND cardinality(times)=1)),
 FOREIGN KEY(member_id,record_id) REFERENCES patient_access.records(member_id,id) ON DELETE SET NULL (record_id)
);
CREATE TABLE patient_access.events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 plan_id uuid NOT NULL REFERENCES patient_access.plans(id) ON DELETE CASCADE,
 due timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','done','skipped')),
 UNIQUE(plan_id,due)
);
CREATE INDEX patient_plans ON patient_access.plans(member_id);
GRANT SELECT, INSERT, DELETE ON patient_access.records,patient_access.plans,patient_access.events TO patient_auth;
GRANT UPDATE(state) ON patient_access.events TO patient_auth;
