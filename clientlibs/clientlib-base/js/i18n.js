/* ==========================================================================
   i18n dictionary  (clientlib-base)  - load after core.js.
   Short UI microcopy: form field labels/placeholders, validation messages,
   status text, counts and accessible labels. Marketer-facing copy (headings,
   intros, CTAs, legal text, links) is NOT here; it is authored in each
   component's <template data-bbsr-copy> elements ("AEM DIALOG FIELD").

   AEM: map these keys to an AEM i18n dictionary (or render overrides into
   window.BBSR_I18N before the clientlibs load). {placeholders} are filled in
   by JS.
   ========================================================================== */
(function(w){
'use strict';
w.BBSR=w.BBSR||{};
w.BBSR.i18n={
  /* taxonomy labels */
  'category.ostomy':'Ostomy',
  'category.continence':'Continence',
  'crumb.ring':'{ring} mm coupling',

  /* search */
  'search.liveOne':'{count} result available',
  'search.liveMany':'{count} results available',
  'search.liveNone':'No results',

  /* back navigation */
  'back.default':'Back',
  'back.toProducts':'Back to products',
  'back.toResults':'Back to results',

  /* product card */
  'card.optionOne':'{count} option',
  'card.optionMany':'{count} options',
  'card.colours':'{count} colours',

  /* product detail */
  'detail.col.code':'Code',
  'detail.col.product':'Product',
  'detail.col.description':'Description',
  'detail.col.volume':'Volume',
  'detail.col.size':'Size',
  'detail.col.colour':'Colour',
  'detail.col.pack':'Pack Size',
  'detail.order':'Order',
  'detail.added':'✓ Added',
  'detail.orderAria':'Order free sample: {name}',
  'detail.tableHeading':'Sizes and codes',
  'detail.galleryLabel':'Product photos',

  /* cart */
  'toast.added':'Added to your cart',
  'toast.already':'Already in your cart',
  'aria.close':'Close',
  'aria.remove':'Remove {name}',

  /* checkout: option labels (values sent to MuleSoft are the codes after the dot) */
  'salutation.MR':'Mr.',
  'salutation.MRS':'Mrs.',
  'salutation.NEUTRAL':'Neutral',
  'requestType.WARD_STOCK':'Hospital ward stock',
  'requestType.DISCHARGE_PACK':'Patient discharge pack',
  'requestType.SEND_TO_PATIENT':'Send to my patient',
  'requestType.PERSONAL_USE':'Personal use',

  /* checkout: field labels + placeholders */
  'field.first':'First name',
  'field.last':'Last name',
  'field.first.clinician':'Clinician’s First Name',
  'field.last.clinician':'Clinician’s Last Name',
  'field.first.placeholder':'Jane',
  'field.last.placeholder':'Smith',
  'field.func':'Clinician title',
  'field.func.placeholder':'e.g. Clinical Nurse Consultant',
  'field.org':'Hospital / Clinic name',
  'field.org.placeholder':'Hospital or clinic name',
  'field.mobile':'Mobile number',
  'field.mobile.placeholder':'Mobile number',
  'field.email':'Email',
  'field.email.placeholder.clinician':'name@hospital.com.au',
  'field.email.placeholder.individual':'you@example.com',
  'field.notes':'Special instructions (ward number, floor, etc.)',
  'field.notes.placeholder':'e.g. Ward 5B, Level 3, deliver to reception',
  'field.pname':'Patient name',
  'field.pname.placeholder':'Patient’s full name',
  'field.pmobile':'Patient mobile number',
  'field.pemail':'Patient email',
  'field.pemail.placeholder':'patient@example.com',
  'field.comments':'Your Request',
  'field.addr':'Delivery address',
  'field.addr.placeholder':'Start typing your street address…',

  /* checkout: address autocomplete */
  'addr.hint':'Pick your address from the suggestions so we can be sure it exists. Australian addresses only.',
  'addr.listLabel':'Address suggestions',
  'addr.incomplete':'That result has no full street address. Try adding the street number.',
  'addr.loadFailed':'Could not load that address. Please try another.',
  'addr.noMatch':'No matching address found. Check the spelling or add the street number.',
  'addr.unavailable':'Address lookup is unavailable right now. Please try again shortly.',

  /* checkout: validation */
  'err.basket':'Add at least one product.',
  'err.reqFor':'Choose what this request is for.',
  'err.first':'Enter your first name.',
  'err.last':'Enter your last name.',
  'err.first.clinician':'Enter the clinician’s first name.',
  'err.last.clinician':'Enter the clinician’s last name.',
  'err.org':'Enter the hospital or clinic name.',
  'err.func':'Enter the clinician’s title.',
  'err.mobile':'Enter a mobile number.',
  'err.email':'Enter your email address.',
  'err.pname':'Enter the patient’s name.',
  'err.pmobile':'Enter the patient’s mobile number.',
  'err.pemail':'Enter the patient’s email address.',
  'err.addrPick':'Choose your address from the suggestions.',
  'err.addrEmpty':'Start typing your address, then choose it from the list.',
  'err.emailInvalid':'Enter a valid email address.',
  'err.phoneInvalid':'Enter a valid phone number.',
  'err.priv':'Please agree to the data protection policy to submit.',
  'err.serverField':'Please check this field.',
  'err.summaryOne':'Please check {count} field below.',
  'err.summaryMany':'Please check {count} fields below.',

  /* checkout: submission states */
  'checkout.sending':'Sending…',
  'checkout.demoTitle':'Request ready (demo)',
  'checkout.demoText':'The MuleSoft endpoint isn’t configured yet (BBSR_CONFIG.endpoints.sampleRequest), so nothing was sent.',
  'checkout.itemOne':'{count} item',
  'checkout.itemMany':'{count} items'
};
})(window);
