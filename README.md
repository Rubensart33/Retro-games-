# Game Retro Market

Game Retro Market — gestionale web per inventario, acquisti, vendite e margini di videogiochi retrò.

## Pubblicazione con GitHub Pages
1. Apri Settings del repository.
2. Vai a Pages.
3. In Build and deployment scegli Deploy from a branch.
4. Seleziona `main` e `/(root)`, poi Save.
5. Attendi la pubblicazione: il sito sarà disponibile su `https://rubensart33.github.io/Retro-games-/`.

I dati sono salvati localmente nel browser del dispositivo. Usa Backup per esportare regolarmente il file JSON. Questa versione non carica automaticamente gli annunci sui marketplace e non sincronizza i dati tra dispositivi.

Aggiornamento: pubblicazione configurata tramite GitHub Pages da `main` / root. URL pubblico: https://rubensart33.github.io/Retro-games-/


## Scanner AI (backend in preparazione)

Il codice del backend sicuro per il riconoscimento delle copertine PS2 si trova in [worker/](worker/). Per configurarlo e pubblicarlo su Cloudflare Workers, segui [worker/README.md](worker/README.md). La chiave OpenAI deve essere salvata come secret Cloudflare e mai nel codice pubblico.

La schermata scanner su GitHub Pages resta utilizzabile come acquisizione foto; il collegamento al backend verrà attivato dopo la pubblicazione del Worker e la configurazione del suo indirizzo.
