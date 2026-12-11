export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json().catch(() => ({}));
    const email = body.email;
    const amount = body.amount || 1000;
    const phone = body.phone;
    const fullName = body.fullName || body.name || "";
    const reference = body.reference || "CV-" + Date.now() + "-" + Math.random().toString(36).slice(2,8).toUpperCase();

    const SUPABASE_URL = (env.SUPABASE_URL || "https://ddphceczftsgudgeuraq.supabase.co").replace(/\/$/, "");
    const SUPABASE_KEY = env.SUPABASE_SERVICE_KEY || "";
    const authHeaders = SUPABASE_KEY.startsWith("sb_secret_")
      ? { "apikey": SUPABASE_KEY }
      : { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY };

    try {
      await fetch(SUPABASE_URL + "/rest/v1/orders", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json", "Prefer": "return=representation" },
        body: JSON.stringify({ reference, email, phone, amount, status: "pending" })
      });
    } catch(e) { console.log("insert order error", e.message); }

    const res = await fetch("https://api.saspay.com/payments", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + env.SASPAY_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, amount, reference, phone, full_name: fullName })
    });

    const data = await res.json();
    console.log("SasPay create:", JSON.stringify(data));
    const saspayId = data.id || data.transaction_id || data.data?.id;

    if (saspayId && reference) {
      try {
        await fetch(SUPABASE_URL + "/rest/v1/orders?reference=eq." + reference, {
          method: "PATCH",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({ saspay_payment_id: String(saspayId) })
        });
      } catch(e) {}
    }

    return Response.json({
      pushed: true,
      reference,
      payment_url: data.payment_url || data.checkout_url || data.data?.payment_url,
      checkout_url: data.checkout_url || data.payment_url || data.data?.payment_url,
      saspay_id: saspayId
    });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
