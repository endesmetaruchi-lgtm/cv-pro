export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const reference = "CV" + Date.now();
    const montant = body.amount || 1000;
    const whatsapp = body.whatsapp || "";
    const email = body.email || "";
    const nom = body.nom || "";
    const modele = body.modele || 1;

    // 1. Enregistrer dans Supabase
    await fetch(`${env.SUPABASE_URL}/rest/v1/paiements`, {
      method: "POST",
      headers: {
        "apikey": env.SUPABASE_SERVICE_KEY,
        "Authorization": `Bearer ${env.SUPABASE_SERVICE_KEY}`,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
        reference: reference,
        whatsapp: whatsapp,
        email: email,
        nom: nom,
        modele: modele,
        montant: montant,
        statut: "en_attente"
      })
    });

    // 2. Renvoyer le lien Saspay
    return Response.json({
      checkout_url: "https://link.saspay.me/jqelvk4atsq",
      reference: reference,
      amount: montant
    });
  } catch(e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
