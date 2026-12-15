const ALLOWED_ORIGIN = "https://rubensart33.github.io";
const MAX_IMAGE_CHARS = 10 * 1024 * 1024;

const resultSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    platform: { type: "string", enum: ["PlayStation 2", "Non determinata"] },
    region: { type: "string" },
    language: { type: "string" },
    product_code: { type: "string" },
    edition: { type: "string" },
    confidence: { type: "number" },
    observations: { type: "array", items: { type: "string" } },
    needs_disc_photo: { type: "boolean" },
    additional_photos: { type: "array", items: { type: "string" } }
  },
  required: [
    "title", "platform", "region", "language", "product_code",
    "edition", "confidence", "observations", "needs_disc_photo",
    "additional_photos"
  ]
};

function json(data, status = 200, origin = ALLOWED_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "vary": "Origin"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN;

    if (request.method === "OPTIONS") {
      if (origin && origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": allowedOrigin,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "86400",
          "vary": "Origin"
        }
      });
    }

    if (origin && origin !== ALLOWED_ORIGIN) return json({ error: "Origine non autorizzata." }, 403);
    if (request.method !== "POST") return json({ error: "Usa POST." }, 405);
    if (!env.OPENAI_API_KEY) return json({ error: "Backend non configurato: manca la chiave AI." }, 503);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Richiesta non valida." }, 400);
    }

    const imageData = body && body.imageData;
    if (typeof imageData !== "string" || imageData.length > MAX_IMAGE_CHARS) {
      return json({ error: "Immagine mancante o troppo grande (massimo circa 7 MB)." }, 400);
    }
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(imageData)) {
      return json({ error: "Formato immagine non supportato. Usa JPG, PNG o WebP." }, 400);
    }

    const prompt = [
      "Sei uno specialista di videogiochi PlayStation 2.",
      "Identifica il gioco mostrato nella fotografia della copertina o confezione.",
      "Leggi solo informazioni realmente visibili. Non inventare titolo, codice, regione o lingua.",
      "Se la foto non permette un'identificazione affidabile, scrivi 'Non identificato' nel titolo e spiega i dubbi nelle osservazioni.",
      "La piattaforma deve essere PlayStation 2 solo se ci sono prove visive; altrimenti Non determinata.",
      "La confidenza è un numero da 0 a 1.",
      "Non valutare i graffi del disco da una foto della copertina. Se serve controllare il disco, imposta needs_disc_photo=true.",
      "Non stimare prezzi e non inventare dati di mercato: questa chiamata serve esclusivamente al riconoscimento."
    ].join(" ");

    try {
      const aiResponse = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "authorization": `Bearer ${env.OPENAI_API_KEY}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          input: [{
            role: "user",
            content: [
              { type: "input_text", text: prompt },
              { type: "input_image", image_url: imageData, detail: "high" }
            ]
          }],
          text: {
            format: {
              type: "json_schema",
              name: "ps2_game_identification",
              strict: true,
              schema: resultSchema
            }
          },
          max_output_tokens: 700
        })
      });

      const payload = await aiResponse.json();
      if (!aiResponse.ok) {
        const message = payload?.error?.message || "Il servizio AI non ha completato l'analisi.";
        return json({ error: message }, aiResponse.status === 401 ? 502 : 502);
      }

      const outputText = (payload.output || [])
        .flatMap(item => item.content || [])
        .find(item => item.type === "output_text")?.text;

      if (!outputText) return json({ error: "La risposta AI era vuota. Riprova con una foto più nitida." }, 502);

      let result;
      try {
        result = JSON.parse(outputText);
      } catch {
        return json({ error: "Non è stato possibile leggere il risultato AI." }, 502);
      }

      return json({ ok: true, result });
    } catch {
      return json({ error: "Errore di collegamento al servizio AI. Riprova tra poco." }, 502);
    }
  }
};
