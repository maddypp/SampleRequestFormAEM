/* ==========================================================================
   Persona modal  (bbsr-persona-modal)
   open(next): show the modal; picking an option sets the persona, then runs next().
   Focus is trapped inside while open; Escape closes it.
   ========================================================================== */
(function(w,d){
'use strict';
const BBSR=w.BBSR, $=BBSR.$;

BBSR.register('persona-modal',root=>{
  let opener=null, next=null;
  function open(cb){
    next=cb; opener=d.activeElement; BBSR.invoke('product-search','close');
    root.hidden=false; d.body.classList.add('bbsr-noscroll'); $('[data-who]',root).focus();
  }
  function close(){
    if(root.hidden) return; root.hidden=true; d.body.classList.remove('bbsr-noscroll'); next=null;
    if(opener&&opener.focus) opener.focus(); opener=null;
  }
  $('#bbsr-persona-modal-close',root).addEventListener('click',close);
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-who]'); if(!b) return;
    const cb=next; root.hidden=true; d.body.classList.remove('bbsr-noscroll'); next=null; opener=null;
    BBSR.setPersona(b.dataset.who); if(cb) cb();
  });
  d.addEventListener('keydown',e=>{
    if(root.hidden) return;
    if(e.key==='Escape'){ close(); e.stopPropagation(); }
    else if(e.key==='Tab'){
      const f=BBSR.$$('button',root), first=f[0], last=f[f.length-1];
      if(e.shiftKey&&d.activeElement===first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey&&d.activeElement===last){ e.preventDefault(); first.focus(); }
      else if(!root.contains(d.activeElement)){ e.preventDefault(); first.focus(); }
    }
  },true);
  return {open,close};
});
})(window,document);
