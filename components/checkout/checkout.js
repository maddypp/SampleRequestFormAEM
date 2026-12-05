/* ==========================================================================
   Checkout  (bbsr-checkout)
   Renders the request form for the current persona / request type, validates
   it, builds the JSON payload and hands it to BBSR.api.submitSampleRequest().

   Field names (state.form keys, also data-field on each input):
     salut, first, last, func, org, mobile, email, notes, pname, pmobile, pemail,
     addr / paddr (+ street, city, state, postcode, addrOk with "" or "p" prefix),
     comments
   Element ids: bbsr-co-<field> and bbsr-co-<field>-error
   ========================================================================== */
(function(w,d){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, $=BBSR.$, esc=BBSR.esc, T=(k,v)=>BBSR.t(k,v);

/* request-type codes (sent to MuleSoft as requestType) */
const REQ_WARD='WARD_STOCK', REQ_DIS='DISCHARGE_PACK', REQ_PAT='SEND_TO_PATIENT', REQ_PERSONAL='PERSONAL_USE';
const SALUTATIONS=['MR','MRS','NEUTRAL'];
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE=/^[0-9+()\s-]{8,}$/;
const fid=k=>'bbsr-co-'+k, eid=k=>'bbsr-co-'+k+'-error';

BBSR.register('checkout',root=>{
  const mount=$('.bbsr-checkout__mount',root);
  const c=(k,v)=>BBSR.copyText(root,k,v), ch=(k,v)=>BBSR.copyHtml(root,k,v);
  const address=BBSR.AddressAutocomplete(root);
  let sending=false;

  /* ---------- field builders ---------- */
  function inp(key,o){
    const id=fid(key), v=S.form[key]||'';
    const common=`id="${id}" name="${key}" data-field="${key}" class="bbsr-field__control${o.area?' bbsr-field__control--textarea':''}" placeholder="${esc(o.ph?T(o.ph):'')}" autocomplete="${o.ac||'off'}"${o.req?' aria-required="true"':''} aria-describedby="${eid(key)}"`;
    const ctl=o.area
      ?`<textarea ${common} rows="3"${o.max?` maxlength="${o.max}"`:''}>${esc(v)}</textarea>`
      :`<input ${common} type="${o.type||'text'}" value="${esc(v)}"${o.max?` maxlength="${o.max}"`:''}>`;
    return `<div class="bbsr-field${o.wide?' bbsr-field--wide':''}"><label class="bbsr-field__label" for="${id}">${esc(T(o.label))}${o.req?' <span class="bbsr-field__required" aria-hidden="true">*</span>':''}</label>${ctl}<div class="bbsr-field__error" id="${eid(key)}" role="alert"></div></div>`;
  }
  function salutField(){
    return `<fieldset class="bbsr-fieldset"><legend class="bbsr-fieldset__legend">${esc(c('salutationLegend'))}</legend><div class="bbsr-radio-group">${SALUTATIONS.map(s=>`<label class="bbsr-radio"><input class="bbsr-radio__input" type="radio" name="salut" value="${s}" ${S.form.salut===s?'checked':''}><span class="bbsr-radio__text">${esc(T('salutation.'+s))}</span></label>`).join('')}</div></fieldset>`;
  }
  /* MULESOFT INTEGRATION POINT: address autocomplete input (see address-autocomplete.js) */
  function addrField(p){
    const key=p+'addr', id=fid(key), ok=S.form[p+'addrOk'];
    return `<div class="bbsr-field bbsr-field--wide"><label class="bbsr-field__label" for="${id}">${esc(T('field.addr'))} <span class="bbsr-field__required" aria-hidden="true">*</span></label>
    <div class="bbsr-address"><input id="${id}" name="${key}" data-field="${key}" data-ac="${p}" type="text" class="bbsr-field__control${ok?' bbsr-field__control--valid':''}" value="${esc(S.form[key]||'')}" placeholder="${esc(T('field.addr.placeholder'))}" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" aria-required="true" aria-describedby="${eid(key)} ${id}-hint"><ul class="bbsr-address__list" id="${id}-list" role="listbox" aria-label="${esc(T('addr.listLabel'))}" hidden></ul></div>
    <div class="bbsr-checkout__hint bbsr-address__hint" id="${id}-hint">${esc(T('addr.hint'))}</div>
    <div class="bbsr-field__error" id="${eid(key)}" role="alert"></div></div>`;
  }
  const heading=k=>`<h3 class="bbsr-checkout__section-heading">${esc(c(k))}</h3>`;

  /* ---------- render ---------- */
  function render(){
    const nurse=BBSR.isClinician();
    if(!BBSR.cart.count()){
      mount.innerHTML=`<div class="bbsr-checkout__layout"><div class="bbsr-empty-state"><p>${esc(c('emptyCart'))}</p><button class="bbsr-button" type="button" data-co-exit>${esc(c('emptyCartCta'))}</button></div></div>`; return;
    }
    let body='';
    if(nurse){
      const radios=`<fieldset class="bbsr-fieldset" aria-describedby="${eid('reqFor')}"><legend class="bbsr-fieldset__legend">${esc(c('requestTypeLegend'))} <span class="bbsr-field__required" aria-hidden="true">*</span></legend>
      <div class="bbsr-radio-group bbsr-radio-group--stacked">${[REQ_WARD,REQ_DIS,REQ_PAT].map((s,i)=>`<label class="bbsr-radio"><input class="bbsr-radio__input" type="radio" name="reqFor" id="${fid('reqFor')}-${i}" value="${s}" ${S.reqFor===s?'checked':''}><span class="bbsr-radio__text">${esc(T('requestType.'+s))}</span></label>`).join('')}</div>
      <div class="bbsr-field__error" id="${eid('reqFor')}" role="alert"></div></fieldset>`;
      let rest='';
      if(S.reqFor===REQ_WARD||S.reqFor===REQ_DIS){
        rest=heading('headingClinician')+`<div class="bbsr-checkout__grid">
        ${inp('first',{label:'field.first.clinician',req:1,ph:'field.first.placeholder',ac:'given-name'})}
        ${inp('last',{label:'field.last.clinician',req:1,ph:'field.last.placeholder',ac:'family-name'})}
        ${inp('func',{label:'field.func',req:1,ph:'field.func.placeholder',ac:'organization-title'})}
        ${inp('org',{label:'field.org',req:1,ph:'field.org.placeholder',ac:'organization'})}
        ${inp('mobile',{label:'field.mobile',req:1,type:'tel',ph:'field.mobile.placeholder',ac:'tel'})}
        ${inp('email',{label:'field.email',req:1,type:'email',ph:'field.email.placeholder.clinician',ac:'email'})}
      </div>`+heading('headingDelivery')+`<div class="bbsr-checkout__grid">
        ${addrField('')}
        ${inp('notes',{label:'field.notes',area:1,wide:1,ph:'field.notes.placeholder',max:300})}
      </div>`;
      }else if(S.reqFor===REQ_PAT){
        rest=heading('headingClinician')+`<div class="bbsr-checkout__grid">
        ${inp('first',{label:'field.first.clinician',req:1,ph:'field.first.placeholder',ac:'given-name'})}
        ${inp('last',{label:'field.last.clinician',req:1,ph:'field.last.placeholder',ac:'family-name'})}
        ${inp('org',{label:'field.org',req:1,wide:1,ph:'field.org.placeholder',ac:'organization'})}
      </div>`+heading('headingPatient')+`<div class="bbsr-checkout__grid">
        ${inp('pname',{label:'field.pname',req:1,wide:1,ph:'field.pname.placeholder'})}
        ${inp('pmobile',{label:'field.pmobile',req:1,type:'tel',ph:'field.mobile.placeholder'})}
        ${inp('pemail',{label:'field.pemail',req:1,type:'email',ph:'field.pemail.placeholder'})}
      </div>`+heading('headingPatientAddress')+`<div class="bbsr-checkout__grid">
        ${addrField('p')}
      </div>`;
      }else rest=`<p class="bbsr-checkout__hint bbsr-checkout__hint--pick">${esc(c('requestTypePrompt'))}</p>`;
      body=salutField()+radios+rest;
    }else{
      body=salutField()+heading('headingYourDetails')+`<div class="bbsr-checkout__grid">
      ${inp('first',{label:'field.first',req:1,ph:'field.first.placeholder',ac:'given-name'})}
      ${inp('last',{label:'field.last',req:1,ph:'field.last.placeholder',ac:'family-name'})}
      ${inp('mobile',{label:'field.mobile',req:1,type:'tel',ph:'field.mobile.placeholder',ac:'tel'})}
      ${inp('email',{label:'field.email',req:1,type:'email',ph:'field.email.placeholder.individual',ac:'email'})}
    </div>`+heading('headingDeliveryAddress')+`<div class="bbsr-checkout__grid">${addrField('')}</div>`;
    }
    mount.innerHTML=`<div class="bbsr-checkout__layout">
    <form class="bbsr-checkout__form" id="bbsr-checkout-form" novalidate>
      <h2 class="bbsr-checkout__title">${esc(c('title'))}</h2>
      <p class="bbsr-checkout__intro">${esc(c(nurse?'introClinician':'introIndividual'))} ${esc(c('requiredNote'))}</p>
      <div id="bbsr-checkout-errors" class="bbsr-checkout__error-summary" role="alert" tabindex="-1" hidden></div>
      ${body}
      <div class="bbsr-checkout__grid bbsr-checkout__grid--spaced">${inp('comments',{label:'field.comments',area:1,wide:1,max:1000})}</div>
      <fieldset class="bbsr-fieldset bbsr-fieldset--consent"><legend class="bbsr-fieldset__legend">${esc(c('marketingLegend'))}</legend>
        <label class="bbsr-checkbox"><input class="bbsr-checkbox__input" type="checkbox" id="${fid('mkt')}" ${S.consent.mkt?'checked':''}><span>${esc(c('marketingText'))}</span></label>
      </fieldset>
      <h3 class="bbsr-checkout__responsible">${esc(c('responsibleHeading'))}</h3>
      <p class="bbsr-checkout__privacy">${ch('privacyText')}</p>
      <fieldset class="bbsr-fieldset bbsr-fieldset--consent"><legend class="bbsr-fieldset__legend">${esc(c('dataProtectionLegend'))} <span class="bbsr-field__required" aria-hidden="true">*</span></legend>
        <label class="bbsr-checkbox"><input class="bbsr-checkbox__input" type="checkbox" id="${fid('priv')}" ${S.consent.priv?'checked':''} aria-describedby="${eid('priv')}"><span>${esc(c('dataProtectionText'))}</span></label>
        <div class="bbsr-field__error" id="${eid('priv')}" role="alert"></div>
      </fieldset>
      <div class="bbsr-checkout__actions"><button class="bbsr-button bbsr-button--secondary" type="button" data-co-exit>${esc(c('backCta'))}</button><button class="bbsr-button bbsr-button--submit" type="submit" id="bbsr-checkout-submit">${esc(c('submitCta'))}</button></div>
    </form>
    <aside class="bbsr-checkout__summary" id="bbsr-checkout-summary" aria-label="${esc(c('summaryTitle'))}"></aside>
  </div>`;
    renderSummary();
  }
  function renderSummary(){
    const el=$('#bbsr-checkout-summary',root); if(!el) return;
    const items=BBSR.cart.items();
    el.innerHTML=`<h3 class="bbsr-checkout__summary-title">${esc(c('summaryTitle'))} <span class="bbsr-checkout__summary-count">${items.length}</span></h3><p class="bbsr-checkout__summary-free">${esc(c('summaryFree'))}</p>
    ${items.length?`<ul class="bbsr-checkout__summary-list">${items.map(b=>`<li class="bbsr-checkout__summary-item">${BBSR.media.art(b.f,b.colour,true)}<div class="bbsr-checkout__summary-text"><b>${esc(b.name)}</b><br><small class="bbsr-checkout__summary-meta">${b.colour!=='Standard'?esc(b.colour)+' · ':''}${esc(b.size)}<br>${esc(b.code)}</small></div><button type="button" class="bbsr-icon-button" data-sumrm="${esc(b.code)}" aria-label="${esc(T('aria.remove',{name:b.name}))}">✕</button></li>`).join('')}</ul>`:`<p class="bbsr-checkout__hint">${esc(c('summaryEmpty'))}</p>`}
    <button class="bbsr-checkout__summary-link" type="button" data-co-exit>${esc(c('summaryAddMore'))}</button>`;
  }

  /* ---------- open / leave ---------- */
  function open(){
    if(!S.persona&&BBSR.components['persona-modal']){ BBSR.invoke('persona-modal','open',open); return; }
    BBSR.setCheckoutMode(true); root.hidden=false; render(); w.scrollTo(0,0);
  }
  function leave(){ BBSR.setCheckoutMode(false); root.hidden=true; }
  function exit(){
    leave();
    const g=BBSR.rootOf('product-grid');
    if(g&&!g.hidden) g.scrollIntoView({behavior:BBSR.scrollBehavior()}); else w.scrollTo(0,0);
  }

  /* ---------- validation ---------- */
  function validate(){
    const nurse=BBSR.isClinician(), F=S.form, E=[], v=k=>(F[k]||'').trim();
    const bad=(id,m)=>{ if(!E.some(e=>e.id===id)) E.push({id,msg:m}); };
    const need=(id,k)=>{ if(!v(id)) bad(id,T(k)); };
    const addr=p=>{ if(!F[p+'addrOk']) bad(p+'addr',T(v(p+'addr')?'err.addrPick':'err.addrEmpty')); };
    if(!BBSR.cart.count()) bad('basket',T('err.basket'));
    if(nurse){
      if(!S.reqFor) bad('reqFor',T('err.reqFor'));
      else{
        need('first','err.first.clinician'); need('last','err.last.clinician'); need('org','err.org');
        if(S.reqFor===REQ_PAT){
          need('pname','err.pname'); need('pmobile','err.pmobile'); need('pemail','err.pemail'); addr('p');
        }else{
          need('func','err.func'); need('mobile','err.mobile'); need('email','err.email'); addr('');
        }
      }
    }else{
      need('first','err.first'); need('last','err.last'); need('mobile','err.mobile'); need('email','err.email'); addr('');
    }
    ['email','pemail'].forEach(id=>{ if(v(id)&&!EMAIL.test(v(id))) bad(id,T('err.emailInvalid')); });
    ['mobile','pmobile'].forEach(id=>{ if(v(id)&&!PHONE.test(v(id))) bad(id,T('err.phoneInvalid')); });
    if(!S.consent.priv) bad('priv',T('err.priv'));
    return E;
  }
  function showErrors(E){
    BBSR.$$('#bbsr-checkout-form .bbsr-field__error',root).forEach(x=>x.textContent='');
    BBSR.$$('#bbsr-checkout-form [aria-invalid]',root).forEach(x=>x.removeAttribute('aria-invalid'));
    E.forEach(e=>{ const m=$('#'+eid(e.id),root); if(m) m.textContent=e.msg; const i=$('#'+fid(e.id),root); if(i) i.setAttribute('aria-invalid','true'); });
    const sum=$('#bbsr-checkout-errors',root);
    if(E.length){
      sum.hidden=false; sum.textContent=T(E.length===1?'err.summaryOne':'err.summaryMany',{count:E.length});
      const first=E[0]; const t=first.id==='reqFor'?$('#'+fid('reqFor')+'-0',root):first.id==='basket'?sum:$('#'+fid(first.id),root); (t||sum).focus();
    }
    else sum.hidden=true;
  }

  /* ---------- payload ----------
     MULESOFT INTEGRATION POINT: this is the JSON body POSTed to
     endpoints.sampleRequest. Contract + examples: checkout.html header,
     /mulesoft/sample-request.*.json and HANDOFF.md. */
  function buildPayload(clientRef){
    const nurse=BBSR.isClinician(), F=S.form, g=k=>((F[k]||'').trim())||null;
    const type=nurse?S.reqFor:REQ_PERSONAL, toPatient=type===REQ_PAT, p=toPatient?'p':'';
    const requester={salutation:g('salut'),firstName:g('first'),lastName:g('last'),jobTitle:null,organisation:null,mobile:null,email:null};
    if(nurse){ requester.organisation=g('org'); if(!toPatient){ requester.jobTitle=g('func'); requester.mobile=g('mobile'); requester.email=g('email'); } }
    else{ requester.mobile=g('mobile'); requester.email=g('email'); }
    return {
      clientRequestId:clientRef,
      submittedAt:new Date().toISOString(),
      locale:BBSR.config.locale,
      persona:nurse?'CLINICIAN':'INDIVIDUAL',
      requestType:type,
      contactEmail:toPatient?g('pemail'):requester.email,
      requester,
      patient:toPatient?{fullName:g('pname'),mobile:g('pmobile'),email:g('pemail')}:null,
      delivery:{
        recipient:toPatient?'PATIENT':'REQUESTER',
        address:{line1:g(p+'street'),suburb:g(p+'city'),state:BBSR.api.addressUtils.stateCode(g(p+'state')||''),postcode:g(p+'postcode'),country:'AU'},
        instructions:nurse&&!toPatient?g('notes'):null
      },
      comments:g('comments'),
      items:BBSR.cart.items().map(b=>({productCode:String(b.code),productName:b.name,colour:b.colour,size:b.size,quantity:1})),
      consent:{marketingOptIn:!!S.consent.mkt,privacyPolicyAccepted:!!S.consent.priv},
      source:{channel:'web',pageUrl:w.location.href}
    };
  }
  /* maps MuleSoft validation error paths (error.details[].field) to form fields */
  const API_FIELD_MAP={'requester.firstName':'first','requester.lastName':'last','requester.jobTitle':'func','requester.organisation':'org','requester.mobile':'mobile','requester.email':'email','patient.fullName':'pname','patient.mobile':'pmobile','patient.email':'pemail','delivery.instructions':'notes','comments':'comments','consent.privacyPolicyAccepted':'priv','requestType':'reqFor','items':'basket'};
  const deliveredTo=p=>{ const g=k=>(S.form[k]||'').trim(); return `${g(p+'street')}, ${g(p+'city')} ${g(p+'state')} ${g(p+'postcode')}, Australia`; };

  function setBusy(btn,on){
    btn.disabled=on; btn.textContent=on?T('checkout.sending'):c('submitCta');
    if(on) btn.setAttribute('aria-busy','true'); else btn.removeAttribute('aria-busy');
  }
  async function submit(){
    if(sending) return;
    const E=validate(); showErrors(E); if(E.length) return;
    const clientRef='SR-'+Math.random().toString(36).slice(2,8).toUpperCase();
    const payload=buildPayload(clientRef);
    const btn=$('#bbsr-checkout-submit',root), sum=$('#bbsr-checkout-errors',root);
    const live=BBSR.api.isConfigured('sampleRequest');
    let reference=clientRef;
    if(live){
      sending=true; setBusy(btn,true);                                   /* UI STATE: submitting */
      try{
        const res=await BBSR.api.submitSampleRequest(payload);           /* MULESOFT INTEGRATION POINT */
        reference=res.reference;
      }catch(err){
        sending=false; setBusy(btn,false);                               /* UI STATE: error */
        console.error('[BBSR] sample request failed',err);
        BBSR.emit('request-failed',{code:err&&err.code,status:err&&err.status});
        const p=S.reqFor===REQ_PAT&&BBSR.isClinician()?'p':'';
        const fieldErrors=(err&&Array.isArray(err.details)?err.details:[]).map(x=>{
          const id=x&&x.field==='delivery.address'?p+'addr':API_FIELD_MAP[x&&x.field];
          return id?{id,msg:x.message||T('err.serverField')}:null;
        }).filter(Boolean);
        if(fieldErrors.length){ showErrors(fieldErrors); return; }
        sum.hidden=false; sum.textContent=c('errorSubmit',{detail:err&&err.code?' ('+err.code+')':''}); sum.focus();
        return;
      }
      sending=false;
    }else{
      console.warn('[BBSR] BBSR_CONFIG.endpoints.sampleRequest is not set, so nothing was sent (demo mode). Payload:',payload,'\n\n'+BBSR.api.formatAsEmailText(payload));
    }
    renderSuccess(reference,!live);                                      /* UI STATE: success / demo */
    BBSR.emit('request-submitted',{reference,demo:!live,requestType:payload.requestType,itemCount:payload.items.length});
  }
  function renderSuccess(reference,demo){
    const nurse=BBSR.isClinician(), n=BBSR.cart.count(), p=nurse&&S.reqFor===REQ_PAT?'p':'';
    mount.innerHTML=`<div class="bbsr-checkout__layout bbsr-checkout__layout--done"><div class="bbsr-checkout__tick" aria-hidden="true">✓</div>
    <h2 class="bbsr-checkout__done-title">${esc(demo?T('checkout.demoTitle'):c('successTitle'))}</h2>
    <p class="bbsr-checkout__intro">${ch('successReference',{reference})} ${esc(demo?T('checkout.demoText'):c('successText'))}</p>
    <dl class="bbsr-checkout__details"><dt>${esc(c('successSamplesLabel'))}</dt><dd>${esc(T(n===1?'checkout.itemOne':'checkout.itemMany',{count:n}))}${nurse&&S.reqFor?' · '+esc(T('requestType.'+S.reqFor)):''}</dd>
      <dt>${esc(c('successDeliverLabel'))}</dt><dd>${esc(deliveredTo(p))}</dd></dl>
    <button class="bbsr-button" type="button" id="bbsr-checkout-new">${esc(c('successNewCta'))}</button></div>`;
    w.scrollTo(0,0);
  }

  /* ---------- events ---------- */
  root.addEventListener('input',e=>{
    const t=e.target, key=t.dataset&&t.dataset.field; if(!key||t.type==='radio'||t.type==='checkbox') return;
    S.form[key]=t.value;
    if(t.dataset.ac!==undefined) address.onInput(t);
    const m=$('#'+eid(key),root); if(m) m.textContent=''; t.removeAttribute('aria-invalid');
  });
  root.addEventListener('change',e=>{
    const t=e.target;
    if(t.name==='salut') S.form.salut=t.value;
    else if(t.name==='reqFor'){ S.reqFor=t.value; render(); const r=$('#bbsr-checkout-form input[name=reqFor]:checked',root); if(r) r.focus(); }
    else if(t.id===fid('mkt')) S.consent.mkt=t.checked;
    else if(t.id===fid('priv')){ S.consent.priv=t.checked; if(t.checked) $('#'+eid('priv'),root).textContent=''; }
  });
  root.addEventListener('submit',e=>{ e.preventDefault(); submit(); });
  root.addEventListener('click',e=>{
    if(e.target.closest('[data-co-exit]')){ exit(); return; }
    const rm=e.target.closest('[data-sumrm]'); if(rm){ BBSR.cart.remove(rm.dataset.sumrm); if(!BBSR.cart.count()) render(); return; }
    if(e.target.closest('#bbsr-checkout-new')) BBSR.resetAll();
  });
  BBSR.on('cart-changed',()=>{ if(BBSR.inCheckout()) renderSummary(); });
  BBSR.on('reset',leave);

  return {open,leave,exit,render,buildPayload,validate};
});
})(window,document);
