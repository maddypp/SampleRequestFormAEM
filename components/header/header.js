/* ==========================================================================
   Header  (bbsr-header)
   - shows the persona pill once a persona is chosen; clicking it goes back to
     the hero (and leaves checkout)
   - keeps the cart count in sync
   - opens the Contact modal and the Cart drawer
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, $=BBSR.$;

BBSR.register('header',root=>{
  const pill=$('#bbsr-persona-pill',root), pillText=$('#bbsr-persona-pill-text',root), count=$('#bbsr-cart-count',root);

  BBSR.on('persona-changed',({persona})=>{
    pill.hidden=!persona;
    pillText.textContent=BBSR.copyText(root,persona==='nurse'?'personaClinician':'personaIndividual');
  });
  BBSR.on('cart-changed',()=>{ count.textContent=BBSR.cart.count(); });
  BBSR.on('reset',()=>{ pill.hidden=true; });

  pill.addEventListener('click',()=>{
    BBSR.invoke('checkout','leave');
    const hero=BBSR.rootOf('persona-hero');
    if(hero) hero.scrollIntoView({behavior:BBSR.scrollBehavior()});
  });
  $('#bbsr-contact-open',root).addEventListener('click',()=>BBSR.invoke('contact-modal','open'));
  $('#bbsr-cart-open',root).addEventListener('click',()=>BBSR.invoke('cart-drawer','open'));

  return {el:root};
});
})(window);
