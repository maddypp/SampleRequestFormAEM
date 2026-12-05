/* ==========================================================================
   Address autocomplete  (part of the Checkout component)
   Combobox on the "Delivery address" inputs. The visitor must pick a
   suggestion; the picked address is stored as street / city / state /
   postcode in state.form (prefix "" for the requester, "p" for the patient).

   MULESOFT INTEGRATION POINT: suggestions + details come from
   BBSR.api.suggestAddresses() (api-client.js), which calls the MuleSoft
   address endpoints when configured.
   UI states (rendered into the suggestion list):
     typing < 4 chars  -> list closed
     loading           -> previous list stays until results arrive (debounced 250-450 ms)
     results           -> options, arrow keys + Enter to pick
     no match          -> i18n addr.noMatch
     service error     -> i18n addr.unavailable
     picked            -> input gets the green tick (bbsr-field__control--valid)
     incomplete pick   -> i18n addr.incomplete (no street number / postcode)
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, esc=BBSR.esc;

BBSR.AddressAutocomplete=function(root){
  const $=s=>root.querySelector(s);
  const ac={items:[],active:-1,timer:0,ctl:null,input:null,seq:0};
  const listOf=inp=>$('#'+inp.id+'-list');
  const errOf=inp=>$('#'+inp.id+'-error');

  function close(){ if(!ac.input) return; const l=listOf(ac.input); if(l) l.hidden=true; ac.input.setAttribute('aria-expanded','false'); ac.input.removeAttribute('aria-activedescendant'); ac.active=-1; }
  function paint(msg){
    const inp=ac.input, l=listOf(inp); if(!l) return;
    l.innerHTML=msg?`<li class="bbsr-address__message" role="presentation">${esc(msg)}</li>`:ac.items.map((x,i)=>`<li class="bbsr-address__option" role="option" id="${inp.id}-opt-${i}" data-i="${i}" aria-selected="${i===ac.active}">${esc(x.label)}</li>`).join('');
    l.hidden=false; inp.setAttribute('aria-expanded','true');
    if(ac.active>=0) inp.setAttribute('aria-activedescendant',`${inp.id}-opt-${ac.active}`); else inp.removeAttribute('aria-activedescendant');
  }
  function clear(p){ ['street','city','state','postcode'].forEach(k=>delete S.form[p+k]); S.form[p+'addrOk']=false; }
  async function pick(i){
    const inp=ac.input, p=inp.dataset.ac, it=ac.items[i]; if(!it) return;
    try{
      const a=await it.resolve();
      if(!a.street||!a.city||!a.state||!/^\d{4}$/.test(a.postcode)){ paint(BBSR.t('addr.incomplete')); return; }
      Object.assign(S.form,{[p+'street']:a.street,[p+'city']:a.city,[p+'state']:a.state,[p+'postcode']:a.postcode,[p+'addr']:a.label,[p+'addrOk']:true});
      inp.value=a.label; inp.classList.add('bbsr-field__control--valid'); inp.removeAttribute('aria-invalid');
      const m=errOf(inp); if(m) m.textContent='';
      close();
    }catch(e){ paint(BBSR.t('addr.loadFailed')); }
  }
  function search(inp){
    ac.input=inp; clearTimeout(ac.timer); if(ac.ctl) ac.ctl.abort();
    const q=inp.value.trim(); if(q.length<4){ ac.items=[]; close(); return; }
    const my=++ac.seq, provider=BBSR.api.addressProvider();
    ac.timer=setTimeout(async()=>{
      ac.ctl=new AbortController();
      try{
        /* MULESOFT INTEGRATION POINT: address suggestions */
        const items=await BBSR.api.suggestAddresses(q,ac.ctl.signal);
        if(my!==ac.seq) return;
        ac.items=items; ac.active=-1; paint(items.length?'':BBSR.t('addr.noMatch'));
      }catch(e){ if(e.name!=='AbortError'&&my===ac.seq){ ac.items=[]; paint(BBSR.t('addr.unavailable')); } }
    },provider==='osm'?450:250);
  }

  /* called by checkout.js for every input event on an address field */
  function onInput(t){ clear(t.dataset.ac); t.classList.remove('bbsr-field__control--valid'); search(t); }

  root.addEventListener('keydown',e=>{
    const t=e.target; if(!t.dataset||t.dataset.ac===undefined) return;
    const l=listOf(t); if(!l||l.hidden){ if(e.key==='ArrowDown'&&t.value.trim().length>=4){ e.preventDefault(); search(t); } return; }
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); const n=ac.items.length; if(!n) return; ac.active=(ac.active+(e.key==='ArrowDown'?1:-1)+n)%n; paint(); const o=$('#'+t.id+'-opt-'+ac.active); if(o) o.scrollIntoView({block:'nearest'}); }
    else if(e.key==='Enter'){ if(ac.active>=0){ e.preventDefault(); pick(ac.active); } else if(ac.items.length===1){ e.preventDefault(); pick(0); } else e.preventDefault(); }
    else if(e.key==='Escape'){ e.stopPropagation(); close(); }
  });
  root.addEventListener('focusout',e=>{ if(e.target.dataset&&e.target.dataset.ac!==undefined) setTimeout(close,150); });
  root.addEventListener('mousedown',e=>{ if(e.target.closest('.bbsr-address__list')) e.preventDefault(); });
  root.addEventListener('click',e=>{ const o=e.target.closest('.bbsr-address__list [data-i]'); if(o) pick(+o.dataset.i); });

  return {onInput,close};
};
})(window);
