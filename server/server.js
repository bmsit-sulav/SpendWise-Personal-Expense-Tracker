require("dotenv").config();

const { createApp } = require("./app");

const supabaseApiKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
if (!process.env.SUPABASE_URL || !supabaseApiKey || !process.env.APP_ORIGIN) {
  throw new Error("Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and APP_ORIGIN before starting the server.");
}
if (process.env.NODE_ENV === "production" && !process.env.APP_ORIGIN.startsWith("https://")) {
  throw new Error("APP_ORIGIN must use HTTPS in production.");
}

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const server = createApp();
server.listen(port, host, () => {
  console.log(`SpendWise is available at http://${host}:${port}`);
});
