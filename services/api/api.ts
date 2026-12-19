import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import pg from "pg";
import { auth } from "./auth.ts";
import { loadVoiceConfig, voiceRouter } from "./src/modules/voice/index.ts";
// @ts-expect-error Shared native ESM config used by the migration runner.
import { config } from "./db.mjs";

export const db = new pg.Pool({ ...config, max: 6 });
db.on("error", () => console.error("Lost idle database connection"));
export const app = express();
app.disable("x-powered-by");
app.use(
  cors({
    credentials: true,
    origin: [/^http:\/\/(localhost|127\.0\.0\.1):(8094|8081)$/],
  }),
);
app.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api/auth", auth);
const voice = loadVoiceConfig();
app.get("/api/voice/status", (_req, res) => {
  res.json({
    sample: voice.sttProvider === "mock",
    silent: voice.ttsProvider === "mock",
    external: !voice.mockMode,
  });
});
app.use("/api/voice", voiceRouter);
const columns =
  "id, ARRAY[name_mr,name_en] AS name, area,specialty,degree,hours,fee,demo_fee,hospital,sample,address,source_file,source_page,unverified,languages,windows,landmark,latitude,longitude";
const validId = (v: unknown): v is string =>
  typeof v === "string" && /^(0|[1-9]\d{0,8})$/.test(v);

app.get("/health", async (_req, res) => {
  await db.query("SELECT 1 FROM public_directory LIMIT 1");
  res.json({ status: "ok" });
});
app.get("/api/catalog", async (_req, res) => {
  const [areas, specialties] = await Promise.all(
    ["areas", "specialties"].map((table) =>
      db.query(
        "SELECT id, ARRAY[name_mr,name_en] AS name FROM " +
          table +
          " ORDER BY id",
      ),
    ),
  );
  res.json({ areas: areas.rows, specialties: specialties.rows });
});
app.get("/api/providers", async (req, res) => {
  const { area, kind = "all", specialty = "0", q = "", ids } = req.query;
  if (ids !== undefined) {
    const values = typeof ids === "string" ? ids.split(",") : [];
    if (
      !values.length ||
      values.length > 100 ||
      !values.every(validId) ||
      Object.keys(req.query).length !== 1
    ) {
      res.status(400).json({ error: "Invalid provider IDs" });
      return;
    }
    const result = await db.query(
      "SELECT " +
        columns +
        " FROM discovery WHERE id=ANY($1::int[]) ORDER BY array_position($1::int[],id)",
      [values],
    );
    res.json(result.rows);
    return;
  }
  if (
    (area !== "pilot" && !validId(area)) ||
    !validId(specialty) ||
    typeof q !== "string" ||
    q.length > 120 ||
    typeof kind !== "string" ||
    !["all", "hospital", "doctor"].includes(kind)
  ) {
    res.status(400).json({ error: "Invalid search parameters" });
    return;
  }
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const result = await db.query(
    `SELECT ${columns} FROM discovery
 WHERE (($1::int IS NULL AND area IN(0,1)) OR area=$1) AND ($2::int=0 OR specialty=$2)
 AND ($3::text='all' OR hospital=($3='hospital'))
 AND NOT EXISTS (SELECT FROM unnest($4::text[]) AS word WHERE strpos(terms,word)=0)
 ORDER BY sample,id`,
    [area === "pilot" ? null : area, specialty, kind, words],
  );
  res.json(result.rows);
});
app.get("/api/providers/:id/slots", async (req, res) => {
  if (!validId(req.params.id))
    return res.status(400).json({ error: "invalid" });
  const { rows } = await db.query(
    "SELECT starts_at FROM demo_slots WHERE listing_id=$1 ORDER BY starts_at",
    [req.params.id],
  );
  return res.json({ duration: 15, slots: rows.map((r) => r.starts_at) });
});
app.get("/api/providers/:id", async (req, res) => {
  if (!validId(req.params.id)) {
    res.status(400).json({ error: "Invalid ID" });
    return;
  }
  const { rows } = await db.query(
    "SELECT " + columns + ", phones FROM discovery WHERE id=$1",
    [req.params.id],
  );
  if (!rows.length) {
    res.status(404).json({ error: "Listing unavailable" });
    return;
  }
  res.json(rows[0]);
});
const onError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status === 400 || error.status === 413) {
    res.status(error.status).json({ error: "invalid" });
    return;
  }
  console.error("Directory request failed", error.code ?? error.name);
  res.status(503).json({ error: "Directory unavailable" });
};
app.use(onError);
