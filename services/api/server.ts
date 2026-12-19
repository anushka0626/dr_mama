import { app, db } from "./api.ts";
const server = app.listen(4100, "127.0.0.1", () =>
  console.log("Directory API http://127.0.0.1:4100"),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => server.close(() => db.end()));
