/* ==========================================================================
   Back navigation  (bbsr-back-nav)
   Works out the current step from scroll position and steps back one.
   Flow steps are any elements with data-bbsr-flow-step, in DOM order, so
   authors can reorder components without touching this code.
   ========================================================================== */
(function(w,d){
'use strict';
const BBSR=w.BBSR, $=BBSR.$;

BBSR.register('back-nav',root=>{
  const btn=$('#bbsr-back-nav-button',root), label=$('.bbsr-back-nav__label',root);
  const steps=()=>BBSR.$$('[data-bbsr-flow-step]',BBSR.root);
  const detailOpen=()=>{ const el=BBSR.rootOf('product-detail'); return !!el&&!el.hidden; };

  /* returns the current step element, or 'checkout' */
  function stepNow(){
    if(BBSR.inCheckout()) return 'checkout';
    const all=steps(); let cur=all[0];
    all.forEach(el=>{ if(!el.hidden&&el.getBoundingClientRect().top<=w.innerHeight*0.45) cur=el; });
    return cur;
  }
  function sync(){
    const header=BBSR.rootOf('header');
    if(header) BBSR.root.style.setProperty('--bbsr-header-h',header.offsetHeight+'px');
    const s=stepNow(), first=steps()[0];
    const hide=s===first; if(root.hidden!==hide) root.hidden=hide;   // only write on change (this element is inside the observed subtree)
    const onGrid=s!=='checkout'&&s&&s.matches('[data-cmp-is="bbsr-product-grid"]');
    label.textContent=BBSR.t(s==='checkout'?'back.toProducts':onGrid&&detailOpen()?'back.toResults':'back.default');
  }
  btn.addEventListener('click',()=>{
    const s=stepNow(), go=el=>el.scrollIntoView({behavior:BBSR.scrollBehavior(),block:'start'});
    if(s==='checkout'){ BBSR.invoke('checkout','exit'); return; }
    if(s&&s.matches('[data-cmp-is="bbsr-product-grid"]')&&detailOpen()){ BBSR.invoke('product-detail','close'); sync(); return; }
    const all=steps(), i=all.indexOf(s);
    if(i>0){ let j=i-1; while(j>0&&all[j].hidden) j--; go(all[j]); }
  });

  let raf=0; const queue=()=>{ cancelAnimationFrame(raf); raf=requestAnimationFrame(sync); };
  w.addEventListener('scroll',queue,{passive:true}); w.addEventListener('resize',queue);
  new MutationObserver(queue).observe(BBSR.root,{subtree:true,attributes:true,attributeFilter:['hidden','class']});
  sync();
  return {sync};
});
})(window,document);
