export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const reference = "CV" + Date.now();
    const montant = body.amount || 1000;

    await fetch(`${env.SUPABASE_URL}/rest/v1/orders`, {
      method: "POST",
      headers: {
        "apikey": env.SUPABASE_SERVICE_KEY,
        "Authorization": `Bearer ${env.SUPABASE_SERVICE_KEY}`,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
        reference: reference,
        phone: body.phone || body.whatsapp || "",
        amount: montant,
        status: "pending"
      })
    });

    return Response.json({
      checkout_url: "https://link.saspay.me/jqelvk4atsq",
      reference: reference,
      amount: montant
    });
  } catch(e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
