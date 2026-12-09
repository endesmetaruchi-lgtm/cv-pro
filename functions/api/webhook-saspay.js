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

    const SUPABASE_URL = env.SUPABASE_URL || "https://qjtaqbdjkjgzfyyvrmhz.supabase.co";
    const SUPABASE_KEY = env.SUPABASE_SERVICE_KEY;

    // sb_secret_ ne passe pas en Bearer, on envoie juste apikey
    const authHeaders = SUPABASE_KEY && SUPABASE_KEY.startsWith("sb_secret_")
      ? { "apikey": SUPABASE_KEY }
      : { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY };

    const reference = data.reference || data.data?.reference || data.transaction?.reference || data.metadata?.reference;
    const event = (data.event || data.type || "").toString().toLowerCase();
    const status = (data.status || data.data?.status || data.transaction?.status || "").toString().toLowerCase();
    const amount = parseFloat(data.net_amount || data.amount || data.data?.net_amount || data.data?.amount || 1000);
    const phone = data.phone || data.payer_phone || data.customer_phone || data.msisdn || "";
    const isPaid = status === "success" || status === "paid" || status === "completed" || event.includes("success");
    const isFailed = status === "failed" || status === "cancelled" || status === "expired" || event.includes("failed");

    if (reference && SUPABASE_URL && SUPABASE_KEY) {
      let res = await fetch(SUPABASE_URL + "/rest/v1/orders?reference=eq." + encodeURIComponent(reference), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders, "Prefer": "return=representation" },
        body: JSON.stringify({ status: isPaid ? "paid" : isFailed ? "failed" : "pending" })
      });
      let updated = await res.json();
      console.log("Updated by ref:", updated);

      if (isPaid && (!updated || updated.length === 0)) {
        let pendingRes = await fetch(SUPABASE_URL + "/rest/v1/orders?status=eq.pending&amount=eq." + amount + "&order=created_at.desc&limit=1", {
          headers: { ...authHeaders }
        });
        let pending = await pendingRes.json();
        console.log("Pending trouvé:", pending);

        if (pending && pending.length > 0) {
          await fetch(SUPABASE_URL + "/rest/v1/orders?reference=eq." + encodeURIComponent(pending[0].reference), {
            method: "PATCH",
            headers: { "Content-Type": "application/json", ...authHeaders, "Prefer": "return=minimal" },
            body: JSON.stringify({ status: "paid" })
          });
        } else {
          await fetch(SUPABASE_URL + "/rest/v1/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders, "Prefer": "return=minimal" },
            body: JSON.stringify({ reference: reference, amount: amount, status: "paid", phone: phone })
          });
        }
      }
    }
    return new Response("OK", { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response("OK", { status: 200 });
  }
}
