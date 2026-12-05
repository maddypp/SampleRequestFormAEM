/* ==========================================================================
   Contact modal  (bbsr-contact-modal)
   Focus is trapped inside while open; Escape or a click outside the card closes it.
   ========================================================================== */
(function(w,d){
'use strict';
const BBSR=w.BBSR, $=BBSR.$;

BBSR.register('contact-modal',root=>{
  let opener=null;
  const card=$('#bbsr-contact-modal-card',root), closeBtn=$('#bbsr-contact-modal-close',root);
  function open(){
    opener=d.activeElement; BBSR.invoke('product-search','close');
    root.hidden=false; d.body.classList.add('bbsr-noscroll'); closeBtn.focus();
  }
  function close(){
    if(root.hidden) return; root.hidden=true; d.body.classList.remove('bbsr-noscroll');
    if(opener&&opener.focus) opener.focus(); opener=null;
  }
  closeBtn.addEventListener('click',close);
  root.addEventListener('click',e=>{ if(!card.contains(e.target)&&!closeBtn.contains(e.target)) close(); });
  d.addEventListener('keydown',e=>{
    if(root.hidden) return;
    if(e.key==='Escape'){ close(); e.stopPropagation(); }
    else if(e.key==='Tab'){
      const f=BBSR.$$('button,a[href]',root), first=f[0], last=f[f.length-1];
      if(e.shiftKey&&d.activeElement===first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey&&d.activeElement===last){ e.preventDefault(); first.focus(); }
      else if(!root.contains(d.activeElement)){ e.preventDefault(); first.focus(); }
    }
  },true);
  return {open,close};
});
})(window,document);
