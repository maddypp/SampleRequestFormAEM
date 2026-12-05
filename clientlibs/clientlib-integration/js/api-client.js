/* ==========================================================================
   API client  (clientlib-integration)  - THE ONLY FILE THAT TALKS TO A BACKEND.
   Every MuleSoft call goes through here, so the integration team only needs to
   set endpoint URLs in BBSR_CONFIG (and adjust a mapping here if their API
   shape differs). Example payloads: /mulesoft/*.json. Contract: HANDOFF.md.

   BBSR.api
     isConfigured(name)            true when BBSR_CONFIG.endpoints[name] is set
     getCatalog()                  -> Promise<rows[]>            (MuleSoft: catalog)
     submitSampleRequest(payload)  -> Promise<{reference,status}> (MuleSoft: sampleRequest)
     suggestAddresses(q, signal)   -> Promise<[{label, resolve()}]> (MuleSoft: addressSuggest/addressDetails)
     addressProvider()             'mulesoft' | 'google' | 'osm' | 'none'
     formatAsEmailText(payload)    plain-text version of a request (reference for the notification e-mail template)
     ApiError                      error class: {status, code, message, details}

   Removed from the original build: EmailJS (browser-side e-mail sending) and
   the hard-coded Google Maps key. MuleSoft now receives the request as JSON.
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR;
const cfg=()=>BBSR.config;

class ApiError extends Error{
  constructor(message,o){ super(message); o=o||{}; this.name='BBSRApiError'; this.status=o.status||0; this.code=o.code||''; this.details=o.details||null; }
}

/* Shared fetch wrapper: JSON in/out, timeout, configurable headers.
   Error responses are expected as { "error": { "code": "...", "message": "...", "details": ... } } */
async function request(url,opts){
  opts=opts||{};
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),opts.timeoutMs||cfg().requestTimeoutMs);
  const outer=opts.signal;
  if(outer){ if(outer.aborted) ctl.abort(); else outer.addEventListener('abort',()=>ctl.abort(),{once:true}); }
  let res;
  try{
    res=await fetch(url,{
      method:opts.method||'GET',
      signal:ctl.signal,
      credentials:cfg().requestCredentials,
      headers:Object.assign({'Accept':'application/json'},opts.body?{'Content-Type':'application/json'}:{},cfg().requestHeaders,opts.headers||{}),
      body:opts.body?JSON.stringify(opts.body):undefined
    });
  }catch(err){
    if(outer&&outer.aborted){ const e=new Error('Aborted'); e.name='AbortError'; throw e; }   // caller cancelled (e.g. user kept typing)
    throw new ApiError(ctl.signal.aborted?'Request timed out':'Network error',{code:ctl.signal.aborted?'TIMEOUT':'NETWORK'});
  }finally{ clearTimeout(timer); }
  const txt=await res.text();
  let data=null;
  if(txt){ try{ data=JSON.parse(txt); }catch(e){ data={raw:txt}; } }
  if(!res.ok){
    const er=(data&&data.error)||{};
    throw new ApiError(er.message||('HTTP '+res.status),{status:res.status,code:er.code||('HTTP_'+res.status),details:er.details||null});
  }
  return data;
}

/* ---------- Addresses ---------- */
const ST_ABBR={'New South Wales':'NSW','Victoria':'VIC','Queensland':'QLD','Western Australia':'WA','South Australia':'SA','Tasmania':'TAS','Australian Capital Territory':'ACT','Northern Territory':'NT'};
const ST_FORM={NSW:'New South Wales',VIC:'Victoria',QLD:'Queensland',WA:'Western Australia',SA:'South Australia',TAS:'Tasmania',ACT:'ACT',NT:'NT'};
const stateCode=name=>Object.keys(ST_FORM).find(k=>ST_FORM[k]===name)||ST_ABBR[name]||name||'';
/* normalised address used by the checkout: {street, city, state (form name), postcode, label} */
const mkAddr=(street,city,abbr,pc)=>({street,city,state:ST_FORM[abbr]||'',postcode:pc||'',label:`${street}, ${city} ${abbr} ${pc}`.replace(/\s+/g,' ').trim()});

/* MULESOFT INTEGRATION POINT: address autocomplete
   GET  endpoints.addressSuggest?q=<text>  -> { "suggestions": [ { "id": "...", "label": "1 Example St, Sydney NSW 2000" } ] }
   GET  endpoints.addressDetails ({id} in the URL is replaced)
                                          -> { "street": "1 Example St", "suburb": "Sydney", "state": "NSW", "postcode": "2000" }
   Wrapping Google Places / AddressFinder / PSMA behind MuleSoft keeps the API key off the browser. */
async function acMuleSoft(q,signal){
  const e=cfg().endpoints, sep=e.addressSuggest.includes('?')?'&':'?';
  const j=await request(e.addressSuggest+sep+'q='+encodeURIComponent(q),{signal});
  return ((j&&j.suggestions)||[]).map(s=>({label:s.label,resolve:async()=>{
    const url=e.addressDetails.includes('{id}')?e.addressDetails.replace('{id}',encodeURIComponent(s.id)):e.addressDetails+(e.addressDetails.includes('?')?'&':'?')+'id='+encodeURIComponent(s.id);
    const a=await request(url);
    return mkAddr(a.street||'',a.suburb||a.city||'',stateCode(a.state||''),a.postcode||'');
  }}));
}
/* Direct Google Places (New) lookup - only used when googleApiKey is configured and no MuleSoft endpoint is. */
let acTok=null;
async function acGoogle(q,signal){
  const key=cfg().address.googleApiKey;
  acTok=acTok||(crypto.randomUUID?crypto.randomUUID():String(Date.now()));
  const r=await fetch('https://places.googleapis.com/v1/places:autocomplete',{method:'POST',signal,
    headers:{'Content-Type':'application/json','X-Goog-Api-Key':key},
    body:JSON.stringify({input:q,includedRegionCodes:['au'],sessionToken:acTok,includedPrimaryTypes:['street_address','subpremise','premise']})});
  if(!r.ok) throw new ApiError('Google Places '+r.status,{status:r.status,code:'GOOGLE_'+r.status});
  const j=await r.json();
  return (j.suggestions||[]).filter(s=>s.placePrediction).map(s=>({label:s.placePrediction.text.text.replace(/,\s*Australia$/,''),
    resolve:async()=>{
      const dd=await fetch('https://places.googleapis.com/v1/places/'+s.placePrediction.placeId+'?sessionToken='+acTok,{headers:{'X-Goog-Api-Key':key,'X-Goog-FieldMask':'addressComponents'}});
      acTok=null; if(!dd.ok) throw new ApiError('Google Places '+dd.status,{status:dd.status});
      const c={}; ((await dd.json()).addressComponents||[]).forEach(x=>(x.types||[]).forEach(t=>{ c[t]=x; }));
      const g=k=>c[k]?c[k].longText:'';
      const num=[g('subpremise')&&g('subpremise')+'/',g('street_number')].join('');
      const street=[num,g('route')].filter(Boolean).join(' ');
      return mkAddr(street,g('locality')||g('sublocality')||g('postal_town'),c.administrative_area_level_1?c.administrative_area_level_1.shortText:'',g('postal_code'));
    }}));
}
/* OpenStreetMap Nominatim - free, DEV/DEMO ONLY (usage policy does not allow production autocomplete). */
async function acOSM(q,signal){
  const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=au&limit=6&q='+encodeURIComponent(q),{signal,headers:{'Accept-Language':'en-AU'}});
  if(!r.ok) throw new ApiError('Nominatim '+r.status,{status:r.status});
  return (await r.json()).filter(x=>x.address&&x.address.road&&x.address.postcode).map(x=>{
    const a=x.address, street=[a.house_number,a.road].filter(Boolean).join(' ');
    const ad=mkAddr(street,a.suburb||a.city||a.town||a.village||a.municipality||'',ST_ABBR[a.state]||'',a.postcode);
    return {label:ad.label,resolve:async()=>ad};
  }).filter((x,i,arr)=>arr.findIndex(y=>y.label===x.label)===i);
}
function addressProvider(){
  const c=cfg();
  if(c.endpoints.addressSuggest&&c.endpoints.addressDetails) return 'mulesoft';
  if(c.address.googleApiKey) return 'google';
  if(c.address.allowOpenStreetMapFallback) return 'osm';
  return 'none';
}
async function suggestAddresses(q,signal){
  const p=addressProvider();
  if(p==='mulesoft') return acMuleSoft(q,signal);
  if(p==='google') return acGoogle(q,signal);
  if(p==='osm') return acOSM(q,signal);
  throw new ApiError('No address provider configured',{code:'NO_PROVIDER'});
}

/* ---------- Plain-text rendering of a request ----------
   Mirrors the e-mail the original site sent via EmailJS. Useful as the
   template for the MuleSoft notification e-mail, and logged in demo mode. */
function formatAsEmailText(p){
  const t=BBSR.t, L=[];
  const line=(k,v)=>{ if(v) L.push(k+': '+v); };
  const addr=a=>a?[a.line1,[a.suburb,a.state,a.postcode].filter(Boolean).join(' '),'Australia'].filter(Boolean).join(', '):'';
  L.push('New free sample request '+(p.reference||p.clientRequestId));
  L.push('Request type: '+t('requestType.'+p.requestType));
  L.push('Ordering as: '+(p.persona==='CLINICIAN'?'Clinician':'Individual'),'');
  const r=p.requester||{};
  L.push(p.persona==='CLINICIAN'?'CLINICIAN':'CUSTOMER');
  line('Name',[r.salutation?t('salutation.'+r.salutation):'',r.firstName,r.lastName].filter(Boolean).join(' '));
  line('Title',r.jobTitle); line('Hospital / Clinic',r.organisation); line('Mobile',r.mobile); line('Email',r.email); L.push('');
  if(p.patient){ L.push('PATIENT'); line('Name',p.patient.fullName); line('Mobile',p.patient.mobile); line('Email',p.patient.email); line('Delivery address',addr(p.delivery.address)); L.push(''); }
  else{ L.push('DELIVERY'); line('Address',addr(p.delivery.address)); if(p.persona==='CLINICIAN') L.push('Special instructions: '+(p.delivery.instructions||'None')); L.push(''); }
  if(p.comments) L.push('ADDITIONAL REQUEST',p.comments,'');
  L.push('SAMPLES ('+p.items.length+')');
  p.items.forEach((it,i)=>L.push(`${i+1}. ${it.productName}${it.colour&&it.colour!=='Standard'?' – '+it.colour:''} – ${it.size} (code ${it.productCode})`));
  L.push('','Marketing opt-in: '+(p.consent.marketingOptIn?'Yes':'No'),'Submitted: '+p.submittedAt);
  return L.join('\n');
}

BBSR.api={
  ApiError,
  request,
  isConfigured:name=>!!cfg().endpoints[name],

  /* MULESOFT INTEGRATION POINT: catalogue (see catalog.js for the row contract) */
  async getCatalog(){
    const d=await request(cfg().endpoints.catalog);
    return Array.isArray(d)?d:((d&&d.rows)||[]);
  },

  /* MULESOFT INTEGRATION POINT: submit a sample request
     POST endpoints.sampleRequest  body: see /mulesoft/sample-request.*.json
     2xx -> { "reference": "SR-123456", "status": "RECEIVED" }
     4xx/5xx -> { "error": { "code": "VALIDATION_FAILED", "message": "...", "details": [...] } } */
  async submitSampleRequest(payload){
    const d=await request(cfg().endpoints.sampleRequest,{method:'POST',body:payload,headers:{'Idempotency-Key':payload.clientRequestId}});
    return {reference:(d&&(d.reference||d.requestId))||payload.clientRequestId,status:(d&&d.status)||'RECEIVED',raw:d};
  },

  suggestAddresses,
  addressProvider,
  addressUtils:{mkAddr,stateCode,ST_ABBR,ST_FORM},
  formatAsEmailText
};
})(window);
