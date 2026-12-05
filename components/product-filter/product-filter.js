/* ==========================================================================
   Product filter  (bbsr-product-filter)
   Renders the cascading dropdowns from the catalogue and shows the grid as
   soon as enough has been chosen.
   DYNAMIC DATA: options come from BBSR.catalog.*Options(), i.e. from the
   MuleSoft catalogue. They re-render when the live catalogue arrives.
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, $=BBSR.$, esc=BBSR.esc;

BBSR.register('product-filter',root=>{
  const Q=BBSR.catalog, c=k=>BBSR.copyText(root,k);
  const fields=$('#bbsr-product-filter-fields',root), heading=$('#bbsr-product-filter-heading',root);

  function select(id,label,ph,opts,val,hint){
    return `<div class="bbsr-product-filter__field"><label class="bbsr-product-filter__label" for="${id}">${esc(label)}</label><select class="bbsr-product-filter__select${val?' bbsr-product-filter__select--set':''}" id="${id}" data-filter="${id.slice(-1)}"><option value="" ${val?'':'selected'} disabled>${esc(ph)}</option>${opts.map(o=>`<option value="${esc(o[0])}" ${o[0]===val?'selected':''}>${esc(o[1])}</option>`).join('')}</select>${hint?`<div class="bbsr-product-filter__hint">${esc(hint)}</div>`:''}</div>`;
  }
  function render(){
    let h='';
    if(S.cat==='ostomy'){
      h+=select('bbsr-filter-a',c('systemLabel'),c('systemPlaceholder'),Q.sysOptions(),S.a);
      if(S.a&&S.a!=='Accessories') h+=select('bbsr-filter-b',c('pouchTypeLabel'),c('pouchTypePlaceholder'),Q.typeOptions(),S.b);
      if(Q.is2(S.a)&&S.b) h+=select('bbsr-filter-c',c('ringLabel'),c('ringPlaceholder'),Q.ringOptions(),S.c,c('ringHint'));
    }else{
      h+=select('bbsr-filter-a',c('continenceLabel'),c('continencePlaceholder'),Q.contOptions(),S.a);
    }
    fields.innerHTML=h;
  }
  const setHeading=()=>{ heading.textContent=c(S.cat==='ostomy'?'headingOstomy':'headingContinence'); };
  const ready=()=>S.cat==='ostomy'
    ? (S.a==='Accessories'||(S.a==='1 Piece'&&S.b)||(Q.is2(S.a)&&S.b&&S.c))
    : !!S.a;

  fields.addEventListener('change',e=>{
    const which=e.target.dataset.filter, v=e.target.value;
    if(which==='a'){S.a=v;S.b='';S.c='';}
    if(which==='b'){S.b=v;S.c='';}
    if(which==='c'){S.c=v;}
    render();
    const f=$('#'+e.target.id,root); if(f) f.focus({preventScroll:true});
    if(ready()) BBSR.invoke('product-grid','show'); else BBSR.invoke('product-grid','hide');
  });
  BBSR.on('catalog-updated',()=>{ if(S.cat) render(); });
  BBSR.on('reset',()=>{ root.hidden=true; });

  return {
    render,
    /* category chosen: set heading, render, scroll to this step */
    open(){ setHeading(); render(); BBSR.reveal(root); },
    /* used by search: reflect current state without scrolling */
    syncToState(){ setHeading(); root.hidden=false; render(); }
  };
});
})(window);
