import express from "express";
import type { Pool } from "pg";

const uuid = (v: unknown) =>
  typeof v === "string" &&
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const summary = `SELECT a.id,a.listing_id,a.member_id,a.starts_at,a.revision,c.doctor,c.address,p.name AS member,
 CASE WHEN a.cancelled_at IS NOT NULL THEN 'cancelled' WHEN a.starts_at<=now() THEN 'past' ELSE 'upcoming' END AS status
 FROM patient_access.appointments a JOIN appointment_clinics c ON c.listing_id=a.listing_id
 JOIN patient_access.profiles p ON p.id=a.member_id WHERE a.account_id=$1`;

export function appointmentRouter(
  db: Pool,
  sessionKey: (req: express.Request) => string,
) {
  const router = express.Router();
  router.all(["/", "/:id/cancel", "/:id/reschedule"], async (req, res) => {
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
      if (req.method === "GET" && !id) {
        const { rows } = await client.query(
          summary +
            ` ORDER BY (a.cancelled_at IS NULL AND a.starts_at>now()) DESC,
       CASE WHEN a.starts_at>now() AND a.cancelled_at IS NULL THEN a.starts_at END ASC,a.starts_at DESC`,
          [owner],
        );
        await client.query("COMMIT");
        return res.json({ appointments: rows });
      }
      if (req.method !== "POST") return fail(405, "method");
      const body = req.body ?? {};
      let listing = body.listing;
      let member = body.member;
      let visitId = id;
      let current;
      if (id) {
        if (!uuid(id)) return fail(400, "invalid");
        current = (
          await client.query(
            `SELECT listing_id,member_id,revision,starts_at,
        (cancelled_at IS NULL AND starts_at>now()) AS editable
        FROM patient_access.appointments WHERE account_id=$1 AND id=$2 FOR UPDATE`,
            [owner, id],
          )
        ).rows[0];
        if (!current) return fail(404, "missing");
        if (!current.editable || body.revision !== current.revision)
          return fail(409, "changed");
        listing = current.listing_id;
        member = current.member_id;
      }
      if (id && req.path.replace(/\/$/, "").endsWith("/cancel")) {
        await client.query(
          "UPDATE patient_access.appointments SET cancelled_at=now(),modified_at=now(),revision=revision+1 WHERE id=$1",
          [id],
        );
      } else {
        if (
          !uuid(member) ||
          !Number.isSafeInteger(listing) ||
          listing < 0 ||
          listing > 2147483647 ||
          typeof body.start !== "string" ||
          !Number.isFinite(Date.parse(body.start)) ||
          new Date(body.start).toISOString() !== body.start
        )
          return fail(400, "invalid");
        if (
          !id &&
          !(
            await client.query(
              "SELECT 1 FROM patient_access.profiles WHERE id=$1 AND account_id=$2",
              [member, owner],
            )
          ).rowCount
        )
          return fail(404, "member");
        const slot = (
          await client.query(
            "SELECT provider_id FROM demo_slots WHERE listing_id=$1 AND starts_at=$2",
            [listing, body.start],
          )
        ).rows[0];
        if (!slot) return fail(409, "unavailable");
        if (id) {
          await client.query(
            "UPDATE patient_access.appointments SET starts_at=$1,modified_at=now(),revision=revision+1 WHERE id=$2",
            [body.start, id],
          );
        } else {
          visitId = (
            await client.query(
              `INSERT INTO patient_access.appointments(account_id,member_id,listing_id,provider_id,starts_at)
        VALUES ($1,$2,$3,$4,$5) RETURNING id`,
              [owner, member, listing, slot.provider_id, body.start],
            )
          ).rows[0].id;
        }
      }
      const { rows } = await client.query(summary + " AND a.id=$2", [
        owner,
        visitId,
      ]);
      await client.query("COMMIT");
      return res.status(id ? 200 : 201).json({ appointment: rows[0] });
    } catch (error) {
      await client.query("ROLLBACK");
      const pgError = error as { code?: string; constraint?: string };
      if (pgError.code === "23505")
        return res
          .status(409)
          .json({
            error:
              pgError.constraint === "patient_time" ? "overlap" : "unavailable",
          });
      throw error;
    } finally {
      client.release();
    }
  });
  return router;
}
