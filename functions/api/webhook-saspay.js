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

    const reference = data.reference || data.data?.reference || data.transaction?.reference || data.metadata?.reference;
    const event = (data.event || data.type || "").toString().toLowerCase();
    const status = (data.status || data.data?.status || data.transaction?.status || "").toString().toLowerCase();
    const isPaid = status === "success" || status === "paid" || status === "completed" || event.includes("success");
    const isFailed = status === "failed" || status === "cancelled" || status === "expired" || event.includes("failed");

    if (reference && env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY) {
      await fetch(env.SUPABASE_URL + "/rest/v1/orders?reference=eq." + encodeURIComponent(reference), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "apikey": env.SUPABASE_SERVICE_KEY, "Authorization": "Bearer " + env.SUPABASE_SERVICE_KEY, "Prefer": "return=minimal" },
        body: JSON.stringify({ status: isPaid ? "paid" : isFailed ? "failed" : "pending" })
      });
    }
    return new Response("OK", { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response("OK", { status: 200 });
  }
}
