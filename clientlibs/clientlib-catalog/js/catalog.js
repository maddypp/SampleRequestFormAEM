/* ==========================================================================
   Catalog  (clientlib-catalog)  - turns spreadsheet-style rows into products,
   and answers the queries the UI needs (filter options, matches, search).
   Load after core.js and catalog-snapshot.js.

   Public API (BBSR.catalog):
     products              current product list (built from snapshot, then live data)
     FIELDS / FIELD_NAMES  expected row fields (see "Row format" below)
     build(rows)           rows -> products
     sysOptions() typeOptions() ringOptions() contOptions()   filter dropdown options
     matches()             products matching the current filter state
     search(query)         client-side search over products
     tileName(f,ring)      short product name used on cards
     is2(system)           true for 2-piece systems
     COL_HEX               colour swatches

   Row format
   ----------
   A row is either an array in FIELDS order (the snapshot) or an object using
   the FIELD_NAMES keys (what the MuleSoft catalog endpoint should return):

     businessArea, category, couplingRing, holeSize, colour, subCategory,
     baseplateType, pouchType, size, specifications, length, volume,
     productCode, description, packQty, unitOfMeasure, webShopUrl

   Grouping rule (inherited from the source spreadsheet): rows must arrive in
   sheet order. A row whose webShopUrl is filled starts a new product; the
   following rows with an empty webShopUrl are that product's variants
   (sizes / colours). webShopUrl containing "Not promoted" or "Old product"
   hides the group.
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR;
const S=BBSR.state;

/* ---- row fields ---- */
const FIELDS=['area','category','ring','hole','colour','sub','baseType','pouchType','size','spec','mmm','vol','code','desc','packQty','uom','web'];
const FIELD_NAMES={area:'businessArea',category:'category',ring:'couplingRing',hole:'holeSize',colour:'colour',sub:'subCategory',baseType:'baseplateType',pouchType:'pouchType',size:'size',spec:'specifications',mmm:'length',vol:'volume',code:'productCode',desc:'description',packQty:'packQty',uom:'unitOfMeasure',web:'webShopUrl'};

/* ---- category order and wording (taxonomy, not marketer copy) ---- */
const SYS_ORDER=['1 Piece','2 Piece Mechanical','2 Piece Adhesive','Accessories'];
const TYPE_ORDER=['Closed','Drainable','High flow','Uro'];
const TYPE_LABEL={'Closed':'Closed','Drainable':'Drainable','High flow':'High flow','Uro':'Uro (urostomy)'};
/* Continence rows have no category in the sheet, so they are sorted by description.
   Add or reorder rules here. Anything that matches no rule lands in "Other continence". */
const CONT_ORDER=['Intermittent catheters','Intermittent catheter sets','Foley catheters','Suprapubic catheters (Cystofix)','Urine drainage bags','Bladder irrigation','Accessories'];
const CONT_RULES=[
  ['Intermittent catheter sets',/^ACTREEN\b.*\bSET\b/],
  ['Intermittent catheters',/^ACTREEN\b/],
  ['Foley catheters',/\bCATH FOLEY\b/],
  ['Suprapubic catheters (Cystofix)',/^CYSTOFIX\b/],
  ['Bladder irrigation',/^URO[ -]?TAINER\b/],
  ['Accessories',/\b(STRAP|KLETT)\b/],
  ['Urine drainage bags',/\b(BAGS?|TRIBAG|UREOFIX)\b/]
];
const CONT_INFO={
  'Intermittent catheters':'Intermittent catheter.',
  'Intermittent catheter sets':'Intermittent catheter set.',
  'Foley catheters':'Indwelling Foley catheter.',
  'Suprapubic catheters (Cystofix)':'Cystofix suprapubic catheter system.',
  'Urine drainage bags':'Urine drainage bag.',
  'Bladder irrigation':'Bladder irrigation solution.',
  'Accessories':'Continence accessory.'
};
const COL_HEX={Beige:'#e6cdae','Split cover beige':'#e6cdae',Transparent:'#dcebf0',Standard:'#dbe6e8',White:'#f4f4f4',Black:'#2b2f31'};
const COL_ORDER=['Beige','Split cover beige','Transparent','White'];
const LEN_ORDER=['Mini','Midi','Maxi'];

/* ---- text helpers ---- */
const clean=v=>String(v==null?'':v).replace(/\s+/g,' ').trim();
const WORDS={TRSP:'Transparent',TRP:'Transparent',TRANSP:'Transparent',SC:'Split cover',CVX:'Convex',HF:'High Flow',RUP:"Roll'up",CL:'Closed',BGE:'Beige',NACL:'NaCl',ML:'mL',CM:'cm',PCS:'pcs',TURP:'TURP',SP:'SP',CE:'CE',INT:'INT',BAL:'BAL',SG:'SG',CTF:'CTF',BV:'BV'};
const UNITS={ML:'mL',L:'L',CM:'cm',MM:'mm',GMS:'gms'};
function prettyWord(w){
  if(w==="ROLL'UP") return "Roll'up";
  let m;
  if((m=w.match(/^CH0*(\d+)$/))) return 'Ch '+m[1];
  if((m=w.match(/^(\()?(\d+(?:[.,]\d+)?)(ML|L|CM|MM|GMS)(\))?$/))) return (m[1]||'')+m[2]+' '+UNITS[m[3]]+(m[4]||'');
  if((m=w.match(/^(\d+)X(\d+)ML$/))) return m[1]+' × '+m[2]+' mL';
  if(/^\d/.test(w)) return w;
  return w.split(/(['\-\/])/).map(p=>/^['\-\/]$/.test(p)?p:(WORDS[p]||p.replace(/[A-Za-z]+/g,s=>s[0]+s.slice(1).toLowerCase()))).join('');
}
function pretty(s){
  const t=clean(s).toUpperCase().split(' '), out=[];
  for(let i=0;i<t.length;i++){
    if((t[i]==='W'||t[i]==='WO')&&t[i+1]==='GUIDE'){ out.push(t[i]==='W'?'With':'Without'); continue; }
    out.push(prettyWord(t[i]));
  }
  return out.join(' ');
}
const sizeFmt=s=>clean(s).replace(/(\d)\s*(mm|cm)\b/gi,'$1 $2').replace(/(\d)-(\d)/g,'$1–$2');
const holeFmt=h=>{ const m=clean(h).match(/^(CTF|PC)\s*(\d+)(?:-(\d+))?$/i); if(!m) return clean(h);
  return (m[1].toUpperCase()==='CTF'?'Cut-to-fit ':'Pre-cut ')+m[2]+(m[3]?'–'+m[3]:'')+' mm'; };
const lenOf=d=>{ const m=d.toUpperCase().match(/\b(MINI|MIDI|MAXI)\b/); return m?m[1][0]+m[1].slice(1).toLowerCase():''; };
const listJoin=a=>a.length<3?a.join(' and '):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
function pouchTypeOf(d){
  d=d.toUpperCase();
  if(/\bHIGH FLOW\b|\bHF\b/.test(d)) return 'High flow';
  if(/\bURO\b/.test(d)) return 'Uro';
  if(/ROLL'?UP|\bRUP\b/.test(d)) return 'Drainable';
  if(/\bCLOSED\b|\bCL\b/.test(d)) return 'Closed';
  return '';
}
function contourOf(d){
  d=d.toUpperCase();
  if(/O.?CVX/.test(d)) return 'Soft convex';
  if(/\bCVX\b/.test(d)) return 'Convex';
  if(/\bACTIVE\b/.test(d)) return 'Soft flat';
  return 'Flat';
}

/* ---- build products from rows ---- */
const pick=(a,k,i)=>Array.isArray(a)?a[i]:(a[FIELD_NAMES[k]]!==undefined?a[FIELD_NAMES[k]]:a[k]);
const toRow=a=>{ const r={}; FIELDS.forEach((k,i)=>r[k]=clean(pick(a,k,i))); r.desc=r.desc.replace(/,\s+/g,' '); r.ringN=parseInt(r.ring,10)||0; return r; };
const SIZEISH=/^(?:\d+(?:[\/.,-]\d+)*|BEIGE|BGE|TRSP|TRP|TRANSP|TRANSPARENT|SC|SPLIT|COVER|MINI|MIDI|MAXI|CTF|CUTTOFIT|PC|B\d+|\d+MM)$/;
const COLOUR_WORD=/^(BEIGE|BGE|WHITE|TRSP|TRP|TRANSP|TRANSPARENT|BLACK|BV)$/;

function groupRows(rows){
  const words=s=>s.toUpperCase().split(' ');
  const lead=(a,b)=>{ let n=0; while(n<a.length&&n<b.length&&a[n]===b[n]) n++; return n; };
  const groups=[], blanks=[];
  rows.forEach((r,i)=>{ r.idx=i;
    if(r.web) groups.push({area:r.area.toLowerCase(),web:r.web,first:words(r.desc),at:i,rows:[r]}); else blanks.push(r); });
  blanks.forEach(r=>{
    const w=words(r.desc), area=r.area.toLowerCase();
    let prev=null; groups.forEach(g=>{ if(g.at<r.idx&&g.area===area) prev=g; });
    const l0=prev?lead(prev.first,w):0;
    let best=null, bl=0; groups.forEach(g=>{ if(g.area===area){ const l=lead(g.first,w); if(l>0&&l>=bl){ bl=l; best=g; } } });
    if(prev&&l0>=2) prev.rows.push(r);                 /* normal case: continues the group above */
    else if(best&&bl>=2&&bl>l0) best.rows.push(r);     /* row missed when merging: joins the group it matches best */
    else if(prev&&l0>0) prev.rows.push(r);
    else groups.push({area,web:'',first:w,at:r.idx,rows:[r]});
  });
  groups.forEach(g=>g.rows.sort((a,b)=>a.idx-b.idx));
  return groups.sort((a,b)=>a.rows[0].idx-b.rows[0].idx);
}

function buildCatalog(rawRows){
  const rows=(rawRows||[]).map(toRow).filter(r=>r.code&&r.desc);
  const out=[];
  groupRows(rows).forEach(g=>{
    /* the sheet's web-shop column says "Not promoted. Old product." for items that should stay out of the shop */
    if(g.web&&!/^https?:/i.test(g.web)&&/not promoted|old product/i.test(g.web)) return;
    const cont=/continence/.test(g.area), r0=g.rows[0];
    const f={id:'p'+out.length,cat:cont?'continence':'ostomy',url:/^https?:/i.test(g.web)?g.web:'',variants:[]};

    /* name = words shared by every row in the group, minus sizes, colours and lengths */
    const ws=g.rows.map(r=>r.desc.toUpperCase().split(' '));
    let n=0; while(ws.every(w=>n<w.length&&w[n]===ws[0][n])) n++;
    let pre=ws[0].slice(0,n), suf=[];
    if(cont){
      const last=ws[0][ws[0].length-1];
      if(ws.length>1&&n<ws[0].length&&/^\d+CM$/.test(last)&&ws.every(w=>w[w.length-1]===last)) suf=[last];
      pre=pre.filter(t=>!/^CH\d+$/.test(t)&&t!=='BV');
    }else{
      while(pre.length>1&&SIZEISH.test(pre[pre.length-1])) pre.pop();
      pre=pre.filter(t=>t!=='BV');
    }
    const nameToks=pre.concat(suf);
    f.name=pretty(nameToks.join(' '))||pretty(r0.desc);

    if(cont){
      const catRaw=(g.rows.find(r=>r.category)||{}).category||'';
      const d0=r0.desc.toUpperCase();
      f.group=/accessor/i.test(catRaw)?'Accessories':((CONT_RULES.find(x=>x[1].test(d0))||[])[0]||'Other continence');
      f.kind=/catheter|Cystofix/.test(f.group)?'catheter':f.group==='Urine drainage bags'?'bag':'accessory';
      f.crumbs=[f.group];
    }else{
      const catRaw=(g.rows.find(r=>r.category)||{}).category||'';
      const sub=(g.rows.find(r=>r.sub)||{}).sub||'';
      f.sys=/accessor/i.test(catRaw)?'Accessories':(catRaw||'Other');
      if(f.sys==='Accessories'){ f.kind='accessory'; f.group='Accessories'; f.sub=sub; f.crumbs=['Accessories'].concat(sub?[sub]:[]); }
      else{
        f.part=(/^2 Piece/.test(f.sys)&&sub==='Baseplate')?'Baseplate':'Pouch';
        f.kind=f.part==='Baseplate'?'baseplate':'pouch';
        if(f.part==='Baseplate'){ f.contour=r0.baseType||'Flat'; f.type=''; f.crumbs=[f.sys,f.contour+' baseplate']; }
        else{ f.type=r0.pouchType||pouchTypeOf(r0.desc)||'Closed'; f.contour=f.sys==='1 Piece'?contourOf(r0.desc):''; f.crumbs=[f.sys,f.type+' pouch']; f.name+=' Pouch'; }
      }
    }

    g.rows.forEach(r=>{
      const colour=r.colour||'Standard', len=lenOf(r.desc);
      let size;
      if(!cont&&f.sys!=='Accessories'){
        const hole=holeFmt(r.hole), ring=r.ringN?r.ringN+' mm coupling':'';
        size=(f.part==='Baseplate'?[ring,hole]:f.sys==='1 Piece'?[len,hole]:[len,ring]).filter(Boolean).join(' · ');
      }else{
        const pool=nameToks.slice();
        const rest=r.desc.toUpperCase().split(' ').filter(t=>{ const i=pool.indexOf(t); if(i>=0){ pool.splice(i,1); return false; } return !COLOUR_WORD.test(t); });
        size=[sizeFmt(r.size),pretty(rest.join(' '))].filter(Boolean).join(' · ');
      }
      const vol=/\d\s*ml$/i.test(r.vol)?r.vol.replace(/\s+/g,'').replace(/ml$/i,' mL'):'';   // some sheet rows hold a ring size in the Volume column; ignore those
      const specTxt=r.spec&&r.spec.replace(/\s+/g,'').toLowerCase()!==r.vol.replace(/\s+/g,'').toLowerCase()?r.spec.replace(/\bml\b/i,'mL').replace(/(\d)(mm|cm|g|mL)\b/g,'$1 $2'):'';
      const cls=r.mmm?r.mmm.charAt(0)+r.mmm.slice(1).toLowerCase():specTxt;
      f.variants.push({code:r.code,colour,size:size||'Standard',ring:r.ringN,len,full:pretty(r.desc),pack:r.packQty,uom:r.uom,cls,vol,idx:r.idx});
    });

    if(!cont){ /* colour, then length, then sheet order */
      const rank=(a,v)=>{ const i=a.indexOf(v); return i<0?a.length:i; };
      f.variants.sort((a,b)=>rank(COL_ORDER,a.colour)-rank(COL_ORDER,b.colour)||rank(LEN_ORDER,a.len)-rank(LEN_ORDER,b.len)||a.idx-b.idx);
    }
    const seen={}; f.variants.forEach(v=>{ const k=v.colour+'|'+v.size; seen[k]=(seen[k]||0)+1; });
    f.variants.forEach(v=>{ if(seen[v.colour+'|'+v.size]>1) v.size+=' ('+v.code+')'; });
    f.desc=describe(f);
    out.push(f);
  });
  return out;
}

function describe(f){
  const vs=f.variants, cols=[...new Set(vs.map(v=>v.colour))].filter(c=>c!=='Standard');
  const lens=LEN_ORDER.filter(l=>vs.some(v=>v.len===l));
  const rings=[...new Set(vs.map(v=>v.ring).filter(Boolean))].sort((a,b)=>a-b);
  const opening=[vs.some(v=>/Cut-to-fit/.test(v.size))&&'cut-to-fit',vs.some(v=>/Pre-cut/.test(v.size))&&'pre-cut'].filter(Boolean);
  const bits=[];
  if(f.cat==='continence'){ bits.push(CONT_INFO[f.group]||'Continence product.'); if(vs.length>1) bits.push(vs.length+' options available.'); return bits.join(' '); }
  if(f.sys==='Accessories') return 'Ostomy accessory'+(f.sub?' – '+f.sub.toLowerCase():'')+'.';
  const coupling=/Mechanical/.test(f.sys)?'mechanical':'adhesive';
  if(f.part==='Baseplate') bits.push('Two-piece '+coupling+' coupling '+f.contour.toLowerCase()+' baseplate.');
  else if(f.sys==='1 Piece') bits.push('One-piece '+f.type.toLowerCase()+' pouch with a '+f.contour.toLowerCase()+' baseplate.');
  else bits.push('Two-piece '+coupling+' coupling '+f.type.toLowerCase()+' pouch.');
  if(lens.length) bits.push('Available in '+listJoin(lens.map(l=>l.toLowerCase()))+' length'+(lens.length>1?'s':'')+'.');
  if(cols.length>1) bits.push('Colours: '+listJoin(cols.map(c=>c.toLowerCase()))+'.');
  if(rings.length) bits.push('Coupling rings: '+listJoin(rings.map(r=>r+' mm'))+'.');
  if(opening.length) bits.push('Opening: '+listJoin(opening)+'.');
  return bits.join(' ');
}

/* ---- queries used by the filter, grid and search components ---- */
const cat={products:[]};
function ordered(list,order){ const u=[...new Set(list)]; return u.sort((a,b)=>{ const x=order.indexOf(a), y=order.indexOf(b); return (x<0?99:x)-(y<0?99:y); }); }
const is2=a=>/^2 Piece/.test(a||'');
function sysOptions(){ return ordered(cat.products.filter(f=>f.cat==='ostomy').map(f=>f.sys),SYS_ORDER).map(v=>[v,v]); }
function typeOptions(){ return ordered(cat.products.filter(f=>f.cat==='ostomy'&&f.sys===S.a&&f.part==='Pouch').map(f=>f.type),TYPE_ORDER).map(v=>[v,TYPE_LABEL[v]||v]); }
function ringOptions(){ const set=new Set(); cat.products.forEach(f=>{ if(f.cat==='ostomy'&&f.sys===S.a&&f.part==='Pouch'&&f.type===S.b) f.variants.forEach(v=>v.ring&&set.add(v.ring)); }); return [...set].sort((a,b)=>a-b).map(n=>[String(n),n+' mm']); }
function contOptions(){ return ordered(cat.products.filter(f=>f.cat==='continence').map(f=>f.group),CONT_ORDER).map(v=>[v,v]); }

function matches(){
  const out=[];
  cat.products.forEach(f=>{
    if(f.cat!==S.cat) return;
    if(S.cat==='continence'){ if(f.group===S.a) out.push({f,variants:f.variants}); return; }
    if(f.sys!==S.a) return;
    if(S.a==='Accessories'||S.a==='1 Piece'){ if(S.a==='Accessories'||f.type===S.b) out.push({f,variants:f.variants}); return; }
    if(f.part==='Pouch'&&f.type!==S.b) return;
    const vs=f.variants.filter(v=>String(v.ring)===S.c);
    if(vs.length) out.push({f,variants:vs});
  });
  return out;
}

/* Simplified names shown on the product cards only (product pages keep the full name) */
const TILE_TYPE={'Closed':'Closed','Drainable':'Drainable','High flow':'High Flow','Uro':'Uro'};
function tileName(f,ringOverride){
  if(f.cat!=='ostomy'||f.sys==='Accessories') return f.name;
  const title=x=>String(x||'').replace(/\b\w/g,c=>c.toUpperCase());
  const ctr=title(f.contour);
  if(is2(f.sys)){
    const rg=ringOverride===null?'':(ringOverride||S.c), ring=rg?', '+rg+'mm':'';
    if(f.part==='Baseplate') return (ctr||'Flat')+' Baseplate'+ring;
    return (TILE_TYPE[f.type]||f.type)+' Pouch'+ring;
  }
  const t=TILE_TYPE[f.type]||f.type;
  return t&&ctr?t+', '+ctr:f.name;
}

/* ---- search ----
   MULESOFT INTEGRATION POINT (optional): search runs in the browser over the
   loaded catalogue, so no endpoint is required. If the catalogue grows too big
   to ship to the browser, replace this function with a call to a MuleSoft
   search endpoint that returns the same shape: [{f: product, hit: variant|null, score}] */
const norm=s=>String(s==null?'':s).toLowerCase().replace(/['’]/g,'').replace(/[-–\/]/g,' ').replace(/(\d)\s+(mm|ml|cm|l)\b/g,'$1$2').replace(/\s+/g,' ').trim();
function search(q){
  const toks=norm(q).split(' ').filter(Boolean); if(!toks.length) return [];
  const out=[];
  cat.products.forEach(f=>{
    const name=norm(f.name), pt=norm([f.name,f.sys,f.type,f.group,f.part,f.contour,f.cat].join(' '));
    const nameHit=toks.every(t=>pt.includes(t));
    let hit=null, score=0;
    for(const v of f.variants){
      const code=norm(v.code);
      if(toks.some(t=>t===code)){ hit=v; score=150; break; }
    }
    if(!hit){
      for(const v of f.variants){
        const code=norm(v.code);
        if(toks.some(t=>t.length>=3&&code.startsWith(t))&&toks.every(t=>code.startsWith(t)||pt.includes(t)||norm([v.full,v.size,v.colour].join(' ')).includes(t))){ hit=v; score=90; break; }
      }
    }
    if(!hit&&!nameHit){
      for(const v of f.variants){
        const vt=pt+' '+norm([v.code,v.full,v.size,v.colour,v.cls,v.vol,v.ring&&v.ring+'mm'].join(' '));
        if(toks.every(t=>vt.includes(t))){ hit=v; score=40; break; }
      }
    }
    if(nameHit) score=Math.max(score,60)+toks.filter(t=>name.includes(t)).length*15+(name.startsWith(toks[0])?10:0);
    if(!nameHit&&!hit) return;
    out.push({f,hit,score});
  });
  return out.sort((a,b)=>b.score-a.score||a.f.name.localeCompare(b.f.name));
}

Object.assign(cat,{FIELDS,FIELD_NAMES,COL_HEX,build:buildCatalog,pretty,toRow,groupRows,
  sysOptions,typeOptions,ringOptions,contOptions,matches,search,tileName,is2});
BBSR.catalog=cat;

/* Start from the snapshot so the page works instantly (and offline). */
cat.products=buildCatalog(BBSR.catalogSnapshot||[]);

/* ---------- Live catalogue ----------
   MULESOFT INTEGRATION POINT: GET BBSR_CONFIG.endpoints.catalog
   Input : none (add query params such as ?locale=en-AU in the config URL if needed)
   Output: { "rows": [ {businessArea, category, ..., webShopUrl}, ... ] }  (or a bare array)
   UI states, exposed as data-bbsr-catalog-state on the app root and the
   "bbsr:catalog-state" event:
     snapshot - no endpoint configured, built-in snapshot in use
     loading  - request in flight; the snapshot stays visible, nothing blocks
     live     - live rows loaded; dropdowns and grid re-render ("catalog-updated")
     error    - request failed or returned no usable rows; snapshot kept, warning logged */
function setCatalogState(state,extra){
  if(BBSR.root) BBSR.root.setAttribute('data-bbsr-catalog-state',state);
  BBSR.emit('catalog-state',Object.assign({state},extra||{}));
}
BBSR.on('ready',()=>{
  if(!BBSR.api||!BBSR.api.isConfigured('catalog')){ setCatalogState('snapshot'); return; }
  setCatalogState('loading');
  BBSR.api.getCatalog().then(rows=>{
    const built=buildCatalog(rows);
    if(!built.length) throw new Error('Catalog endpoint returned no usable rows');
    cat.products=built;
    setCatalogState('live',{count:built.length});
    BBSR.emit('catalog-updated',{count:built.length});
  }).catch(err=>{
    console.warn('[BBSR] live catalog unavailable, keeping the snapshot',err);
    setCatalogState('error',{message:String(err&&err.message||err)});
  });
});
})(window);
