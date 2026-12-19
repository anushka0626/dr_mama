export const config = {
  host: "127.0.0.1",
  port: 54329,
  database: "doctormama",
  user: "directory_reader",
  password: process.env.API_PASSWORD,
  connectionTimeoutMillis: 3000,
  statement_timeout: 4000,
};
