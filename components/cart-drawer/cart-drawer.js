/* ==========================================================================
   Cart drawer  (bbsr-cart-drawer)
   Lists BBSR.cart items, lets the visitor remove them, and opens checkout.
   Escape or a click on the scrim closes it.
   ========================================================================== */
(function(w,d){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, $=BBSR.$, esc=BBSR.esc;

BBSR.register('cart-drawer',root=>{
  const mount=$('.bbsr-cart-drawer__mount',root), c=k=>BBSR.copyText(root,k);
  const isOpen=()=>!!mount.firstElementChild;

  function open(){
    const items=BBSR.cart.items();
    const sub=c(S.persona==='nurse'?'subtitleClinician':S.persona?'subtitleIndividual':'subtitleDefault');
    const title=c('title');
    mount.innerHTML=`<div class="bbsr-cart-drawer__scrim" data-drawer-close></div>
  <aside class="bbsr-cart-drawer__panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="bbsr-cart-drawer__header"><div><h3 class="bbsr-cart-drawer__title">${esc(title)}</h3><div class="bbsr-cart-drawer__subtitle">${esc(sub)}</div></div><button class="bbsr-icon-button" id="bbsr-cart-drawer-close" type="button" data-drawer-close aria-label="${esc(BBSR.t('aria.close'))}">✕</button></div>
    ${items.length?`<ul class="bbsr-cart-drawer__list">${items.map(b=>`<li class="bbsr-cart-drawer__item">${BBSR.media.art(b.f,b.colour,true)}<div class="bbsr-cart-drawer__item-text"><b>${esc(b.name)}</b><br><small class="bbsr-cart-drawer__item-meta">${b.colour!=='Standard'?esc(b.colour)+' · ':''}${esc(b.size)} · ${esc(b.code)}</small></div><button class="bbsr-icon-button" data-rm="${esc(b.code)}" type="button" aria-label="${esc(BBSR.t('aria.remove',{name:b.name}))}">✕</button></li>`).join('')}</ul>`:`<p class="bbsr-cart-drawer__empty">${esc(c('empty'))}</p>`}
    <button class="bbsr-button" id="bbsr-cart-drawer-checkout" type="button" ${items.length?'':'disabled'}>${esc(c('checkoutCta'))}</button>
  </aside>`;
    $('#bbsr-cart-drawer-close',root).focus();
  }
  function close(){ mount.innerHTML=''; }

  root.addEventListener('click',e=>{
    if(e.target.closest('[data-drawer-close]')){ close(); return; }
    const r=e.target.closest('[data-rm]');
    if(r){ BBSR.cart.remove(r.dataset.rm); open(); return; }
    if(e.target.closest('#bbsr-cart-drawer-checkout')){ close(); BBSR.invoke('checkout','open'); }
  });
  d.addEventListener('keydown',e=>{ if(e.key==='Escape'&&isOpen()) close(); });

  return {open,close,isOpen};
});
})(window,document);
