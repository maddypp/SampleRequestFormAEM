/* ==========================================================================
   Category picker  (bbsr-category-picker)
   Sets the category (ostomy | continence), resets the filters and reveals
   the Product Filter step.
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, $=BBSR.$;

BBSR.register('category-picker',root=>{
  const intro=$('#bbsr-category-picker-intro',root);
  const opts=BBSR.$$('[data-cat]',root);
  const press=()=>opts.forEach(x=>x.setAttribute('aria-pressed',x.dataset.cat===S.cat));

  BBSR.on('persona-changed',({persona})=>{
    intro.textContent=BBSR.copyText(root,persona==='nurse'?'introClinician':'introIndividual');
  });
  opts.forEach(b=>b.addEventListener('click',()=>{
    S.cat=b.dataset.cat; S.a=S.b=S.c='';
    press();
    BBSR.invoke('product-grid','hide');
    BBSR.invoke('product-filter','open');
  }));
  BBSR.on('reset',()=>{ root.hidden=true; opts.forEach(x=>x.setAttribute('aria-pressed','false')); });

  return {
    show:()=>BBSR.reveal(root),
    /* used by search: reflect S.cat without scrolling */
    syncToState(){ press(); if(!intro.textContent) intro.textContent=BBSR.copyText(root,'introDefault'); root.hidden=false; }
  };
});
})(window);
