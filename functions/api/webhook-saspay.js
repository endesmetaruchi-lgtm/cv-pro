export async function onRequest(context) {
  const { request, env } = context;
  const data = await request.json().catch(() => ({}));
  console.log("Webhook:", JSON.stringify(data));

  const SUPABASE_URL = env.SUPABASE_URL;
  const SUPABASE_KEY = env.SUPABASE_SERVICE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;

  const reference = data.reference || data.data?.reference;
  const status = (data.status || data.data?.status || "").toUpperCase();
  const event = (data.event || "").toLowerCase();

  const isPaid = status === "SUCCESS" || event.includes("success");

  if (reference && isPaid && SUPABASE_URL && SUPABASE_KEY) {
    await fetch(`${SUPABASE_URL}/rest/v1/orders?reference=eq.${reference}`, {
      method: "PATCH",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + SUPABASE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ status: "paid" })
    });
  }

  return new Response("ok", { status: 200 });
}
