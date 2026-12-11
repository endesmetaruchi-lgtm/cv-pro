export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const { email, amount, reference, phone, fullName } = await request.json();

    const SUPABASE_URL = env.SUPABASE_URL || "https://ddphceczftsgudgeuraq.supabase.co";
    const SUPABASE_KEY = env.SUPABASE_SERVICE_KEY;

    const authHeaders = SUPABASE_KEY && SUPABASE_KEY.startsWith("sb_secret_")
      ? { "apikey": SUPABASE_KEY }
      : { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY };

    const res = await fetch("https://api.saspay.com/payments", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.SASPAY_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, amount, reference, phone, full_name: fullName })
    });

    const data = await res.json();
    console.log("SasPay create:", JSON.stringify(data));

    const saspayId = data.id || data.transaction_id || data.data?.id;

    if (saspayId && reference) {
      await fetch(`${SUPABASE_URL}/rest/v1/orders?reference=eq.${reference}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ saspay_payment_id: String(saspayId) })
      });
    }

    return Response.json({
      payment_url: data.payment_url || data.checkout_url || data.data?.payment_url,
      saspay_id: saspayId
    });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
