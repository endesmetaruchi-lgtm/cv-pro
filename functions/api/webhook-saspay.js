export async function onRequestPost(context) {
  const { request, env } = context;
  const data = await request.json().catch(() => ({}));
  const reference = data.data?.reference || data.reference;
  if (data.event !== "transaction.success" || !reference) {
    return new Response("ignore", { status: 200 });
  }
  const SUPABASE_URL = env.SUPABASE_URL.replace(/\/$/, "");
  const KEY = env.SUPABASE_SERVICE_KEY;
  const headers = KEY.startsWith("sb_secret_")
    ? { "apikey": KEY, "Content-Type": "application/json", "Prefer": "return=representation" }
    : { "apikey": KEY, "Authorization": "Bearer " + KEY, "Content-Type": "application/json", "Prefer": "return=representation" };
  const res = await fetch(SUPABASE_URL + "/rest/v1/orders?reference=eq." + reference, {
    method: "PATCH", headers, body: JSON.stringify({ status: "paid" })
  });
  console.log("UPDATE", reference, res.status, await res.text());
  return new Response("ok", { status: 200 });
}
