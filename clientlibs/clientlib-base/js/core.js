/* ==========================================================================
   BBSR core  (clientlib-base)  - load FIRST.
   BBSR = "B. Braun Sample Request". Everything lives on window.BBSR.

   Provides:
   - BBSR.config      runtime config (merged from window.BBSR_CONFIG)
   - BBSR.state       shared state (persona, filters, cart, form)
   - BBSR.register()  component registry: each component script calls
                      BBSR.register('<name>', initFn). On DOM ready, initFn(root)
                      runs once for the element with data-cmp-is="bbsr-<name>".
                      A component that is not on the page is simply skipped.
   - BBSR.invoke()    safe call into another component's public API
   - BBSR.on/emit()   event bus. Events are also dispatched on document as
                      "bbsr:<name>" CustomEvents, so AEM analytics / the Adobe
                      Client Data Layer can listen without touching this code.
   - helpers          $, esc, t (i18n), copyText/copyHtml (authored copy),
                      reveal, toast, cart, setPersona, resetAll

   Events emitted: ready, persona-changed, cart-changed, checkout-changed,
   catalog-state, catalog-updated, request-submitted, request-failed, reset
   ========================================================================== */
(function(w,d){
'use strict';
const BBSR=w.BBSR=w.BBSR||{};

/* ---------- Config ----------
   AEM: render window.BBSR_CONFIG in the page BEFORE the clientlibs load
   (e.g. from a context-aware configuration or page policy). Anything not set
   falls back to these defaults. See HANDOFF.md > Configuration. */
const DEFAULTS={
  damRoot:'/content/dam/bbraun-sample-request',   // product photos: <damRoot>/<productImageFolder>/<PRID>.jpg
  productImageFolder:'products',
  productImageExt:'jpg',
  locale:'en-AU',
  timeZone:'Australia/Sydney',
  endpoints:{
    catalog:'',          // MULESOFT: GET  product catalogue rows
    sampleRequest:'',    // MULESOFT: POST sample request (checkout submit)
    addressSuggest:'',   // MULESOFT: GET  address suggestions  (?q=)
    addressDetails:''    // MULESOFT: GET  one address, URL contains {id}
  },
  requestHeaders:{},     // extra headers on every MuleSoft call (client_id, CSRF token, ...)
  requestCredentials:'same-origin',
  requestTimeoutMs:20000,
  address:{
    googleApiKey:'',                 // optional direct Google Places (New) lookup when no MuleSoft address endpoint
    allowOpenStreetMapFallback:true  // dev/demo only: free Nominatim lookup. Set false in production.
  }
};
const user=w.BBSR_CONFIG||{};
BBSR.config=Object.assign({},DEFAULTS,user,{
  endpoints:Object.assign({},DEFAULTS.endpoints,user.endpoints),
  address:Object.assign({},DEFAULTS.address,user.address),
  requestHeaders:Object.assign({},DEFAULTS.requestHeaders,user.requestHeaders)
});

/* ---------- Helpers ---------- */
BBSR.$=(s,ctx)=>(ctx||d).querySelector(s);
BBSR.$$=(s,ctx)=>[...(ctx||d).querySelectorAll(s)];
BBSR.esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduceMotion=w.matchMedia?matchMedia('(prefers-reduced-motion:reduce)').matches:false;
BBSR.scrollBehavior=()=>reduceMotion?'auto':'smooth';
const fill=(s,vars)=>vars?String(s).replace(/\{(\w+)\}/g,(m,k)=>k in vars?vars[k]:m):String(s);

/* i18n: short UI microcopy (labels, validation messages, counts, aria text).
   Defaults live in i18n.js; window.BBSR_I18N (or an AEM i18n dictionary
   rendered into it) overrides any key. */
BBSR.t=(key,vars)=>{
  const dict=Object.assign({},BBSR.i18n||{},w.BBSR_I18N||{});
  if(!(key in dict)){ console.warn('[BBSR] missing i18n key: '+key); return key; }
  return fill(dict[key],vars);
};

/* Authored copy: marketer-editable text is rendered by AEM into
   <template data-bbsr-copy="key"> elements inside each component (see the
   "AEM DIALOG FIELD" comments in the component HTML). JS reads it from there. */
BBSR.copyEl=(root,key)=>root.querySelector('template[data-bbsr-copy="'+key+'"]');
BBSR.copyText=(root,key,vars)=>{
  const t=BBSR.copyEl(root,key);
  if(!t){ console.warn('[BBSR] missing authored copy: '+key); return ''; }
  return fill(t.content.textContent.replace(/\s+/g,' ').trim(),vars);
};
BBSR.copyHtml=(root,key,vars)=>{   /* authored rich text; vars are escaped */
  const t=BBSR.copyEl(root,key);
  if(!t){ console.warn('[BBSR] missing authored copy: '+key); return ''; }
  const safe={}; if(vars) Object.keys(vars).forEach(k=>safe[k]=BBSR.esc(vars[k]));
  return fill(t.innerHTML.trim(),safe);
};

/* ---------- Shared state ---------- */
const S=BBSR.state={
  persona:null,          // 'nurse' (clinician ordering for a hospital) | 'individual'
  cat:null,              // 'ostomy' | 'continence'
  a:'',b:'',c:'',        // filter selections: system/product type, pouch type, coupling ring
  basket:[],             // [{code,name,colour,size,f}]
  cur:null,              // product shown on the detail view: {f, variants}
  sel:{},                // highlighted variant on the detail view
  ms:[],                 // current grid matches
  form:{},               // checkout field values, keyed by field name
  reqFor:'',             // clinician request type code
  consent:{mkt:true,priv:false}
};

/* ---------- Event bus ---------- */
BBSR.on=(name,fn)=>d.addEventListener('bbsr:'+name,e=>fn(e.detail||{}));
BBSR.emit=(name,detail)=>d.dispatchEvent(new CustomEvent('bbsr:'+name,{detail:detail||{}}));

/* ---------- Component registry ---------- */
const inits=[];
BBSR.components={};
BBSR.register=(name,initFn)=>{ inits.push([name,initFn]); };
BBSR.invoke=(name,method,...args)=>{
  const c=BBSR.components[name];
  return c&&typeof c[method]==='function'?c[method](...args):undefined;
};
BBSR.rootOf=name=>BBSR.root&&BBSR.root.querySelector('[data-cmp-is="bbsr-'+name+'"]');

/* ---------- Small shared behaviours ---------- */
BBSR.reveal=el=>{
  if(!el) return false;
  const was=el.hidden; el.hidden=false;
  requestAnimationFrame(()=>setTimeout(()=>el.scrollIntoView({behavior:BBSR.scrollBehavior(),block:'start'}),60));
  return was;
};
BBSR.toast=msg=>{
  const t=d.createElement('div'); t.className='bbsr-toast'; t.setAttribute('role','status'); t.textContent=msg;
  (BBSR.root||d.body).appendChild(t); setTimeout(()=>t.remove(),2200);
};
BBSR.setPersona=who=>{ S.persona=who; BBSR.emit('persona-changed',{persona:who}); };
BBSR.isClinician=()=>S.persona==='nurse';
BBSR.setCheckoutMode=on=>{
  if(!BBSR.root||BBSR.inCheckout()===!!on) return;
  BBSR.root.classList.toggle('bbsr--checkout',!!on); BBSR.emit('checkout-changed',{open:!!on});
};
BBSR.inCheckout=()=>!!BBSR.root&&BBSR.root.classList.contains('bbsr--checkout');

/* Cart: the list of requested samples. Every change emits "cart-changed". */
BBSR.cart={
  items:()=>S.basket,
  count:()=>S.basket.length,
  has:code=>S.basket.some(b=>b.code===code),
  add(item){ if(this.has(item.code)) return false; S.basket.push(item); BBSR.emit('cart-changed',{action:'add',code:item.code}); return true; },
  remove(code){ S.basket=S.basket.filter(b=>b.code!==code); BBSR.emit('cart-changed',{action:'remove',code}); },
  clear(){ S.basket=[]; BBSR.emit('cart-changed',{action:'clear'}); }
};

/* "Start a new request": clear everything and go back to the top. */
BBSR.resetAll=()=>{
  S.form={}; S.reqFor=''; S.consent={mkt:true,priv:false}; S.cat=null; S.a=S.b=S.c=''; S.persona=null;
  BBSR.cart.clear();
  BBSR.emit('reset');
  w.scrollTo(0,0);
};

/* ---------- Boot ---------- */
function boot(){
  if(BBSR._booted) return; BBSR._booted=true;
  BBSR.root=d.querySelector('[data-cmp-is="bbsr-app"]')||d.body;
  inits.forEach(([name,fn])=>{
    const el=BBSR.root.querySelector('[data-cmp-is="bbsr-'+name+'"]');
    if(!el) return;   // component not placed on this page
    try{ BBSR.components[name]=fn(el)||{}; }
    catch(err){ console.error('[BBSR] component "'+name+'" failed to initialise',err); }
  });
  BBSR.emit('ready');
}
BBSR.boot=boot;
if(d.readyState==='loading') d.addEventListener('DOMContentLoaded',boot); else setTimeout(boot,0);
})(window,document);
