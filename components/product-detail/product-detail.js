/* ==========================================================================
   Product detail  (bbsr-product-detail)
   Variant table (one row per product code) with an "Order" button per row
   that adds the sample to the cart, plus a photo gallery per colour.
   DYNAMIC DATA: product + variants from the MuleSoft catalogue (state.cur).
   ========================================================================== */
(function(w){
'use strict';
const BBSR=w.BBSR, S=BBSR.state, $=BBSR.$, esc=BBSR.esc;

BBSR.register('product-detail',root=>{
  const Q=BBSR.catalog, mount=$('.bbsr-product-detail__mount',root), c=k=>BBSR.copyText(root,k);
  const grid=()=>BBSR.rootOf('product-grid');
  const scrollToGrid=opts=>{ const g=grid(); if(g) g.scrollIntoView(Object.assign({behavior:BBSR.scrollBehavior()},opts||{})); };

  function open(m){
    S.cur=m; S.sel={colour:[...new Set(m.variants.map(v=>v.colour))][0],code:''};
    BBSR.invoke('product-grid','hideList'); root.hidden=false; render();
    scrollToGrid({block:'start'});
  }
  function close(){
    root.hidden=true; BBSR.invoke('product-grid','showList'); scrollToGrid();
  }

  function render(){
    if(!S.cur) return;
    const y=w.scrollY;
    const {f,variants}=S.cur, cols=[...new Set(variants.map(v=>v.colour))];
    const has=k=>variants.some(v=>v[k]!==''&&v[k]!=null);
    const showCls=has('cls'), showVol=has('vol'), showPack=has('pack'), showColour=variants.some(v=>v.colour!=='Standard');
    const cell=(mod,label,v)=>`<td class="bbsr-product-detail__cell bbsr-product-detail__cell--${mod}" data-label="${esc(label)}">${v===''||v==null?'<span class="bbsr-product-detail__na">–</span>':v}</td>`;
    /* remove anything already shown in another column (class, volume, colour, the code, the coupling size in the name) */
    const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const sizes=new Map(variants.map(v=>{
      const seen=[v.cls,v.vol,v.colour!=='Standard'?v.colour:''].filter(Boolean).map(s=>String(s).toLowerCase());
      const inSeen=q=>seen.some(s=>s===q||new RegExp('(^|[^a-z0-9])'+reEsc(q)+'([^a-z0-9]|$)').test(s));
      const parts=v.size.replace(' ('+v.code+')','').split(' · ').map(p=>{
        let q=p.trim(); seen.forEach(s=>{ if(s.length>=3) q=q.replace(new RegExp('(^|\\s)'+reEsc(s)+'(?=\\s|$)','ig'),' '); });
        return q.replace(/\s+/g,' ').trim();
      }).filter(q=>q&&q!=='Standard'&&!inSeen(q.toLowerCase()));
      return [v,parts.join(' · ')];
    }));
    const showSize=variants.some(v=>sizes.get(v));
    const T=BBSR.t;
    const rows=variants.map(v=>{
      const added=BBSR.cart.has(v.code);
      const label=Q.tileName(f,null), sz=sizes.get(v);
      return `<tr class="bbsr-product-detail__row${v.code===S.sel.code?' bbsr-product-detail__row--selected':''}">
      <td class="bbsr-product-detail__cell bbsr-product-detail__cell--code" data-label="${esc(T('detail.col.code'))}">${esc(v.code)}</td>
      <td class="bbsr-product-detail__cell bbsr-product-detail__cell--product" data-label="${esc(T('detail.col.product'))}"><span class="bbsr-product-detail__product-name">${esc(label)}</span></td>
      ${showCls?cell('detail',T('detail.col.description'),esc(v.cls)):''}
      ${showVol?cell('detail',T('detail.col.volume'),esc(v.vol)):''}
      ${showSize?cell('size',T('detail.col.size'),esc(sz)):''}
      ${showColour?cell('detail bbsr-product-detail__cell--colour',T('detail.col.colour'),v.colour==='Standard'?'':`<span class="bbsr-product-detail__colour"><i class="bbsr-product-detail__swatch" style="background:${BBSR.media.swatch(v.colour)}"></i>${esc(v.colour)}</span>`):''}
      ${showPack?cell('detail',T('detail.col.pack'),esc(v.pack)):''}
      <td class="bbsr-product-detail__cell bbsr-product-detail__cell--order"><button type="button" class="bbsr-product-detail__order" data-order="${esc(v.code)}" aria-pressed="${added}" aria-label="${esc(T('detail.orderAria',{name:label}))}">${esc(T(added?'detail.added':'detail.order'))}</button></td></tr>`;
    }).join('');
    const th=t=>`<th scope="col">${esc(t)}</th>`;
    const head=[th(T('detail.col.code')),th(T('detail.col.product')),showCls&&th(T('detail.col.description')),showVol&&th(T('detail.col.volume')),showSize&&th(T('detail.col.size')),showColour&&th(T('detail.col.colour')),showPack&&th(T('detail.col.pack')),th(c('orderColumn'))].filter(Boolean).join('');
    const crumbs=[T(f.cat==='ostomy'?'category.ostomy':'category.continence')].concat(f.crumbs||[]).filter(Boolean);
    mount.innerHTML=`
    <div class="bbsr-product-detail__head">
      <button class="bbsr-back-link" id="bbsr-product-detail-back" type="button">${esc(c('back'))}</button>
      <div class="bbsr-crumbs bbsr-crumbs--compact">${crumbs.map(x=>`<span class="bbsr-pill">${esc(x)}</span>`).join('')}</div>
      <span class="bbsr-product-detail__badge">${esc(c('badge'))}</span>
      <h2 class="bbsr-product-detail__title">${esc(f.name)}</h2>
      <p class="bbsr-product-detail__description">${esc(f.desc)}</p>
      ${f.url?`<p><a class="bbsr-product-detail__link" href="${esc(f.url)}" target="_blank" rel="noopener">${esc(c('productLink'))}</a></p>`:''}
      <p><button type="button" class="bbsr-product-detail__images-link" id="bbsr-product-detail-to-images">${esc(c('imagesLink'))}</button></p>
    </div>
    <section class="bbsr-product-detail__variants" aria-labelledby="bbsr-product-detail-variants-heading">
      <h3 id="bbsr-product-detail-variants-heading" class="bbsr-u-sr-only">${esc(T('detail.tableHeading'))}</h3>
      <table class="bbsr-product-detail__table">
        <thead><tr>${head}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </section>
    <section class="bbsr-product-detail__gallery" aria-label="${esc(T('detail.galleryLabel'))}">
      ${cols.map(col=>`<figure class="bbsr-product-detail__figure">${BBSR.media.art(f,col,true)}${cols.length>1?`<figcaption class="bbsr-product-detail__caption">${esc(col)}</figcaption>`:''}</figure>`).join('')}
    </section>`;
    w.scrollTo(0,y);
  }

  function addToCart(v){
    const ok=BBSR.cart.add({code:v.code,name:S.cur.f.name,colour:v.colour,size:v.size,f:S.cur.f});
    BBSR.toast(BBSR.t(ok?'toast.added':'toast.already'));
  }

  root.addEventListener('click',e=>{
    if(e.target.closest('#bbsr-product-detail-back')){ close(); return; }
    if(e.target.closest('#bbsr-product-detail-to-images')){ const g=$('.bbsr-product-detail__gallery',root); if(g) g.scrollIntoView({behavior:BBSR.scrollBehavior(),block:'start'}); return; }
    const od=e.target.closest('[data-order]');
    if(od){
      const v=S.cur.variants.find(x=>x.code===od.dataset.order);
      S.sel={colour:v.colour,code:v.code}; addToCart(v); render();
      const again=$('[data-order="'+v.code+'"]',root); if(again) again.focus({preventScroll:true});
    }
  });
  /* keep "✓ Added" states right when items are removed from the drawer or checkout summary */
  BBSR.on('cart-changed',({action})=>{ if(action!=='add'&&!root.hidden&&S.cur) render(); });

  return {
    open,close,render,
    hide(){ root.hidden=true; }
  };
});
})(window);
