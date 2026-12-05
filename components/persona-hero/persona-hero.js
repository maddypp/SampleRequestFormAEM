/* ==========================================================================
   Persona hero  (bbsr-persona-hero)
   Choosing a half sets the persona and reveals the Category Picker.
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR;

BBSR.register('persona-hero',root=>{
  BBSR.$$('[data-persona]',root).forEach(b=>b.addEventListener('click',()=>{
    BBSR.setPersona(b.dataset.persona);
    BBSR.invoke('category-picker','show');
  }));
  return {el:root};
});
})(window);
