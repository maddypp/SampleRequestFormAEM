/* ==========================================================================
   Product grid  (bbsr-product-grid)
   Renders product cards for the current filter state and opens the detail view.
   DYNAMIC DATA: BBSR.catalog.matches() -> products from the MuleSoft catalogue.
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, $=BBSR.$, esc=BBSR.esc;

BBSR.register('product-grid',root=>{
  const Q=BBSR.catalog, c=(k,v)=>BBSR.copyText(root,k,v);
  const list=$('#bbsr-product-grid-list',root), intro=$('#bbsr-product-grid-intro',root),
        crumbs=$('#bbsr-product-grid-crumbs',root), cards=$('#bbsr-product-grid-cards',root);

  /* Product Card */
  function card(m){
    const f=m.f, v0=m.variants[0], cols=[...new Set(m.variants.map(v=>v.colour))];
    const n=m.variants.length;
    const meta=[BBSR.t(n===1?'card.optionOne':'card.optionMany',{count:n}),cols.length>1?BBSR.t('card.colours',{count:cols.length}):''].filter(Boolean).join(' · ');
    return `<button class="bbsr-product-card" type="button" data-fid="${f.id}" title="${esc(f.name)}"><div class="bbsr-product-card__media">${BBSR.media.art(f,v0.colour)}</div><div class="bbsr-product-card__body"><div class="bbsr-product-card__name">${esc(Q.tileName(f))}</div><div class="bbsr-product-card__meta">${esc(meta)}</div></div></button>`;
  }
  const cardsHtml=ms=>`<div class="bbsr-product-grid__cards">${ms.map(card).join('')}</div>`;
  const empty=k=>`<div class="bbsr-empty-state">${esc(c(k))}</div>`;

  function show(){
    const ms=Q.matches(), firstTime=root.hidden;
    list.hidden=false; BBSR.invoke('product-detail','hide');
    const cr=[S.persona?c(S.persona==='nurse'?'crumbClinician':'crumbIndividual'):'',BBSR.t(S.cat==='ostomy'?'category.ostomy':'category.continence'),S.a,S.b,S.c&&BBSR.t('crumb.ring',{ring:S.c})].filter(Boolean);
    crumbs.innerHTML=cr.map(x=>`<span class="bbsr-pill">${esc(x)}</span>`).join('');
    intro.textContent=ms.length?c(ms.length===1?'matchOne':'matchMany',{count:ms.length}):'';
    let html='';
    if(S.cat==='ostomy'&&Q.is2(S.a)){
      const pouches=ms.filter(m=>m.f.part==='Pouch'), plates=ms.filter(m=>m.f.part==='Baseplate');
      html+=`<h3 class="bbsr-product-grid__group-heading">${esc(c('groupPouches',{type:S.b}))}</h3>`+(pouches.length?cardsHtml(pouches):empty('emptyPouches'));
      html+=`<h3 class="bbsr-product-grid__group-heading">${esc(c('groupBaseplates'))}</h3>`+(plates.length?cardsHtml(plates):empty('emptyBaseplates'));
    }else html=ms.length?cardsHtml(ms):empty('emptyAll');
    cards.innerHTML=html;
    S.ms=ms;
    if(firstTime) BBSR.reveal(root); else root.hidden=false;
  }

  cards.addEventListener('click',e=>{
    const t=e.target.closest('[data-fid]'); if(!t) return;
    const m=S.ms.find(x=>x.f.id===t.dataset.fid);
    BBSR.invoke('product-detail','open',m);
  });
  BBSR.on('catalog-updated',()=>{ const d=BBSR.rootOf('product-detail'); if(S.cat&&!root.hidden&&(!d||d.hidden)) show(); });
  BBSR.on('reset',()=>{ root.hidden=true; });

  return {
    el:root,
    show,
    hide(){ root.hidden=true; },
    showList(){ list.hidden=false; },
    hideList(){ list.hidden=true; }
  };
});
})(window);
