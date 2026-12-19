import express from "express";
import type { Pool } from "pg";

function validate(body: Record<string, unknown>) {
  const {
    name,
    relation,
    dob,
    gender,
    blood,
    address,
    emergency,
    history,
    photo,
  } = body;
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.length > 80 ||
    !/[\p{L}]/u.test(name) ||
    /[\p{Cc}]/u.test(name)
  )
    return "name";
  if (
    typeof relation !== "string" ||
    !["self", "parent", "child", "spouse", "other"].includes(relation)
  )
    return "relation";
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  if (
    dob !== "" &&
    (typeof dob !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(dob) ||
      dob > "9999-12-31" ||
      dob < "0001-01-01" ||
      dob > today ||
      !Number.isFinite(Date.parse(dob)) ||
      new Date(dob).toISOString().slice(0, 10) !== dob)
  )
    return "dob";
  if (
    typeof gender !== "string" ||
    !["", "female", "male", "other"].includes(gender)
  )
    return "gender";
  if (
    typeof blood !== "string" ||
    (blood !== "" && !/^(A|B|AB|O)[+-]$/.test(blood))
  )
    return "blood";
  if (typeof address !== "string" || address.length > 300) return "address";
  if (
    typeof emergency !== "string" ||
    (emergency !== "" && !/^[6-9]\d{9}$/.test(emergency))
  )
    return "emergency";
  if (typeof history !== "string" || history.length > 1000) return "history";
  if (
    typeof photo !== "string" ||
    photo.length > 100000 ||
    (photo !== "" &&
      (!photo.startsWith("/9j/") ||
        !/^[/a-zA-Z0-9+]+=*$/.test(photo) ||
        Buffer.from(photo, "base64").subarray(-2).toString("hex") !== "ffd9"))
  )
    return "photo";
  return "";
}
export function familyRouter(
  db: Pool,
  sessionKey: (req: express.Request) => string,
) {
  const router = express.Router();
  router.use(express.json({ limit: "120kb" }));
  router.all(["/", "/:id", "/:id/activate"], async (req, res) => {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const fail = async (status: number, error: string) => {
        await client.query("ROLLBACK");
        return res.status(status).json({ error });
      };
      const account = (
        await client.query(
          `SELECT a.id FROM patient_access.accounts a
      JOIN patient_access.sessions s ON s.account_id=a.id WHERE s.digest=$1 AND s.expires_at>now()
      FOR UPDATE OF a`,
          [sessionKey(req)],
        )
      ).rows[0];
      if (!account || req.get("X-Account-Id") !== account.id)
        return fail(401, "expired");
      const owner = account.id;
      const { id } = req.params as { id?: string };
      const activate = req.path.endsWith("/activate");
      if (id && !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
        return fail(400, "id");
      if (activate && id && req.method === "POST") {
        const result = await client.query(
          `UPDATE patient_access.accounts a SET active_profile=CASE WHEN p.relation='self' THEN NULL ELSE p.id END
        FROM patient_access.profiles p WHERE a.id=$1 AND p.account_id=a.id AND p.id=$2`,
          [owner, id],
        );
        if (!result.rowCount) return fail(404, "missing");
      } else if (!activate && req.method === "DELETE" && id) {
        const upcoming = await client.query(
          "SELECT 1 FROM patient_access.appointments WHERE account_id=$1 AND member_id=$2 AND cancelled_at IS NULL AND starts_at>now() LIMIT 1",
          [owner, id],
        );
        if (upcoming.rowCount) return fail(409, "appointments");
        const result = await client.query(
          "DELETE FROM patient_access.profiles WHERE account_id=$1 AND id=$2 AND relation<>'self'",
          [owner, id],
        );
        if (!result.rowCount) return fail(404, "missing");
      } else if (
        !activate &&
        ((req.method === "POST" && !id) || (req.method === "PUT" && id))
      ) {
        const body = {
          dob: "",
          gender: "",
          blood: "",
          emergency: "",
          history: "",
          address: "",
          photo: "",
          ...req.body,
        };
        const error = validate(body);
        if (error) return fail(400, error);
        const values = [
          owner,
          body.name.trim(),
          body.relation,
          body.dob || null,
          body.gender,
          body.blood,
          body.address,
          body.emergency,
          body.history,
          body.photo,
        ];
        if (!id) {
          if (body.relation === "self") return fail(400, "relation");
          await client.query(
            `INSERT INTO patient_access.profiles(account_id,name,relation,dob,gender,blood,address,emergency,history,photo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
            values,
          );
        } else {
          const result = await client.query(
            `UPDATE patient_access.profiles SET name=$2,relation=$3,dob=$4,gender=$5,blood=$6,address=$7,emergency=$8,history=$9,photo=$10
         WHERE account_id=$1 AND id=$11 AND (relation='self')=($3='self')`,
            [...values, id],
          );
          if (!result.rowCount) return fail(404, "missing");
          if (body.relation === "self")
            await client.query(
              "UPDATE patient_access.accounts SET name=$2 WHERE id=$1",
              [owner, values[1]],
            );
        }
      } else if (req.method !== "GET" || id) return fail(405, "method");
      const { rows } = await client.query(
        `SELECT p.id,p.name,p.relation,coalesce(to_char(p.dob,'YYYY-MM-DD'),'') AS dob,
      p.gender,p.blood,p.address,p.emergency,p.history,p.photo,
      CASE WHEN a.active_profile IS NULL THEN p.relation='self' ELSE p.id=a.active_profile END AS active
      FROM patient_access.profiles p JOIN patient_access.accounts a ON a.id=p.account_id WHERE p.account_id=$1
      ORDER BY (p.relation='self') DESC,p.created_at,p.id`,
        [owner],
      );
      await client.query("COMMIT");
      return res.json({ profiles: rows });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
  return router;
}
