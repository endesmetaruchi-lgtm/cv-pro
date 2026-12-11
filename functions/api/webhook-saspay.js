export async function onRequestPost(context) {
  const { request, env } = context;
  const data = await request.json().catch(() => ({}));
  const reference = data.data?.reference || data.reference;
  const event = data.event || "";
  if (event !== "transaction.success" || !reference) {
    return new Response("ignore", { status: 200 });
  }
  const SUPABASE_URL = env.SUPABASE_URL.replace(/\/$/, "");
  const SUPABASE_KEY = env.SUPABASE_SERVICE_KEY;
  const authHeaders = SUPABASE_KEY && SUPABASE_KEY.startsWith("sb_secret_")
    ? { "apikey": SUPABASE_KEY }
    : { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY };

  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?reference=eq.${reference}`, {
    method: "PATCH",
    headers: { ...authHeaders, "Content-Type": "application/json", "Prefer": "return=representation" },
    body: JSON.stringify({ status: "paid" })
  });
  console.log("Webhook update", reference, res.status, await res.text());
  return new Response("ok", { status: 200 });
}
