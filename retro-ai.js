/* RETRO AI — interfaccia locale; nessuna chiamata API finché non viene configurato un backend sicuro. */
(()=>{
  const fab=document.getElementById('retroAiFab');
  const panel=document.getElementById('retroAiPanel');
  if(!fab||!panel||panel.dataset.initialized==='1')return;
  panel.dataset.initialized='1';
  const body=panel.querySelector('[data-ai-body]');
  const input=panel.querySelector('[data-ai-input]');
  const send=panel.querySelector('[data-ai-send]');
  const close=()=>{panel.classList.remove('is-open');fab.setAttribute('aria-expanded','false')};
  const open=()=>{panel.classList.add('is-open');fab.setAttribute('aria-expanded','true');input.focus()};
  fab.addEventListener('click',()=>panel.classList.contains('is-open')?close():open());
  panel.querySelector('[data-ai-close]').addEventListener('click',close);
  panel.addEventListener('click',e=>{
    const action=e.target.closest('[data-ai-prompt]');
    if(action){input.value=action.dataset.aiPrompt||'';input.focus();}
  });
  const addBubble=(message,who)=>{
    const node=document.createElement('div');
    node.className='retro-ai-bubble'+(who==='user'?' user':'');
    node.textContent=message;
    body.appendChild(node);
    body.scrollTop=body.scrollHeight;
  };
  const submit=()=>{
    const message=input.value.trim();
    if(!message)return;
    addBubble(message,'user');
    input.value='';
    addBubble('La finestra RETRO AI è pronta. Per analizzare davvero giochi, fotografie e prezzi dobbiamo collegare un servizio AI tramite un backend sicuro: non inseriremo chiavi API direttamente in questa pagina. Il catalogo e i tuoi dati restano indipendenti da questa funzione.','assistant');
  };
  send.addEventListener('click',submit);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submit();}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.classList.contains('is-open'))close();});
})();
