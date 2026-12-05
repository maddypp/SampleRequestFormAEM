/* ==========================================================================
   Product media  (clientlib-catalog)  - product photo or drawn fallback.

   Photos live in the DAM, named after the product's catalogue ID (the PRID
   number in its webShopUrl):
     <damRoot>/products/PRID00007527.jpg               main photo
     <damRoot>/products/PRID00007527_transparent.jpg   optional photo for one colour
   damRoot comes from BBSR_CONFIG (default /content/dam/bbraun-sample-request).

   PHOTOS is an image manifest: it lists every photo that exists so the page
   never requests a missing file. Products not listed keep the drawn SVG.
   AEM/MuleSoft option: replace this manifest with an image field on the
   catalogue rows, or a DAM query, so new photos don't need a code change.
   Colour suffixes are lower case with dashes: transparent, split-cover-beige ...
   ========================================================================== */
(function(w,d){
'use strict';
const BBSR=w.BBSR, esc=BBSR.esc;

const PHOTOS={
  PRID00000889:[],
  PRID00002985:[],
  PRID00002986:[],
  PRID00003117:[],
  PRID00003274:[],
  PRID00004603:[],
  PRID00004605:[],
  PRID00004606:[],
  PRID00004752:[],
  PRID00004757:['transparent'],
  PRID00004758:['transparent'],
  PRID00004772:[],
  PRID00006471:[],
  PRID00006551:[],
  PRID00006597:['transparent'],
  PRID00006612:['beige','split-cover-beige'],
  PRID00006775:[],
  PRID00006944:[],
  PRID00007527:['transparent'],
  PRID00007529:['transparent'],
  PRID00007531:[],
  PRID00007532:['transparent'],
  PRID00007536:[],
  PRID00007541:[],
  PRID00010144:['transparent'],
  PRID00010145:['transparent'],
  PRID00014655:[],
  PRID00014657:[],
  PRID00014659:[],
  PRID00014661:[],
  PRID00015574:[],
  PRID00015576:[],
  PRID00017275:[],
  PRID00003164:[]
};
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const photoId=f=>{ const m=(f.url||'').match(/PRID\d+/i); return m?m[0].toUpperCase():slug(f.name); };
const imageUrl=(id,suffix)=>{
  const c=BBSR.config, root=String(c.damRoot||'').replace(/\/+$/,'');
  return (root?root+'/':'')+c.productImageFolder+'/'+id+(suffix?'_'+suffix:'')+'.'+c.productImageExt;
};

/* Returns HTML: an <img> when a photo exists, otherwise the drawn SVG.
   byColour=true picks the colour-specific photo when there is one. */
function art(f,colour,byColour){
  const svg=drawArt(f,colour), id=photoId(f), cols=PHOTOS[id];
  if(!cols) return svg;
  const c=byColour&&colour&&colour!=='Standard'?slug(colour):'';
  const src=imageUrl(id,c&&cols.includes(c)?c:'');
  return `<img class="bbsr-product-media" src="${esc(src)}" alt="" loading="lazy" data-fb="${esc(svg)}">`;
}
/* if a photo fails to load, swap in the drawing */
d.addEventListener('error',e=>{
  const t=e.target; if(!t||t.tagName!=='IMG'||!t.classList.contains('bbsr-product-media')) return;
  t.outerHTML=t.dataset.fb;
},true);

/* ---------- Product illustrations (generic, drawn in SVG) ---------- */
let uid=0;
function drawArt(f,colour){
  const COL_HEX=BBSR.catalog.COL_HEX;
  const id='bbsr-g'+(uid++), c=colour||'Standard';
  const fill=c==='Transparent'?'#e4f1f5':/split/i.test(c)?`url(#${id})`:(COL_HEX[c]||'#e6cdae');
  const stroke=c==='Transparent'?'#6a9aa9':'#7a5a3c';
  const dash=c==='Transparent'?' stroke-dasharray="5 4"':'';
  const defs=`<defs><linearGradient id="${id}" x1="0" x2="1"><stop offset=".5" stop-color="#e6cdae"/><stop offset=".5" stop-color="#f6efe2"/></linearGradient></defs>`;
  let body='';
  const kind=f.kind||(f.sys==='Accessories'?'accessory':(f.part==='Baseplate'?'baseplate':'pouch'));
  const convex=/convex/i.test(f.contour||'');
  if(kind==='pouch'){
    const drain=f.type&&f.type!=='Closed';
    body=`<path d="M62 30Q100 12 138 30Q158 100 140 150Q100 168 60 150Q42 100 62 30Z" fill="${fill}" stroke="${stroke}" stroke-width="3"${dash}/>
      <circle cx="100" cy="54" r="15" fill="#fff" stroke="${stroke}" stroke-width="3"/>
      ${convex?`<circle cx="100" cy="54" r="24" fill="none" stroke="${stroke}" stroke-width="2" opacity=".6"/>`:''}
      ${drain?`<path d="M72 160h56v16q-28 8-56 0Z" fill="${fill}" stroke="${stroke}" stroke-width="3"${dash}/><path d="M78 170h44" stroke="${stroke}" stroke-width="3"/>`:''}`;
  }else if(kind==='baseplate'){
    body=`<circle cx="100" cy="100" r="70" fill="${fill}" stroke="${stroke}" stroke-width="3"/>
      <circle cx="100" cy="100" r="22" fill="#fff" stroke="${stroke}" stroke-width="3"/>
      <circle cx="100" cy="100" r="38" fill="none" stroke="${stroke}" stroke-width="3" stroke-dasharray="3 6"/>
      ${convex?`<circle cx="100" cy="100" r="52" fill="none" stroke="${stroke}" stroke-width="2" opacity=".6"/>`:''}`;
  }else if(kind==='catheter'){
    body=`<path d="M40 160L150 50" stroke="#6fb6c9" stroke-width="14" stroke-linecap="round"/><path d="M146 38l30 30-18 18-30-30Z" fill="#cfe7ee" stroke="#4a8fa3" stroke-width="3"/><circle cx="46" cy="154" r="4" fill="#fff"/>`;
  }else if(kind==='bag'){
    body=`<path d="M100 12v34" stroke="#6fb6c9" stroke-width="7" stroke-linecap="round"/><path d="M58 52h84v90Q100 176 58 142Z" fill="#e9f4f7" stroke="#4a8fa3" stroke-width="3"/><path d="M70 84h60M70 104h60M70 124h60" stroke="#4a8fa3" stroke-width="2" opacity=".5"/>`;
  }else{
    body=`<rect x="64" y="46" width="72" height="120" rx="14" fill="${c==='Black'?'#2b2f31':'#e8eef0'}" stroke="#587073" stroke-width="3"/><rect x="76" y="26" width="48" height="26" rx="6" fill="#0b7a6b"/><rect x="78" y="82" width="44" height="40" rx="6" fill="#fff" opacity=".85"/>`;
  }
  return `<svg viewBox="0 0 200 200" aria-hidden="true">${defs}${body}</svg>`;
}

/* colour swatch used in the variant table */
function swatch(c){
  return /split/i.test(c)?'linear-gradient(90deg,#e6cdae 50%,#f6efe2 50%)':c==='Transparent'?'linear-gradient(135deg,#fff 45%,#cfe3e8 46%)':(BBSR.catalog.COL_HEX[c]||'#ddd');
}

BBSR.media={art,drawArt,swatch,imageUrl,photoId,PHOTOS};
})(window,document);
