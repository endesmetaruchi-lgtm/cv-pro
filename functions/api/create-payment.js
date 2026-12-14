export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json().catch(() => ({}));
    const email = body.email;
    const amount = body.amount || 1000;
    const phone = body.phone;
    const fullName = body.fullName || body.name || "";
    const reference = body.reference || "CV-" + Date.now() + "-" + Math.random().toString(36).slice(2,8).toUpperCase();

    console.log("START ref=" + reference + " amount=" + amount + " email=" + email);

    const SUPABASE_URL = (env.SUPABASE_URL || "https://ddphceczftsgudgeuraq.supabase.co").replace(/\/$/, "");
    const SUPABASE_KEY = env.SUPABASE_SERVICE_KEY || "";
    const authHeaders = SUPABASE_KEY.startsWith("sb_secret_")
      ? { "apikey": SUPABASE_KEY }
      : { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY };

    // 1. On garde la commande dans Supabase en pending, comme avant
    try {
      const ins = await fetch(SUPABASE_URL + "/rest/v1/orders", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json", "Prefer": "return=representation" },
        body: JSON.stringify({ reference, email, phone, amount, status: "pending" })
      });
      console.log("INSERT orders status=" + ins.status + " " + (await ins.text()).slice(0,300));
    } catch(e) { console.log("insert order error", e.message); }

    // 2. MEILLEUR TEST : on renvoie le lien MeSomb test
    // Remplace le lien ci-dessous par TON lien copié dans le bloc-notes
    const MESOMB_LINK = env.MESOMB_PAYMENT_LINK || "https://pay.mesomb.com/l/test_kMK1JisvqJc0Adv";

    return Response.json({
      pushed: false,
      reference,
      checkout_url: MESOMB_LINK,
      payment_url: MESOMB_LINK,
      amount,
      currency: "XAF"
    });
  } catch (e) {
    console.log("ERROR " + e.message);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
