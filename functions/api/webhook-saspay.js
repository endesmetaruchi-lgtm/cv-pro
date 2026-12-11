export async function onRequest(context) {
  const { request, env } = context;
  const data = await request.json().catch(() => ({}));
  console.log("Webhook:", JSON.stringify(data));

  const SUPABASE_URL = env.SUPABASE_URL?.replace(/\/$/, "");
  const SUPABASE_KEY = env.SUPABASE_SERVICE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;

  const rawRef = data.reference || data.data?.reference || data.transaction_id || data.data?.transaction_id || data.external_reference || data.data?.external_reference || "";
  const reference = rawRef.replace(/-/g, "");
  const status = (data.status || data.data?.status || "").toUpperCase();
  const event = (data.event || data.data?.event || "").toLowerCase();
  const isPaid = status === "SUCCESS" || status === "PAID" || event.includes("success") || event.includes("paid");

  if (reference && isPaid && SUPABASE_URL && SUPABASE_KEY) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?reference=eq.${reference}`, {
      method: "PATCH",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + SUPABASE_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=representation"
      },
      body: JSON.stringify({ status: "paid" })
    });
    console.log("Supabase update:", res.status, await res.text());
  }

  return new Response("ok", { status: 200 });
}
