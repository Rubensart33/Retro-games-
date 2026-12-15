const ALLOWED_ORIGIN = "https://rubensart33.github.io";
const MAX_IMAGE_CHARS = 10 * 1024 * 1024;
const RESULT_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    platform: { type: "STRING", enum: ["PlayStation", "PlayStation 2", "PlayStation 3", "PlayStation 4", "PlayStation 5", "PSP", "PS Vita", "Xbox", "Xbox 360", "Xbox One", "Xbox Series X|S", "Nintendo Entertainment System", "Super Nintendo", "Nintendo 64", "GameCube", "Wii", "Wii U", "Nintendo Switch", "Game Boy", "Game Boy Advance", "Nintendo DS", "Nintendo 3DS", "PC", "Altro", "Non determinata"] },
    region: { type: "STRING" },
    language: { type: "STRING" },
    product_code: { type: "STRING" },
    edition: { type: "STRING" },
    confidence: { type: "NUMBER" },
    observations: { type: "ARRAY", items: { type: "STRING" } },
    needs_disc_photo: { type: "BOOLEAN" },
    additional_photos: { type: "ARRAY", items: { type: "STRING" } }
  },
  required: ["title", "platform", "region", "language", "product_code", "edition", "confidence", "observations", "needs_disc_photo", "additional_photos"]
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": ALLOWED_ORIGIN,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "vary": "Origin"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin && origin !== ALLOWED_ORIGIN) return json({ error: "Origine non autorizzata." }, 403);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": ALLOWED_ORIGIN,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "86400",
          "vary": "Origin"
        }
      });
    }
    if (request.method === "GET") return json({ ok: true, service: "Retro Game Market AI", configured: Boolean(env.GEMINI_API_KEY), model: "gemini-2.5-flash", platforms: "multi-platform" });
    if (request.method !== "POST") return json({ error: "Metodo non supportato. Usa GET per lo stato o POST per analizzare una foto." }, 405);
    if (!env.GEMINI_API_KEY) return json({ ok: false, code: "MISSING_GEMINI_API_KEY", error: "Backend non configurato: manca il secret GEMINI_API_KEY su Cloudflare. Aggiungilo in Workers & Pages > retro-game-market-ai > Settings > Variables and Secrets e fai Deploy." }, 503);

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Richiesta non valida." }, 400); }

    const imageData = body && body.imageData;
    if (typeof imageData !== "string" || imageData.length > MAX_IMAGE_CHARS) {
      return json({ error: "Immagine mancante o troppo grande (massimo circa 7 MB)." }, 400);
    }
    const match = imageData.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) return json({ error: "Formato immagine non supportato. Usa JPG, PNG o WebP." }, 400);
    const mimeType = match[1].toLowerCase() === "jpg" ? "image/jpeg" : "image/" + match[1].toLowerCase();
    const base64Data = match[2];

    const prompt = [
      "Sei uno specialista di videogiochi e collezionismo videoludico per tutte le piattaforme: Sony PlayStation, Microsoft Xbox, Nintendo e PC.",
      "Identifica il gioco mostrato nella fotografia della copertina o confezione.",
      "Leggi solo informazioni realmente visibili. Non inventare titolo, codice, regione o lingua.",
      "Se la foto non permette un'identificazione affidabile, scrivi 'Non identificato' nel titolo e spiega i dubbi nelle osservazioni.",
      "Riconosci la piattaforma leggendo il logo sulla confezione, il formato della custodia, il marchio e gli altri indizi visivi. Scegli una piattaforma dall’elenco previsto solo quando ci sono prove visive; altrimenti Non determinata. Non confondere edizioni o generazioni.",
      "La confidenza è un numero da 0 a 1.",
      "Non valutare i graffi del disco da una foto della copertina. Se serve controllare il disco, imposta needs_disc_photo=true.",
      "Non stimare prezzi e non inventare dati di mercato: questa chiamata serve esclusivamente al riconoscimento."
    ].join(" ");

    try {
      const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
      const aiResponse = await fetch(url, {
        method: "POST",
        headers: {
          "x-goog-api-key": env.GEMINI_API_KEY,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }, { inlineData: { mimeType, data: base64Data } }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: RESULT_SCHEMA,
            temperature: 0.1,
            maxOutputTokens: 700
          }
        })
      });
      const payload = await aiResponse.json();
      if (!aiResponse.ok) {
        const message = payload?.error?.message || "Il servizio Gemini non ha completato l'analisi.";
        return json({ error: message }, 502);
      }
      const outputText = payload?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
      if (!outputText) return json({ error: "La risposta AI era vuota. Riprova con una foto più nitida." }, 502);
      let result;
      try { result = JSON.parse(outputText); }
      catch { return json({ error: "Non è stato possibile leggere il risultato AI." }, 502); }
      return json({ ok: true, result });
    } catch {
      return json({ error: "Errore di collegamento a Gemini. Riprova tra poco." }, 502);
    }
  }
};
