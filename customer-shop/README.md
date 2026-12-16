# Retro Game Market — Shop indipendente

Applicazione cliente separata dal gestionale. Non contiene un catalogo di prodotti locale e non espone dati amministrativi. Legge il catalogo tramite API del gestionale e invia le richieste d'ordine allo stesso backend.

## Configurazione
Modificare `config.js`:
```js
window.RGM_SHOP_CONFIG = { apiBase: "https://URL-DEL-BACKEND" };
```

## API richieste al gestionale

### GET /api/shop/catalog
Risposta JSON:
```json
{
  "products": [{
    "id": "ID-GESTIONALE",
    "title": "Titolo",
    "platform": "PlayStation 2",
    "condition": "Completo",
    "price": 19.9,
    "qty": 1,
    "cover": "https://...",
    "genres": ["Azione"],
    "description": "Descrizione pubblica"
  }]
}
```
Il backend deve restituire esclusivamente prodotti pubblicabili e campi pubblici. Non inviare costo d'acquisto, margine, prezzo minimo, note interne, credenziali o dati amministrativi.

### POST /api/shop/orders
Richiesta:
```json
{
  "customer": {"name":"Cliente","email":"cliente@example.com","phone":""},
  "note": "",
  "items": [{"productId":"ID-GESTIONALE","quantity":1}]
}
```
Il backend deve rileggere i prezzi e le quantità correnti dal gestionale/database, validare disponibilità e quantità, creare un ordine in stato `in_attesa` e restituire `{"ok":true,"orderNumber":"..." }`. Non fidarsi di prezzi o disponibilità inviati dal browser. La conferma dell'ordine da parte dell'amministratore deve riservare/scalare la quantità in modo atomico, impedendo vendite concorrenti.

## Stato
Frontend iniziale costruito. Il collegamento reale resta inattivo finché il backend del gestionale non implementa gli endpoint sopra. Nessun checkout fittizio o ordine locale viene presentato come reale.
