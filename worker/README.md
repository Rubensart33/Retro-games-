# Retro Game Market — AI Worker

Backend privato per il riconoscimento fotografico multipiattaforma, la ricerca web delle informazioni di gioco e le quotazioni di mercato. Il frontend statico non contiene chiavi API.

## Provider AI
Usa Google Gemini Developer API, modello `gemini-2.5-flash`. Il modello supporta immagini e output JSON strutturato. L'accesso gratuito dipende dai limiti e dall'idoneità dell'account Google AI Studio; oltre i limiti o dopo l'attivazione di un piano a pagamento possono applicarsi costi. Controllare sempre la pagina ufficiale dei prezzi prima di abilitare il billing.

## Deploy da Cloudflare
1. Creare un Worker chiamato `retro-game-market-ai`.
2. Incollare il contenuto di `src/index.js` nell'editor del Worker e fare Deploy.
3. In **Settings → Variables and Secrets**, aggiungere un secret chiamato `GEMINI_API_KEY` con la chiave generata in Google AI Studio.
4. Salvare e fare redeploy se richiesto.
5. Copiare l'URL pubblico `https://retro-game-market-ai.<account>.workers.dev` nel campo "Indirizzo server AI" della scheda Scanner dell'app.

Non inserire mai la chiave API nel codice del sito, in GitHub o nel campo endpoint dell'app.

## Limiti e privacy
- CORS accetta solo `https://rubensart33.github.io`.
- Accetta immagini JPG, PNG e WebP, massimo 7 MB dal frontend.
- Le immagini sono inoltrate a Gemini per il riconoscimento; non vengono salvate dal Worker.
- La foto della copertina non permette di verificare i graffi sul disco.
- Il Worker espone anche `POST /game-info`: usa Google Search grounding tramite Gemini per verificare descrizione italiana, genere, categoria, anno, sviluppatore, editore e fonti. La ricerca viene avviata automaticamente dopo il riconoscimento fotografico, prima della conferma di salvataggio. Richiede `GEMINI_API_KEY` e un redeploy del Worker dopo ogni modifica a `src/index.js`.
- `POST /market-price` continua a usare `COMPSAPI_KEY` per confrontare le vendite concluse e gli annunci attivi eBay.it. Se il secret non è configurato, la scheda non inventa prezzi.
