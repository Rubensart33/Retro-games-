# Retro Game Market — AI Scanner backend

Questo backend è separato dal sito statico GitHub Pages. Riceve una foto, la inoltra all'API OpenAI usando una chiave conservata come secret Cloudflare e restituisce i dati identificati in JSON.

## Pubblicazione

1. Crea un account Cloudflare e apri Workers & Pages.
2. Installa Wrangler sul tuo computer: `npm install -g wrangler`.
3. Dalla cartella `worker`, esegui `wrangler login`.
4. Imposta la chiave senza inserirla nel repository:
   `wrangler secret put OPENAI_API_KEY`
5. Pubblica con `wrangler deploy`.
6. Copia l'indirizzo HTTPS del Worker: sarà l'endpoint da configurare nello scanner del sito.

La chiave API non deve mai essere inserita in `index.html`, in un file JavaScript pubblico o in GitHub.

## Endpoint

- Metodo: `POST`
- Percorso: `/`
- Content-Type: `application/json`
- Corpo: `{"imageData":"data:image/jpeg;base64,..." }`
- Risposta: `{"ok":true,"result":{...}}`

L'origine autorizzata è attualmente il sito GitHub Pages del progetto: `https://rubensart33.github.io`.

## Limiti della prima versione

Questa versione identifica la copertina e legge i dati visibili. Non valuta i prezzi, non salva immagini o articoli e non verifica i graffi del disco. Per valutare il disco servirà una sua fotografia dedicata. Prima dell'uso pubblico andranno aggiunti limiti di frequenza e protezione dagli abusi.
