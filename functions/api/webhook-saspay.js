export async function onRequest(context) {
  const { request, env } = context;
  try {
    const rawBody = await request.text();
    const timestamp = request.headers.get("X-Webhook-Timestamp") || "";
    const signature = (request.headers.get("X-Webhook-Signature") || "").toLowerCase();

    if (env.SASPAY_WEBHOOK_SECRET && signature && timestamp) {
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey("raw", encoder.encode(env.SASPAY_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(timestamp + "." + rawBody));
      const expected = [...new Uint8Array(sigBuffer)].map(b => b.toString(16).padStart(2, "0")).join("");
      if (expected !== signature) return new Response("Invalid signature", { status: 401 });
      const ts = parseInt(timestamp, 10);
      if (isNaN(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return new Response("Stale webhook", { status: 400 });
    }

    const data = rawBody ? JSON.parse(rawBody) : {};
    console.log("Webhook SasPay reçu:", data);

    const SUPABASE_URL = env.SUPABASE_URL || "https://qjtaqbdjkjgzyyvmhz.supabase.co";
    const SUPABASE_KEY = env.SUPABASE_SERVICE_KEY;

    const authHeaders = SUPABASE_KEY && SUPABASE_KEY.startsWith("sb_secret_")
      ? { "apikey": SUPABASE_KEY }
      : { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY };

    const reference = data.reference || data.data?.reference || data.transaction?.reference || data.metadata?.reference;
    const saspayId = data.data?.id || data.transaction_id || data.id;
    const event = (data.event || data.type || "").toString().toLowerCase();
    const status = (data.status || data.data?.status || data.transaction?.status || "").toString().toLowerCase();

    const isPaid = status === "success" || status === "paid" || status === "completed" || event.includes("success") || event.includes("paid");
    const isFailed = status === "failed" || status === "cancelled" || status === "expired" || event.includes("failed");

    if (!isPaid && !isFailed) return new Response("ok", { status: 200 });

    let query = "";
    if (reference) query = `reference=eq.${reference}`;
    else if (saspayId) query = `saspay_payment_id=eq.${saspayId}`;
    else return new Response("ok", { status: 200 });

    const newStatus = isPaid ? "paid" : "failed";

    const updateRes = await fetch(`${SUPABASE_URL}/rest/v1/orders?${query}`, {
      method: "PATCH",
      headers: { ...authHeaders, "Content-Type": "application/json", "Prefer": "return=representation" },
      body: JSON.stringify({ status: newStatus })
    });

    const updated = await updateRes.json();
    console.log("Updated:", JSON.stringify(updated));

    return new Response("ok", { status: 200 });
  } catch (e) {
    console.log("Webhook error", e.message);
    return new Response("error", { status: 500 });
  }
}
