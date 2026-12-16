# Retro Game Market — AI Worker

Backend privato per il riconoscimento fotografico multipiattaforma, la ricerca web delle informazioni di gioco e le quotazioni di mercato. Il frontend statico non contiene chiavi API.

## Provider AI
Usa Google Gemini Developer API, modello `gemini-2.5-flash`. Il modello supporta immagini e output JSON strutturato. L'accesso gratuito dipende dai limiti e dall'idoneità dell'account Google AI Studio; oltre i limiti o dopo l'attivazione di un piano a pagamento possono applicarsi costi. Controllare sempre la pagina ufficiale dei prezzi prima di abilitare il billing.

## Deploy da Cloudflare
1. Creare un Worker chiamato `game-retro-market`.
2. Incollare il contenuto di `src/index.js` nell'editor del Worker e fare Deploy.
3. In **Settings → Variables and Secrets**, aggiungere un secret chiamato `GEMINI_API_KEY` con la chiave generata in Google AI Studio.
4. Aggiungere anche il secret `COMPSAPI_KEY` con la chiave CompsAPI per i prezzi eBay (il piano gratuito documentato comprende 100 richieste mensili).
5. Salvare e fare redeploy.
6. Copiare l'URL pubblico `https://game-retro-market.<account>.workers.dev` nel campo "Indirizzo server AI" della scheda Scanner dell'app.

Non inserire mai la chiave API nel codice del sito, in GitHub o nel campo endpoint dell'app.

## Limiti e privacy
- CORS accetta solo `https://rubensart33.github.io`.
- Accetta immagini JPG, PNG e WebP, massimo 7 MB dal frontend.
- Le immagini sono inoltrate a Gemini per il riconoscimento; non vengono salvate dal Worker.
- La foto della copertina non permette di verificare i graffi sul disco.
- Il Worker espone anche `POST /game-info`: usa Google Search grounding tramite Gemini per verificare descrizione italiana, genere, categoria, anno, sviluppatore, editore e fonti. La ricerca viene avviata automaticamente dopo il riconoscimento fotografico, prima della conferma di salvataggio. Richiede `GEMINI_API_KEY` e un redeploy del Worker dopo ogni modifica a `src/index.js`.
- `POST /market-price` usa `COMPSAPI_KEY` per confrontare vendite concluse e annunci attivi eBay.it. Configura il secret in Cloudflare Workers → Settings → Variables and Secrets. L’autenticazione richiesta da CompsAPI è `Authorization: Bearer <COMPSAPI_KEY>`. Il piano gratuito documentato comprende 100 richieste al mese: il catalogo raggruppa le copie con lo stesso titolo e non ripete automaticamente i tentativi dopo un HTTP 429. Se il secret manca o il limite mensile è esaurito, la scheda mostra il motivo e non inventa prezzi. Dopo aver modificato `src/index.js`, fai redeploy del Worker.
