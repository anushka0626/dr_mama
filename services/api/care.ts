import express from "express";
import type { Pool } from "pg";
const uuid = (s: unknown) =>
  typeof s === "string" &&
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
const validDay = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  s >= "0001-01-01" &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
const text = (s: unknown, n: number) =>
  typeof s === "string" && s.length <= n && !s.includes("\0");
function readAttachment(mime: string, data: unknown) {
  if (typeof data !== "string" || data.length > 6990508) return null;
  const bytes = Buffer.from(data, "base64");
  if (bytes.length > 5242880 || bytes.toString("base64") !== data) return null;
  if (
    mime === "application/pdf" &&
    bytes.subarray(0, 5).toString() === "%PDF-" &&
    bytes.subarray(-1024).includes("%%EOF")
  )
    return bytes;
  if (
    mime === "image/jpeg" &&
    bytes.subarray(0, 3).toString("hex") === "ffd8ff" &&
    bytes.subarray(-2).toString("hex") === "ffd9"
  )
    return bytes;
  if (
    mime === "image/png" &&
    bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
    bytes.subarray(-8, -4).toString() === "IEND"
  )
    return bytes;
  return null;
}
export function careRouter(db: Pool, key: (req: express.Request) => string) {
  const router = express.Router();
  router.use(express.json({ limit: "7mb" }));
  router.all(
    ["/alerts", "/:member", "/:member/:resource", "/:member/:resource/:id"],
    async (req, res) => {
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        const fail = async (status: number, error: string) => {
          await client.query("ROLLBACK");
          return res.status(status).json({ error });
        };
        const finish = async (result: object) => {
          await client.query("COMMIT");
          return res.json(result);
        };
        const owner = (
          await client.query(
            "SELECT account_id FROM patient_access.sessions WHERE digest=$1 AND expires_at>now()",
            [key(req)],
          )
        ).rows[0]?.account_id;
        if (!owner || req.get("X-Account-Id") !== owner)
          return fail(401, "expired");
        if (req.method === "GET" && req.path === "/alerts") {
          const { rows } = await client.query(
            `SELECT e.id,e.due,pl.kind,pl.member_id FROM patient_access.events e
     JOIN patient_access.plans pl ON e.plan_id=pl.id JOIN patient_access.profiles p ON p.id=pl.member_id
     WHERE p.account_id=$1 AND e.state='pending' AND (e.due>=date_trunc('day',now(),'Asia/Kolkata') OR pl.kind='followup')
     ORDER BY e.due`,
            [owner],
          );
          return finish({ alerts: rows });
        }
        const { member, resource, id } = req.params as {
          member: string;
          resource?: string;
          id?: string;
        };
        if (!uuid(member) || (id && !uuid(id))) return fail(400, "invalid");
        const profile = await client.query(
          "SELECT id FROM patient_access.profiles WHERE account_id=$1 AND id=$2 FOR UPDATE",
          [owner, member],
        );
        if (!profile.rowCount) return fail(404, "missing");
        const body = req.body ?? {};
        const today = new Date(Date.now() + 19800000)
          .toISOString()
          .slice(0, 10);
        if (req.method === "GET" && !resource) {
          const records = (
            await client.query(
              `SELECT id,doctor,visited::text,notes,mime FROM patient_access.records
      WHERE member_id=$1 ORDER BY visited DESC,created_at DESC`,
              [member],
            )
          ).rows;
          const plans = (
            await client.query(
              `SELECT p.id,p.record_id,p.kind,p.title,p.instructions,p.starts::text,p.days,p.times,
     json_agg(json_build_object('id',e.id,'due',e.due,'state',e.state) ORDER BY e.due) AS events
     FROM patient_access.plans p JOIN patient_access.events e ON e.plan_id=p.id WHERE p.member_id=$1 GROUP BY p.id ORDER BY p.starts,p.title`,
              [member],
            )
          ).rows;
          const visits = (
            await client.query(
              `SELECT a.id,a.starts_at,c.doctor,c.address,c.listing_id FROM patient_access.appointments a
      JOIN appointment_clinics c USING(listing_id) WHERE a.member_id=$1 AND a.cancelled_at IS NULL AND a.starts_at<=now() ORDER BY a.starts_at DESC`,
              [member],
            )
          ).rows;
          return finish({ records, plans, visits });
        }
        if (req.method === "GET" && resource === "records" && id) {
          const record = (
            await client.query(
              "SELECT mime,attachment FROM patient_access.records WHERE member_id=$1 AND id=$2 AND mime IS NOT NULL",
              [member, id],
            )
          ).rows[0];
          if (!record) return fail(404, "missing");
          return finish({
            mime: record.mime,
            data: record.attachment.toString("base64"),
          });
        }
        if (req.method === "POST" && resource === "records" && !id) {
          const {
            doctor,
            visited,
            notes = "",
            mime = null,
            data = null,
          } = body;
          if (!text(doctor, 120) || !doctor.trim() || !text(notes, 1600))
            return fail(400, "fields");
          if (!validDay(visited) || visited > today)
            return fail(400, "visited");
          const file = mime ? readAttachment(mime, data) : null;
          if (!file && (mime !== null || data !== null))
            return fail(400, "file");
          const result = await client.query(
            "INSERT INTO patient_access.records(member_id,doctor,visited,notes,mime,attachment) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
            [member, doctor.trim(), visited, notes.trim(), mime, file],
          );
          return finish(result.rows[0]);
        }
        if (req.method === "POST" && resource === "plans" && !id) {
          const {
            title,
            kind,
            instructions = "",
            starts,
            days,
            times,
            record_id = null,
          } = body;
          if (
            !["medicine", "followup"].includes(kind) ||
            !text(title, 120) ||
            !title.trim() ||
            !text(instructions, 300)
          )
            return fail(400, "fields");
          if (
            !validDay(starts) ||
            starts < today ||
            !Number.isInteger(days) ||
            days < 1 ||
            days > 90
          )
            return fail(400, "dates");
          if (
            !Array.isArray(times) ||
            !times.length ||
            times.length > 4 ||
            new Set(times).size !== times.length ||
            times.some(
              (v) =>
                typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v),
            ) ||
            (kind === "followup" && (days !== 1 || times.length !== 1))
          )
            return fail(400, "time");
          if (
            record_id !== null &&
            (!uuid(record_id) ||
              !(
                await client.query(
                  "SELECT 1 FROM patient_access.records WHERE member_id=$1 AND id=$2",
                  [member, record_id],
                )
              ).rowCount)
          )
            return fail(404, "missing");
          const plan = (
            await client.query(
              `INSERT INTO patient_access.plans(member_id,record_id,kind,title,instructions,starts,days,times)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
              [
                member,
                record_id,
                kind,
                title.trim(),
                instructions.trim(),
                starts,
                days,
                times.sort(),
              ],
            )
          ).rows[0];
          const events = await client.query(
            `INSERT INTO patient_access.events(plan_id,due)
     SELECT $1,due FROM (SELECT (($2::date+n)+clock::time) AT TIME ZONE 'Asia/Kolkata' AS due
     FROM generate_series(0,$3::int-1) n CROSS JOIN unnest($4::text[]) clock) slots WHERE due>now()`,
            [plan.id, starts, days, times],
          );
          if (!events.rowCount) return fail(400, "future");
          return finish(plan);
        }
        if (req.method === "PUT" && resource === "events" && id) {
          if (!["pending", "done", "skipped"].includes(body.state))
            return fail(400, "invalid");
          const result = await client.query(
            `UPDATE patient_access.events e SET state=$3 FROM patient_access.plans p
      WHERE e.id=$1 AND e.plan_id=p.id AND p.member_id=$2`,
            [id, member, body.state],
          );
          if (!result.rowCount) return fail(404, "missing");
          return finish({ ok: true });
        }
        if (
          req.method === "DELETE" &&
          id &&
          (resource === "plans" || resource === "records")
        ) {
          const result = await client.query(
            "DELETE FROM patient_access." +
              resource +
              " WHERE id=$1 AND member_id=$2",
            [id, member],
          );
          if (!result.rowCount) return fail(404, "missing");
          return finish({ ok: true });
        }
        return fail(405, "method");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
  );
  return router;
}
