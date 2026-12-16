const ALLOWED_ORIGIN = "https://rubensart33.github.io";
const MAX_IMAGE_CHARS = 10 * 1024 * 1024;
const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash"];
const CLOUDFLARE_VISION_MODEL = "@cf/moondream/moondream3.1-9B-A2B";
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
    if (request.method === "GET") return json({ ok: true, service: "Retro Game Market AI", configured: Boolean(env.GEMINI_API_KEY || env.AI), geminiConfigured: Boolean(env.GEMINI_API_KEY), cloudflareAiConfigured: Boolean(env.AI), compsApiConfigured: Boolean(env.COMPSAPI_KEY), model: GEMINI_MODELS[0], fallbackModels: [...GEMINI_MODELS, CLOUDFLARE_VISION_MODEL], platforms: "multi-platform" });
    if (request.method !== "POST") return json({ error: "Metodo non supportato. Usa GET per lo stato o POST per analizzare una foto." }, 405);
    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Richiesta non valida." }, 400); }

    if (new URL(request.url).pathname.endsWith("/game-cover")) {
      const title=String(body?.title||"").trim();
      const platform=String(body?.platform||"").trim();
      if(title.length<2)return json({ok:false,found:false,error:"Titolo non sufficiente."},400);
      const normalize=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
      const base=title.replace(/\\s*\\((?:special|limited|collector'?s|deluxe).*?\\)/ig,"").trim();
      const queries=[base+" "+platform,base];
      const platformSlugs={"PlayStation 2":"sony-playstation-2","PlayStation 3":"sony-playstation-3","PlayStation 4":"sony-playstation-4","PlayStation 5":"sony-playstation-5","Xbox":"microsoft-xbox","Xbox 360":"microsoft-xbox-360","Xbox One":"microsoft-xbox-one","Nintendo Switch":"nintendo-switch","GameCube":"nintendo-gamecube","Wii":"nintendo-wii","PC":"windows"};
      const slug=platformSlugs[platform];
      if(slug){
        try{
          const key=normalize(base).replace(/[^a-z0-9]/g,"");
          const bucket=key[0]||"0";
          const archiveUrl="https://raw.githubusercontent.com/Denarmo/launchbox-covers/main/data/covers/"+slug+"/"+bucket+".json";
          const archiveResponse=await fetch(archiveUrl);
          if(archiveResponse.ok){
            const archive=await archiveResponse.json();
            const rawMatch=archive[key]||Object.entries(archive).find(([name])=>normalize(name).replace(/[^a-z0-9]/g,"")===key)?.[1];
            const match=Array.isArray(rawMatch?.[0])?rawMatch[0]:rawMatch;
            if(match&&Array.isArray(match[2])&&match[2].length){
              const images=match[2];
              const chosen=images.find(x=>x[0]==="Italy")||images.find(x=>x[0]==="Europe")||images.find(x=>x[0]==="World")||images.find(x=>x[0]==="United Kingdom")||images[0];
              if(chosen?.[1]){
                const imageUrl="https://images.launchbox-app.com/"+chosen[1];
                return json({ok:true,found:true,title:match[1]||base,imageUrl,source:"LaunchBox · copertina "+(chosen[0]||"archivio"),sourceUrl:"https://gamesdb.launchbox-app.com/",region:chosen[0]||"",checkedAt:new Date().toISOString()});
              }
            }
          }
        }catch(error){/* Continua con la ricerca immagini Wikipedia come ripiego. */}
      }
      for(const lang of ["en","it"]){
        for(const query of queries){
          try{
            const searchUrl=new URL("https://"+lang+".wikipedia.org/w/api.php");
            searchUrl.search=new URLSearchParams({action:"query",generator:"search",gsrsearch:query,gsrlimit:"6",prop:"pageimages|info",piprop:"thumbnail|original",pithumbsize:"900",inprop:"url",format:"json",utf8:"1"}).toString();
            const response=await fetch(searchUrl,{headers:{"user-agent":"RetroGameMarket/1.0 (cover lookup)"}});
            if(!response.ok)continue;
            const payload=await response.json();
            const pages=Object.values(payload?.query?.pages||{});
            const wanted=normalize(base).split(" ").filter(x=>x.length>1);
            const ranked=pages.map(page=>{
              const candidate=normalize(page.title);
              const overlap=wanted.filter(word=>candidate.split(" ").includes(word)).length/Math.max(1,wanted.length);
              return {page,score:overlap};
            }).filter(x=>x.score>=0.8&&x.page.thumbnail?.source).sort((a,b)=>b.score-a.score);
            if(!ranked.length)continue;
            const picked=ranked[0].page;
            return json({ok:true,found:true,title:picked.title,imageUrl:picked.thumbnail.source,sourceUrl:picked.fullurl||"https://"+lang+".wikipedia.org/wiki/"+encodeURIComponent(picked.title.replace(/ /g,"_")),source:"Wikipedia page image",language:lang,checkedAt:new Date().toISOString()});
          }catch{}
        }
      }
      return json({ok:true,found:false,message:"Nessuna copertina online con corrispondenza sufficientemente affidabile. La foto originale resta salvata."});
    }

    if (new URL(request.url).pathname.endsWith("/game-info")) {
      const title=String(body?.title||"").trim();
      const platform=String(body?.platform||"").trim();
      const region=String(body?.region||"").trim();
      if(title.length<2)return json({ok:false,error:"Titolo non sufficiente per cercare informazioni."},400);
      if(!env.GEMINI_API_KEY)return json({ok:false,code:"MISSING_GEMINI_API_KEY",error:"Ricerca web AI non disponibile: manca GEMINI_API_KEY."},503);
      const prompt=[
        "Agisci come ricercatore di videogiochi e catalogatore. Cerca sul web informazioni affidabili sul videogioco indicato.",
        "Titolo: "+title+". Piattaforma: "+platform+". Regione/edizione: "+region+".",
        "Usa Google Search per verificare il gioco corretto e non confonderlo con sequel, remake o titoli omonimi.",
        "Restituisci SOLO JSON valido con i campi: canonical_title, description_it, genre, category, year, developer, publisher, player_mode, setting, gameplay, confidence, research_note.",
        "description_it: descrizione originale in italiano di 2-4 frasi che spieghi ambientazione e obiettivo del gioco, non una frase generica.",
        "genre: generi specifici separati da virgola. category deve essere una sola categoria tra: Sparatutto, Azione, Avventura, Azione e avventura, Arcade, Corse, Sportivo, Picchiaduro, RPG, Strategia e tattica, Simulazione, Puzzle, Platform, Horror, Musica e ritmo, Altro.",
        "year deve essere l'anno della prima pubblicazione del gioco, non l'anno di una pagina web. developer e publisher devono riferirsi al gioco sulla piattaforma indicata quando possibile.",
        "Non inventare campi. Se un dato non è verificabile usa stringa vuota e spiega il limite in research_note. confidence è un numero da 0 a 1.",
        "Non copiare testi promozionali o lunghi estratti: scrivi una sintesi originale. Dai priorità a fonti ufficiali, archivi di videogiochi e database affidabili."
      ].join("\n");
      try{
        let lastError=null;
        for(const model of GEMINI_MODELS){
          const url="https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent";
          const response=await fetch(url,{method:"POST",headers:{"x-goog-api-key":env.GEMINI_API_KEY,"content-type":"application/json"},body:JSON.stringify({
            contents:[{role:"user",parts:[{text:prompt}]}],
            tools:[{google_search:{}}],
            generationConfig:{temperature:0.2,maxOutputTokens:1400}
          })});
          const payload=await response.json().catch(()=>({}));
          if(!response.ok){lastError=payload?.error?.message||"Ricerca web non riuscita.";if([404,408,429,500,502,503,504].includes(response.status))continue;return json({ok:false,error:lastError},502);}
          const candidate=payload?.candidates?.[0];
          const raw=(candidate?.content?.parts||[]).map(p=>p.text||"").join("").trim();
          const cleaned=raw.replace(/^\s*```(?:json)?/i,"").replace(/```\s*$/,"").trim();
          const start=cleaned.indexOf("{"),end=cleaned.lastIndexOf("}");
          if(start<0||end<=start){lastError="La ricerca web non ha restituito una scheda strutturata.";continue;}
          try{
            const info=JSON.parse(cleaned.slice(start,end+1));
            const meta=candidate?.groundingMetadata||{};
            const sources=(meta.groundingChunks||[]).map(x=>x.web).filter(x=>x?.uri).slice(0,6).map(x=>({title:String(x.title||"Fonte web").slice(0,180),url:x.uri}));
            return json({ok:true,info:{canonical_title:String(info.canonical_title||title),description_it:String(info.description_it||""),genre:String(info.genre||""),category:String(info.category||"Altro"),year:String(info.year||""),developer:String(info.developer||""),publisher:String(info.publisher||""),player_mode:String(info.player_mode||""),setting:String(info.setting||""),gameplay:String(info.gameplay||""),confidence:Math.max(0,Math.min(1,Number(info.confidence)||0)),research_note:String(info.research_note||"")},sources,model,grounded:Boolean(meta.groundingChunks?.length),searchedAt:new Date().toISOString()});
          }catch{lastError="La ricerca web ha restituito dati non leggibili.";continue;}
        }
        // Fallback indipendente da Gemini: ricerca Wikipedia + classificazione Workers AI.
        if(env.AI){
          try{
            const query=title+" video game "+(platform||"");
            const searchWiki=async(lang)=>{
              const url=new URL("https://"+lang+".wikipedia.org/w/api.php");
              url.search=new URLSearchParams({action:"query",list:"search",srsearch:query,srlimit:"5",format:"json",utf8:"1"}).toString();
              const res=await fetch(url,{headers:{"user-agent":"RetroGameMarket/1.0 (game catalog research)"}});
              if(!res.ok)throw new Error("Wikipedia search HTTP "+res.status);
              const data=await res.json();
              const hits=data?.query?.search||[];
              if(!hits.length)return null;
              const normTitle=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
              const wanted=normTitle(title).split(" ").filter(w=>w.length>1);
              const sequelToken=wanted.find(w=>/^(ii|iii|iv|2|3|4|v)$/.test(w));
              const ranked=hits.map(hit=>{
                const candidate=normTitle(hit.title);
                const overlap=wanted.filter(w=>candidate.split(" ").includes(w)).length/Math.max(1,wanted.length);
                const sequelOk=!sequelToken||candidate.split(" ").includes(sequelToken)||(sequelToken==="ii"&&candidate.includes("back to baghdad"));
                return {hit,score:overlap+(sequelOk?0.2:-1),sequelOk};
              }).filter(x=>x.sequelOk).sort((a,b)=>b.score-a.score);
              if(!ranked.length||ranked[0].score<0.9)return null;
              const pageTitle=ranked[0].hit.title;
              const pageUrl=new URL("https://"+lang+".wikipedia.org/w/api.php");
              pageUrl.search=new URLSearchParams({action:"query",prop:"extracts|info",titles:pageTitle,explaintext:"1",exchars:"6500",inprop:"url",format:"json"}).toString();
              const pr=await fetch(pageUrl,{headers:{"user-agent":"RetroGameMarket/1.0 (game catalog research)"}});
              if(!pr.ok)throw new Error("Wikipedia page HTTP "+pr.status);
              const pd=await pr.json();
              const page=Object.values(pd?.query?.pages||{})[0];
              return page?.extract?{title:page.title,extract:page.extract,url:page.fullurl||"https://"+lang+".wikipedia.org/wiki/"+encodeURIComponent(page.title.replace(/ /g,"_")),lang}:null;
            };
            const source=await searchWiki("it")||await searchWiki("en");
            if(source?.extract){
              const ai=await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast",{messages:[
                {role:"system",content:"Sei un catalogatore esperto di videogiochi. Usa esclusivamente i fatti nel testo fonte. Non inventare dati mancanti. Rispondi solo JSON valido con description_it, genre, category, year, developer, publisher, player_mode, setting, gameplay, confidence, research_note. category deve essere una tra: Sparatutto, Azione, Avventura, Azione e avventura, Arcade, Corse, Sportivo, Picchiaduro, RPG, Strategia e tattica, Simulazione, Puzzle, Platform, Horror, Musica e ritmo, Altro. description_it: sintesi originale italiana di 2-4 frasi. Se la fonte non supporta un campo usa stringa vuota. confidence da 0 a 1."},
                {role:"user",content:"Gioco: "+title+". Piattaforma: "+platform+". Regione: "+region+". Fonte ("+source.lang+"): "+source.title+"\n"+source.extract.slice(0,6000)}
              ],max_tokens:1100,temperature:0.1});
              const raw=String(ai?.response||ai?.result||"").trim();
              const cleaned=raw.replace(/^\s*```(?:json)?/i,"").replace(/```\s*$/,"").trim();
              const start=cleaned.indexOf("{"),end=cleaned.lastIndexOf("}");
              if(start>=0&&end>start){
                const info=JSON.parse(cleaned.slice(start,end+1));
                return json({ok:true,info:{canonical_title:source.title,description_it:String(info.description_it||""),genre:String(info.genre||""),category:String(info.category||"Altro"),year:String(info.year||""),developer:String(info.developer||""),publisher:String(info.publisher||""),player_mode:String(info.player_mode||""),setting:String(info.setting||""),gameplay:String(info.gameplay||""),confidence:Math.max(0,Math.min(1,Number(info.confidence)||0)),research_note:"Ricerca di ripiego basata sulla voce Wikipedia: "+source.title+". "+String(info.research_note||"Verifica i dati prima della pubblicazione.")},sources:[{title:"Wikipedia ("+source.lang+"): "+source.title,url:source.url}],model:"Cloudflare Workers AI · Wikipedia fallback",grounded:true,searchedAt:new Date().toISOString()});
              }
              lastError="La fonte è stata trovata, ma la classificazione AI non ha restituito dati strutturati.";
            }else{
              lastError="Nessuna voce Wikipedia sufficientemente corrispondente; dati editoriali lasciati da verificare.";
            }
          }catch(fallbackError){lastError+=" · Ricerca di ripiego non riuscita: "+(fallbackError?.message||"errore");}
        }
        return json({ok:false,error:lastError||"Ricerca web non disponibile."},502);
      }catch(error){return json({ok:false,error:"Errore durante la ricerca web: "+(error?.message||"connessione non disponibile")},502);}
    }

    if (new URL(request.url).pathname.endsWith("/market-price")) {
      const title=String(body?.title||"").trim();
      const platform=String(body?.platform||"").trim();
      const region=String(body?.region||"").trim();
      if(title.length<3)return json({ok:false,error:"Titolo non sufficiente per cercare quotazioni."},400);
      if(!env.COMPSAPI_KEY)return json({ok:false,code:"MISSING_COMPSAPI_KEY",error:"Motore prezzi non ancora collegato: manca il secret COMPSAPI_KEY. Il riconoscimento AI funziona separatamente."},503);
      const query=[title,platform==="PlayStation 2"?"PS2":platform,region==="PAL"?"PAL":""].filter(Boolean).join(" ");
      const headers={"Authorization":"Bearer "+env.COMPSAPI_KEY,"User-Agent":"RetroGameMarket/1.0"};
      const soldUrl=new URL("https://api.compsapi.com/v1/sold");
      soldUrl.search=new URLSearchParams({q:query,site:"IT",days:"365",size:"100",best_offer:"1",native_price:"1",stats:"1",exclude:"ai_junk"}).toString();
      const soldResponse=await fetch(soldUrl,{headers});
      if(!soldResponse.ok){const detail=await soldResponse.text().catch(()=>"");const limited=soldResponse.status===429;return json({ok:false,code:limited?"MARKET_RATE_LIMIT":"MARKET_API_ERROR",error:"CompsAPI/eBay ha risposto HTTP "+soldResponse.status,detail:detail.slice(0,500),retryAfter:soldResponse.headers.get("Retry-After")||null},limited?429:502);}
      const sold=await soldResponse.json();
      const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
      const wanted=norm(title).split(" ").filter(w=>w.length>2);
      const rows=(Array.isArray(sold.items)?sold.items:[]).filter(x=>{
        const t=norm(x.title);
        return wanted.length&&wanted.filter(w=>t.includes(w)).length>=Math.max(1,Math.ceil(wanted.length*.65));
      }).map(x=>Number(x.native_price??x.price)).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
      const median=a=>{if(!a.length)return null;const m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2;};
      const mid=median(rows),q1=rows.length?rows[Math.floor((rows.length-1)*.25)]:null,q3=rows.length?rows[Math.ceil((rows.length-1)*.75)]:null;
      const activeUrl=new URL("https://api.compsapi.com/v1/active");
      activeUrl.search=new URLSearchParams({q:query,site:"IT",per_page:"100",sort:"price_asc"}).toString();
      let active={items:[]};
      try{const ar=await fetch(activeUrl,{headers});if(ar.ok)active=await ar.json();}catch{}
      const asks=(Array.isArray(active.items)?active.items:[]).map(x=>Number(x.native_price??x.price)).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
      if(!rows.length)return json({ok:true,found:false,title,query,soldCount:0,activeCount:asks.length,marketValue:null,askSuggested:null,source:"CompsAPI/eBay.it",message:"Nessuna vendita conclusa sufficientemente corrispondente. Non viene inventato alcun prezzo."});
      const confidence=rows.length>=8?"Alta":rows.length>=4?"Media":"Bassa";
      const askSuggested=Math.round((mid*.95)*100)/100;
      return json({ok:true,found:true,title,query,currency:"EUR",soldCount:rows.length,soldMedian:Math.round(mid*100)/100,soldP25:q1===null?null:Math.round(q1*100)/100,soldP75:q3===null?null:Math.round(q3*100)/100,activeCount:asks.length,activeMedian:median(asks),marketValue:Math.round(mid*100)/100,askSuggested,confidence,source:"CompsAPI · vendite concluse eBay.it, ultimi 365 giorni",checkedAt:new Date().toISOString(),note:"Prezzo basato sulle vendite concluse; annunci attivi mostrati separatamente. Condizione fisica da verificare."});
    }

    if (!env.GEMINI_API_KEY && !env.AI) return json({ ok: false, code: "NO_AI_PROVIDER", error: "Nessun provider AI configurato. Configura Gemini oppure il binding Workers AI." }, 503);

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
      let lastError = null;
      let result = null;
      let activeModel = null;
      for (const model of GEMINI_MODELS) {
        const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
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
              maxOutputTokens: 700
            }
          })
        });
        const payload = await aiResponse.json().catch(() => ({}));
        if (aiResponse.ok) {
          const outputText = payload?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
          if (!outputText) {
            lastError = "La risposta AI era vuota. Riprova con una foto più nitida.";
            continue;
          }
          try {
            result = JSON.parse(outputText);
            activeModel = model;
            break;
          } catch {
            lastError = "Non è stato possibile leggere il risultato AI.";
            continue;
          }
        }
        const status = aiResponse.status;
        const message = payload?.error?.message || "Il servizio Gemini non ha completato l'analisi.";
        lastError = message;
        // Move to the next compatible model only for retired/unavailable models,
        // quota/rate-limit exhaustion, or temporary upstream failures.
        // Anche gli errori non temporanei di Gemini devono lasciare spazio al
        // fallback indipendente Workers AI (ad esempio chiave/modello/schema non accettati).
        // L'errore originale viene conservato se anche il fallback non riesce.
      }
      if (!result && env.AI) {
        try {
          const vision = await env.AI.run(CLOUDFLARE_VISION_MODEL, {
            task: "query",
            image: imageData,
            question: prompt + " Restituisci esclusivamente un oggetto JSON valido con i campi title, platform, region, language, product_code, edition, confidence, observations, needs_disc_photo, additional_photos. Non aggiungere markdown."
          });
          const answer = typeof vision === "string" ? vision : (vision?.answer || vision?.response || vision?.description || vision?.text || "");
          const cleaned = String(answer).replace(/^```(?:json)?/i, "").replace(/```$/,"").trim();
          const jsonStart = cleaned.indexOf("{");
          const jsonEnd = cleaned.lastIndexOf("}");
          if (jsonStart >= 0 && jsonEnd > jsonStart) {
            result = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
            activeModel = CLOUDFLARE_VISION_MODEL;
          } else {
            lastError = "Workers AI ha restituito una risposta non strutturata.";
          }
        } catch (error) {
          lastError = "Gemini e Workers AI non disponibili: " + (error?.message || "errore provider");
        }
      }
      if (!result) return json({ error: lastError || "Nessun modello AI disponibile in questo momento.", code: "ALL_MODELS_UNAVAILABLE", attemptedModels: [...GEMINI_MODELS, ...(env.AI ? [CLOUDFLARE_VISION_MODEL] : [])] }, 502);
      return json({ ok: true, result, model: activeModel, fallbackUsed: activeModel !== GEMINI_MODELS[0], provider: activeModel === CLOUDFLARE_VISION_MODEL ? "Cloudflare Workers AI" : "Google Gemini" });
    } catch {
      return json({ error: "Errore di collegamento a Gemini. Riprova tra poco." }, 502);
    }
  }
};
