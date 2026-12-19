CREATE TABLE patient_access.profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES patient_access.accounts(id) ON DELETE CASCADE,
 relation text NOT NULL CHECK(relation IN ('self','parent','child','spouse','other')),
 name text NOT NULL CHECK(char_length(name) BETWEEN 2 AND 80),
 dob date,
 gender text NOT NULL DEFAULT '' CHECK(gender IN ('','female','male','other')),
 blood text NOT NULL DEFAULT '' CHECK(blood IN ('','A+','A-','B+','B-','AB+','AB-','O+','O-')),
 address varchar(300) NOT NULL DEFAULT '',
 emergency text NOT NULL DEFAULT '' CHECK(emergency='' OR emergency ~ '^[6-9][0-9]{9}$'),
 history varchar(1000) NOT NULL DEFAULT '',
 photo text NOT NULL DEFAULT '' CHECK(length(photo)<=100000),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(account_id,id)
);
CREATE UNIQUE INDEX single_self ON patient_access.profiles(account_id) WHERE relation='self';
INSERT INTO patient_access.profiles(account_id,relation,name) SELECT id,'self',name FROM patient_access.accounts;
CREATE FUNCTION patient_access.create_self() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO patient_access.profiles(account_id,relation,name) VALUES (NEW.id,'self',NEW.name);
 RETURN NEW;
END $$;
CREATE TRIGGER new_account AFTER INSERT ON patient_access.accounts FOR EACH ROW EXECUTE FUNCTION patient_access.create_self();

-- Null selects the owner, including after removing the active dependent.
ALTER TABLE patient_access.accounts ADD COLUMN active_profile uuid,
 ADD FOREIGN KEY (id,active_profile) REFERENCES patient_access.profiles(account_id,id) ON DELETE SET NULL (active_profile);
GRANT SELECT, INSERT, UPDATE, DELETE ON patient_access.profiles TO patient_auth;
GRANT UPDATE(name,active_profile) ON patient_access.accounts TO patient_auth;
