const { createHandler } = require("../server/app");

if (
  !process.env.SUPABASE_URL ||
  !(process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY)
) {
  throw new Error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the Vercel project environment.");
}

const handler = createHandler();

module.exports = (request, response) => {
  const url = new URL(request.url, "http://localhost");
  const apiPath = url.searchParams.get("__spendwise_path");
  if (apiPath !== null) {
    url.searchParams.delete("__spendwise_path");
    const query = url.searchParams.toString();
    request.url = `/api/${apiPath.replace(/^\/+/, "")}${query ? `?${query}` : ""}`;
  }
  return handler(request, response);
};
