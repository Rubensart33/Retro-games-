# Retro Game Market — AI Worker

Backend privato per il riconoscimento fotografico dei giochi PS2. Il frontend statico non contiene chiavi API.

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
- Il Worker identifica il prodotto ma non effettua ancora ricerche di prezzo.
