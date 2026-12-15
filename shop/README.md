# Retro Game Market · Shop

Prima versione indipendente della vetrina clienti, sviluppata nella cartella `shop/` senza modificare il gestionale principale.

## Contenuto
- Catalogo pubblico derivato dai dati incorporati nel gestionale al momento della creazione.
- Ricerca, filtro piattaforma e categorie.
- Schede prodotto essenziali, prezzo pubblico e carrello.
- Richiesta ordine in modalità demo locale.
- Layout responsive e installabile come PWA.

## Importante
Questa versione è una **prima interfaccia dimostrativa**. Il checkout non invia ancora ordini al gestionale e non riserva/scarica quantità: salva solo una richiesta dimostrativa nel browser. Per gli ordini reali serve un backend/API condiviso con il gestionale, con controllo disponibilità e registrazione atomica degli ordini.

## Pubblicazione
GitHub Pages può pubblicare la cartella `/shop` allo stesso dominio, all'indirizzo:
`https://rubensart33.github.io/Retro-games-/shop/`

## Aggiornamento catalogo
`catalog.json` è una fotografia iniziale dei prodotti del gestionale, non una sincronizzazione live. Le successive modifiche del gestionale dovranno essere collegate al database/API condiviso prima dell'apertura al pubblico.
