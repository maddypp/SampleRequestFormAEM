/* ==========================================================================
   Product search  (bbsr-product-search)
   Type-ahead over the catalogue with keyboard support (combobox pattern).
   Picking a result jumps straight to that product's detail view, setting the
   category and filters to match.

   MULESOFT INTEGRATION POINT (optional): results come from
   BBSR.catalog.search(query), which searches the catalogue already loaded from
   MuleSoft. Swap that function for a server call if a search API is added.
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, $=BBSR.$, esc=BBSR.esc;

BBSR.register('product-search',root=>{
  const Q=BBSR.catalog;
  const qIn=$('#bbsr-search-input',root), qList=$('#bbsr-search-results',root), live=$('#bbsr-search-live',root);
  let qItems=[], qActive=-1;

  function hl(text,toks){
    const t=toks.filter(x=>x.length>0).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
    if(!t.length) return esc(text);
    return String(text).split(new RegExp('('+t.join('|')+')','i')).map((p,i)=>i%2?`<mark class="bbsr-search__highlight">${esc(p)}</mark>`:esc(p)).join('');
  }
  function close(){ qList.hidden=true; qIn.setAttribute('aria-expanded','false'); qIn.removeAttribute('aria-activedescendant'); qActive=-1; }
  function setActive(i){
    const lis=[...qList.querySelectorAll('li[data-i]')]; if(!lis.length) return;
    qActive=(i+lis.length)%lis.length;
    lis.forEach((li,k)=>li.setAttribute('aria-selected',k===qActive));
    qIn.setAttribute('aria-activedescendant',lis[qActive].id); lis[qActive].scrollIntoView({block:'nearest'});
  }
  function render(){
    const q=qIn.value.trim();
    if(!q){ close(); live.textContent=''; return; }
    const all=Q.search(q), toks=q.toLowerCase().split(/\s+/);
    qItems=all.slice(0,8); qActive=-1;
    let h=qItems.map((r,i)=>{
      const f=r.f, v=r.hit||f.variants[0];
      const sub=[BBSR.t(f.cat==='ostomy'?'category.ostomy':'category.continence'),f.cat==='ostomy'?f.sys:f.group].filter(Boolean).join(' · ');
      const extra=r.hit?` · ${hl(r.hit.code,toks)}${r.hit.size?' · '+hl(r.hit.size,toks):''}`:'';
      return `<li class="bbsr-search__result" role="option" id="bbsr-search-opt-${i}" data-i="${i}" aria-selected="false"><span class="bbsr-search__media">${BBSR.media.art(f,v.colour,true)}</span><span class="bbsr-search__text"><div class="bbsr-search__name">${hl(f.name,toks)}</div><div class="bbsr-search__meta">${esc(sub)}${extra}</div></span></li>`;
    }).join('');
    if(!qItems.length) h=`<li class="bbsr-search__result bbsr-search__result--message" role="option" aria-disabled="true">${esc(BBSR.copyText(root,'noResults',{query:q}))}</li>`;
    else if(all.length>qItems.length) h+=`<li class="bbsr-search__result bbsr-search__result--message" role="option" aria-disabled="true">${esc(BBSR.copyText(root,'moreResults',{count:all.length-qItems.length}))}</li>`;
    qList.innerHTML=h; qList.hidden=false; qIn.setAttribute('aria-expanded','true');
    live.textContent=qItems.length?BBSR.t(all.length===1?'search.liveOne':'search.liveMany',{count:all.length}):BBSR.t('search.liveNone');
  }
  function pick(r){ close(); qIn.blur(); goToProduct(r.f,r.hit); }

  /* Jump to a product: set category + filters to match it, show the grid, open the detail view. */
  function goToProduct(f,hit){
    BBSR.invoke('checkout','leave'); BBSR.invoke('cart-drawer','close');
    S.cat=f.cat; S.a=S.b=S.c='';
    const rings=[...new Set(f.variants.map(v=>v.ring).filter(Boolean))];
    const ring=hit&&hit.ring?hit.ring:rings[0];
    if(f.cat==='continence') S.a=f.group;
    else{
      S.a=f.sys;
      if(S.a!=='Accessories'){
        if(!Q.is2(S.a)||f.part==='Pouch') S.b=f.type;
        else{ const t=Q.typeOptions().map(o=>o[0]); for(const k of t){ S.b=k; if(Q.ringOptions().some(o=>o[0]===String(ring))) break; } }
        if(Q.is2(S.a)&&ring) S.c=String(ring);
      }
    }
    BBSR.invoke('category-picker','syncToState');
    BBSR.invoke('product-filter','syncToState');
    BBSR.invoke('product-grid','show');
    const m=(S.ms||[]).find(x=>x.f.id===f.id)||{f,variants:f.variants};
    BBSR.invoke('product-detail','open',m);
    if(hit&&m.variants.some(v=>v.code===hit.code)){ S.sel={colour:hit.colour,code:hit.code}; BBSR.invoke('product-detail','render'); }
    const row=hit&&BBSR.root.querySelector('.bbsr-product-detail__row--selected');
    const grid=BBSR.rootOf('product-grid');
    if(row) setTimeout(()=>row.scrollIntoView({behavior:BBSR.scrollBehavior(),block:'center'}),80);
    else if(grid) w.scrollTo({top:grid.offsetTop-70,behavior:BBSR.scrollBehavior()});
  }

  qIn.addEventListener('input',render);
  qIn.addEventListener('focus',()=>{ if(qIn.value.trim()&&qList.hidden) render(); });
  qIn.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){ e.preventDefault(); if(qList.hidden) render(); setActive(qActive+1); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); if(!qList.hidden) setActive(qActive<0?-1:qActive-1); }
    else if(e.key==='Enter'){ e.preventDefault(); if(qList.hidden) render(); const r=qItems[qActive>=0?qActive:0]; if(r) pick(r); }
    else if(e.key==='Escape'){ if(!qList.hidden){ close(); e.stopPropagation(); } }
  });
  qList.addEventListener('mousedown',e=>e.preventDefault());
  qList.addEventListener('click',e=>{ const li=e.target.closest('li[data-i]'); if(li) pick(qItems[+li.dataset.i]); });
  document.addEventListener('click',e=>{ if(!root.contains(e.target)) close(); });
  BBSR.on('reset',()=>{ qIn.value=''; qList.hidden=true; });

  return {close,goToProduct};
});
})(window);
