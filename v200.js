/* محفظتي 2.0.0 — خيارات التصميم الجديدة (شارة/نقطة، هيرو الرئيسية،
   أعلى السجل والتقارير، نموذج الإضافة) + بحث الرئيسية السريع.
   الخيارات محفوظة في state.prefs.mh200 (نفس تخزين الإعدادات). */
const MH200_DEFAULTS = { kind:'badge', hero:'a', top:'a', add:'current', picker:'current', more:'current', homecards:'current' };
const MH200_ALLOWED = {
  kind:['badge','dot'], hero:['a','b','c'],
  top:['current','a','c'], add:['current','a','b'],
  picker:['current','b','visa'], more:['current','a','b'],
  homecards:['current','c']
};
const MH200_LABELS = {
  hero:{a:'هيرو أ',b:'هيرو ب',c:'هيرو ج'},
  top:{current:'أعلى: الحالي',a:'أعلى: شريط مدمج',c:'أعلى: ج'},
  add:{current:'نموذج: الحالي',a:'نموذج: أ',b:'نموذج: ب'},
  homecards:{current:'كروت الرئيسية: الحالي',c:'كروت الرئيسية: ميني فيزا'},
  kind:{badge:'شارة',dot:'نقطة'},
  picker:{current:'اختيار الحساب: الحالي',b:'اختيار الحساب: ب',visa:'اختيار الحساب: فيزا'},
  more:{current:'المزيد: الحالي',a:'المزيد: أ',b:'المزيد: ب'}
};
/* 2.0.2: زر سريع في كل صفحة يبدّل الشكل بالتناوب للتجربة */
function mhCycleStyle(key){
  const list = MH200_ALLOWED[key]; if(!list) return;
  const next = list[(list.indexOf(mh200Pref(key)) + 1) % list.length];
  if(key === 'picker' && state.prefs) state.prefs.qmAccViewMode = 'grid';
  mh200Set(key, next);
  mhSyncCycleBtns();
  if(typeof toast === 'function') toast(MH200_LABELS[key][next]);
}
function mhCycleBtnHtml(key, cls){
  return `<button type="button" class="utb-ico-btn mh-cycle-btn ${cls||''}" data-mh-cycle="${key}"
    onclick="mhCycleStyle(this.dataset.mhCycle)" title="${mhT('تبديل الشكل','Switch style')}: ${MH200_LABELS[key][mh200Pref(key)]}"
    aria-label="${mhT('تبديل الشكل','Switch style')}: ${MH200_LABELS[key][mh200Pref(key)]}">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h13M13 3l4 4-4 4M20 17H7M11 13l-4 4 4 4"/></svg></button>`;
}
/* الزر الرئيسي جنب زر الثيم يبدّل شكل الصفحة الحالية، وزر تاني
   لأعلى السجل/التقارير في الصفحتين دول بس */
function mhPageCycleKey(){
  const page = document.querySelector('.screen.active')?.id || 'trans';
  return {home:'hero', trans:'top', analytics:'top', settings:'more'}[page] || null;
}
function mhSyncCycleBtns(){
  const pageKey = mhPageCycleKey();
  document.querySelectorAll('[data-mh-cycle]').forEach(b=>{
    let key = b.dataset.mhCycle;
    if(b.id === 'mhCycleMain'){
      if(!pageKey){ b.style.display = 'none'; return; }
      key = pageKey; b.dataset.mhCycle = key; b.style.display = '';
    }
    const lbl = MH200_LABELS[key][mh200Pref(key)];
    b.title = mhT('تبديل الشكل','Switch style') + ': ' + lbl;
    b.setAttribute('aria-label', b.title);
  });
}
function mhInjectCycleBtns(){
  /* جنب زر الثيم في فريم أيقونات الهيدر (بيتنقل معاه بين الصفحات) */
  const themeBtn = document.getElementById('btnCycleTheme');
  if(themeBtn && !document.getElementById('mhCycleMain')){
    themeBtn.insertAdjacentHTML('afterend',
      mhCycleBtnHtml('top').replace('data-mh-cycle=', 'id="mhCycleMain" data-mh-cycle='));
  }
  /* نموذج الإضافة: في الهيدر جنب العنوان */
  const qmHead = document.querySelector('#quickModal header.top');
  if(qmHead && !document.getElementById('mhCycleAdd')){
    const d = document.createElement('div');
    d.className = 'utb-right xw-ico-frame mh-cycle-add-frame';
    d.innerHTML = mhCycleBtnHtml('add').replace('data-mh-cycle=', 'id="mhCycleAdd" data-mh-cycle=');
    qmHead.appendChild(d);
  }
  /* اختيار الحساب/البطاقة: ⇄ جنب أيقونة القائمة في رأس الدوك */
  const accToggle = document.getElementById('qmAccViewToggleBtn');
  if(accToggle && !document.getElementById('mhCyclePicker'))
    accToggle.insertAdjacentHTML('beforebegin',
      mhCycleBtnHtml('picker','mh-cycle-picker').replace('data-mh-cycle=', 'id="mhCyclePicker" data-mh-cycle='));
  mhSyncCycleBtns();
}
function mh200Pref(key){
  const p = (state && state.prefs && state.prefs.mh200) || {};
  const v = p[key];
  return MH200_ALLOWED[key].includes(v) ? v : MH200_DEFAULTS[key];
}
/* 2.0.19: one-time migration — the merged two-line strip
   becomes the log/reports top (old saved 'current'/'c' would
   otherwise hide the chosen design); afterwards the user can
   switch back in appearance and it sticks. The deleted log
   style choice is dropped. */
function mh200Migrate19(){
  /* no once-flag: state can be replaced from IndexedDB after
     script load, so check the flag in prefs every time */
  try{
    if(!state || !state.prefs) return;
    const p = state.prefs.mh200 = Object.assign({}, state.prefs.mh200 || {});
    let dirty = false;
    if('log' in p){ delete p.log; dirty = true; }
    if(!p.top19){ p.top = 'a'; p.top19 = 1; dirty = true; }
    /* no persist here: at script load storage is not verified
       yet and persist() errors; the in-memory prefs are saved
       by the next natural save, and migration re-checks. */
  }catch(_){}
}
function mh200ApplyDatasets(){
  mh200Migrate19();
  const h = document.documentElement;
  h.setAttribute('data-mh-kind', mh200Pref('kind'));
  h.setAttribute('data-mh-hero', mh200Pref('hero'));
  h.setAttribute('data-mh-top', mh200Pref('top'));
  h.setAttribute('data-mh-add', mh200Pref('add'));
  h.setAttribute('data-mh-homecards', mh200Pref('homecards'));
  h.setAttribute('data-mh-picker', mh200Pref('picker'));
  h.setAttribute('data-mh-more', mh200Pref('more'));
  try{ mhInjectCycleBtns(); }catch(_){}
  const qm = document.getElementById('quickModal');
  if(qm) qm.setAttribute('data-mh-add', mh200Pref('add'));
  mh200SyncOptionSelects();
}
function mh200SyncOptionSelects(){
  const map = { mhOptKind:'kind', mhOptHero:'hero', mhOptTop:'top', mhOptAdd:'add', mhOptPicker:'picker', mhOptMore:'more', mhOptHomeCards:'homecards' };
  for(const id in map){
    const el = document.getElementById(id);
    if(el && el.value !== mh200Pref(map[id])) el.value = mh200Pref(map[id]);
  }
}
function mh200Set(key, value){
  if(!MH200_ALLOWED[key] || !MH200_ALLOWED[key].includes(value)) return;
  state.prefs = state.prefs || {};
  state.prefs.mh200 = Object.assign({}, state.prefs.mh200 || {}, { [key]: value });
  const saved = persist();
  mh200ApplyDatasets();
  if(typeof renderAll === 'function') renderAll();
  if(document.getElementById('quickModal')?.classList.contains('show') &&
     typeof renderQuickPickers === 'function') renderQuickPickers();
  mh200SyncTop();
  return saved;
}

/* ---------- شارة حساب/بطاقة أو نقطة ملوّنة ---------- */
function mhKindBadge(isCard){
  if(mh200Pref('kind') === 'dot') return '';
  return `<span class="mh-kind-badge ${isCard ? 'is-card' : 'is-acc'}">${isCard ? mhT('بطاقة','Card') : mhT('حساب','Account')}</span>`;
}
function mhLogoWrap(name, kind, isCard, extraCls, noDot){
  const dot = (!noDot && mh200Pref('kind') === 'dot')
    ? `<i class="mh-kind-dot ${isCard ? 'is-card' : 'is-acc'}" aria-label="${isCard ? mhT('بطاقة','Card') : mhT('حساب','Account')}"></i>` : '';
  return `<span class="mh-logo-wrap ${extraCls || ''}">${mhBrandIcon(name, kind)}${dot}</span>`;
}
/* 2.0.4 note 1: اسم + شارة من غير لوجو الحساب (آخر العمليات/
   السجل/التحليل). وضع النقطة: النقطة جنب الاسم بدل على اللوجو.
   بحث الرئيسية بس بيمرر withLogo فيفضل اللوجو هناك. */
/* 2.0.5 note 2: transfer reads in the interface direction —
   RTL: from (right) \u2190 to (left); LTR (يسار): from (left) \u2192 to (right).
   DOM order is always from, arrow, to; flex follows dir. */
function mhTrnArrow(){
  const ltr = (typeof xwAppDirOf === 'function') ? xwAppDirOf() === 'ltr'
    : document.documentElement.dir === 'ltr';
  return ltr ? '\u2192' : '\u2190';
}
function mhAccChipHtml(name, kind, isCard, withLogo){
  const dot = (!withLogo && mh200Pref('kind') === 'dot')
    ? `<i class="mh-kind-dot mh-kind-dot-inline ${isCard ? 'is-card' : 'is-acc'}" aria-label="${isCard ? mhT('بطاقة','Card') : mhT('حساب','Account')}"></i>` : '';
  return `<span class="mh-acc-chip${dot ? ' mh-acc-chip-dot' : ''}">${withLogo ? mhLogoWrap(name, kind, isCard, 'mh-logo-sm') : dot}<span class="mh-acc-chip-name" data-xw-raw>${esc(name)}</span>${mhKindBadge(isCard)}</span>`;
}
/* 2.0.10: picker visa cards — saturated logo-derived colours
   (account vs card can differ for the same brand). */
function mhPickerVisaBg(name, isCard){
  const b = (typeof mhBrandMatch === 'function') ? mhBrandMatch(name) : null;
  const key = b && b[5];
  /* 2.0.10 (mock8): exact real logos, never recoloured. Brands
     whose real mark is dark get a light card so the mark itself
     stays untouched and readable; QNB card stays gold. */
  const over = {
    qnb:['#bcd7f7','#c9971c'], suez:['#bcd7f7','#bcd7f7'],
    fawry:['#f5b301','#b07d10'], bdc:['#e64a19','#e64a19'],
    vodafone:['#e60000','#e60000'], valu:['#ff5a00','#ff5a00'],
    contact:['#14206e','#14206e']
  };
  if(key && over[key]) return over[key][isCard ? 1 : 0];
  if(!b) return isCard ? '#8a6d1a' : '#0a7a55';
  if(typeof MH_VISA_LOGO_LIGHT !== 'undefined' &&
     MH_VISA_LOGO_LIGHT.includes(key) && mhHexLum(b[1]) < 0.52)
    return mhMixWhite(b[1], 0.80);
  return b[1];
}
function mhMixWhite(hex, t){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if(!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = v => Math.round(v + (255 - v) * t);
  return '#' + [ch(n >> 16 & 255), ch(n >> 8 & 255), ch(n & 255)]
    .map(v => v.toString(16).padStart(2, '0')).join('');
}
function mhHexLum(hex){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if(!m) return 0;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
}
/* 2.0.10: the exact real logo itself, transparent version,
   original shape and colours — no silhouette filter, no drawn
   glyph, no initial. Cash/unknown have no brand logo: empty. */
function mhPickerVisaLogo(name, kind, isCard, bg){
  const b = (typeof mhBrandMatch === 'function') ? mhBrandMatch(name) : null;
  const key = b && b[5];
  const logo = (key && typeof MH_BRAND_LOGOS_T !== 'undefined') ? MH_BRAND_LOGOS_T[key] : null;
  if(!logo) return '';
  return `<img class="mh-visa-pick-logo mh-visa-logo-${key}" src="${logo}" alt="" aria-hidden="true" draggable="false">`;
}

/* 2.0.15: picker الحالي — لون تنت الإطار من لون اللوجو
   (QNB/Suez أزرق زي اللوجو، مش لون البراند البنفسجي/العنابي). */
function mhPickerTint(name, isCard){
  const b = (typeof mhBrandMatch === 'function') ? mhBrandMatch(name) : null;
  const key = b && b[5];
  const over = { qnb:'#2f6fb4', suez:'#005b96', contact:'#4a55a8',
    cash:'#0f7a5f', fawry:'#e8a90c' };
  if(key && over[key]) return over[key];
  if(b) return b[1];
  return isCard ? '#c9a227' : '#0f7a5f';
}

/* 2.0.19: home cards design C — mini-visa saturated gradient
   from the logo colour, white text, real logo on top.
   Account vs card can differ (QNB account saturated blue,
   QNB card gold, Suez saturated blue both). Light saturated
   colours (Fawry yellow) get dark text. */
function mhMiniVisaBg(name, isCard){
  const b = (typeof mhBrandMatch === 'function') ? mhBrandMatch(name) : null;
  const key = b && b[5];
  const over = {
    qnb:['#125fb4','#c9971c'], suez:['#0b5fa5','#0b5fa5'],
    fawry:['#f5b301','#b07d10'], bdc:['#e64a19','#e64a19'],
    vodafone:['#e60000','#e60000'], valu:['#ff5a00','#ff5a00'],
    contact:['#14206e','#14206e'], cash:['#0a7a55','#0a7a55']
  };
  if(key && over[key]) return over[key][isCard ? 1 : 0];
  if(!b) return isCard ? '#8a6d1a' : '#0a7a55';
  return b[1];
}
function mhMiniVisaFg(bg){ return mhHexLum(bg) > 0.60 ? '#17324f' : '#ffffff'; }
function mhMiniVisaLogo(name, kind, isCard){
  const b = (typeof mhBrandMatch === 'function') ? mhBrandMatch(name) : null;
  const key = b && b[5];
  const logo = (key && typeof MH_BRAND_LOGOS_T !== 'undefined') ? MH_BRAND_LOGOS_T[key] : null;
  if(logo){
    const darkMark = key === 'fawry' ||
      (typeof MH_VISA_LOGO_LIGHT !== 'undefined' && MH_VISA_LOGO_LIGHT.includes(key));
    return `<span class="mh-mv-logo-chip${darkMark ? ' mh-mv-logo-dark' : ''}"><img class="mh-mv-logo mh-visa-logo-${key}" src="${logo}" alt="" aria-hidden="true" draggable="false"></span>`;
  }
  return `<span class="mh-mv-logo-chip mh-mv-logo-generic">${mhBrandIcon(name, kind)}</span>`;
}

/* ---------- هيرو الرئيسية أ/ب/ج ---------- */
function mhHeroTopHtml(){
  return `<div class="mh-hero-top">
    <span class="mh-brand mh-page-title"><img src="icon.svg" alt="" class="mh-brand-logo"> ${mhT('محفظتي','Mahfazti')}</span>
    <span class="mh-hero-tools">${mhCycleBtnHtml('hero','mh-cycle-hero')}${mhCycleBtnHtml('homecards','mh-cycle-homecards')}${mhThemeBtnHtml()}</span>
  </div>`;
}
function mhHeroStripHtml(cur){
  return `<div class="mh-hero-month-lbl">${mhT('الشهر الحالي','Current month')}</div>
  <div class="mh-hero-stats">
    <div><small>${mhT('الدخل','Income')}</small><b class="${amtCls(cur.inc,'blue')}" dir="ltr">${esc(mhMoney(cur.inc))}</b></div>
    <div><small>${mhT('المصروفات','Expenses')}</small><b class="${amtCls(cur.exp,'red')}" dir="ltr">${esc(mhMoney(cur.exp))}</b></div>
    <div><small>${mhT('الصافي','Net')}</small><b class="${signCls(cur.net)}" dir="ltr">${esc(mhMoney(cur.net))}</b></div>
  </div>`;
}
function mhHeroHtml(assets, debt, net, cur){
  const style = mh200Pref('hero');
  const proj = mhHomeProjectionHtml(net);
  if(style === 'b'){
    const pct = assets > 0 ? Math.max(0, Math.min(100, Math.round(net / assets * 100))) : 0;
    const R = 52, C = 2 * Math.PI * R;
    const mx = Math.max(cur.inc, cur.exp, 1);
    return `<section class="mh-hero mh-hero-b">
      ${mhHeroTopHtml()}
      <div class="mh-hero-b-main">
        <div class="mh-hero-gauge">
          <svg viewBox="0 0 124 124" aria-hidden="true">
            <circle cx="62" cy="62" r="${R}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="13"/>
            <circle cx="62" cy="62" r="${R}" fill="none" stroke="#e9c46a" stroke-width="13" stroke-linecap="round"
              stroke-dasharray="${(pct/100*C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 62 62)"/>
          </svg>
          <span class="mh-hero-gauge-c"><small>${mhT('صافي الرصيد','Net balance')}</small>
          <b dir="ltr">${esc(mhMoney(net))}</b><small class="mh-hero-gauge-pct">${mhT('ج.م','EGP')} · <span dir="ltr">${pct}%</span> ${mhT('من الأصول','of assets')}</small></span>
        </div>
        <div class="mh-hero-b-bars">
          <div class="mh-hero-month-lbl">${mhT('الشهر الحالي','Current month')}</div>
          <small>${mhT('دخل الشهر','Month income')}</small>
          <b class="mh-hero-b-inc" dir="ltr">${esc(mhMoney(cur.inc))}</b>
          <span class="mh-hero-bar"><i class="is-inc" style="width:${Math.round(cur.inc/mx*100)}%"></i></span>
          <small>${mhT('مصروفات الشهر','Month expenses')}</small>
          <b class="mh-hero-b-exp" dir="ltr">${esc(mhMoney(cur.exp))}</b>
          <span class="mh-hero-bar"><i class="is-exp" style="width:${Math.round(cur.exp/mx*100)}%"></i></span>
          <span class="mh-hero-b-net">${mhT('صافي الشهر','Month net')} <b dir="ltr">${esc(mhMoney(cur.net))}</b></span>
        </div>
      </div>
      ${proj}
      <div class="mh-hero-minis">
        <div class="mh-hero-mini"><small>${mhT('أصول','Assets')}</small><b dir="ltr">${esc(mhMoney(assets))}</b></div>
        <div class="mh-hero-mini"><small>${mhT('مديونيات','Debts')}</small><b dir="ltr">${esc(mhMoney(debt))}</b></div>
      </div>
    </section>`;
  }
  if(style === 'c'){
    return `<section class="mh-hero mh-hero-c">
      ${mhHeroTopHtml()}
      <div class="mh-hero-lbl">${mhT('صافي الرصيد الحالي','Current net balance')}</div>
      <div class="mh-hero-bal"><b dir="ltr">${esc(mhMoney(net))}</b><span>ج.م</span></div>
      ${proj}
      <div class="mh-hero-c-rows">
        <div><span>${mhT('أصول','Assets')}</span><b dir="ltr">${esc(mhMoney(assets))}</b></div>
        <div><span>${mhT('مديونيات','Debts')}</span><b dir="ltr">${esc(mhMoney(debt))}</b></div>
      </div>
      <div class="mh-hero-month-lbl">${mhT('الشهر الحالي','Current month')}</div>
      <div class="mh-hero-caps">
        <span>${mhT('دخل الشهر','Income')} <b class="mh-cap-inc" dir="ltr">${esc(mhMoney(cur.inc))}</b></span>
        <span>${mhT('مصروفات','Expenses')} <b class="mh-cap-exp" dir="ltr">${esc(mhMoney(cur.exp))}</b></span>
        <span>${mhT('الصافي','Net')} <b class="mh-cap-inc" dir="ltr">${esc(mhMoney(cur.net))}</b></span>
      </div>
    </section>`;
  }
  /* أ (الافتراضي المعتمد) */
  return `<section class="mh-hero mh-hero-a">
    ${mhHeroTopHtml()}
    <div class="mh-hero-lbl">${mhT('صافي الرصيد الحالي','Current net balance')}</div>
    <div class="mh-hero-bal"><b dir="ltr">${esc(mhMoney(net))}</b><span>ج.م</span></div>
    <div class="mh-hero-minis">
      <div class="mh-hero-mini"><small>${mhT('أصول','Assets')}</small><b dir="ltr">${esc(mhMoney(assets))}</b></div>
      <div class="mh-hero-mini"><small>${mhT('مديونيات','Debts')}</small><b dir="ltr">${esc(mhMoney(debt))}</b></div>
    </div>
    ${proj}
    ${mhHeroStripHtml(cur)}
  </section>`;
}

/* ---------- بحث الرئيسية السريع ---------- */
let _mhHomeSearchQ = '';
function mhHomeSearchHtml(){
  if(_mhHomeSearchQ.trim())
    requestAnimationFrame(()=>mhHomeSearchInput(_mhHomeSearchQ));
  return `<section class="mh-home-search">
    <div class="mh-home-search-bar">
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="mhHomeSearchInp" type="search" autocomplete="off" value="${esc(_mhHomeSearchQ)}"
        placeholder="${mhT('بحث سريع في العمليات والحسابات...','Quick search transactions and accounts...')}"
        oninput="mhHomeSearchInput(this.value)" onkeydown="if(event.key==='Enter')mhHomeSearchGoLog()">
    </div>
    <div id="mhHomeSearchResults" class="mh-home-search-results"></div>
  </section>`;
}
function mhHomeSearchInput(q){
  _mhHomeSearchQ = String(q || '');
  const box = document.getElementById('mhHomeSearchResults');
  if(!box) return;
  const needle = _mhHomeSearchQ.trim().toLowerCase();
  if(!needle){ box.innerHTML = ''; box.classList.remove('show'); return; }
  const accs = (state.accounts || []).filter(a=>!a.hidden && String(a.name||'').toLowerCase().includes(needle));
  const cards = (state.cards || []).filter(c=>!c.hidden && String(c.name||'').toLowerCase().includes(needle));
  const txs = (state.transactions || []).filter(t=>{
    if(t.deletedAt) return false;
    const hay = [t.title, t.note, t.category, t.subCategory, t.accountLabel, t.description]
      .map(x=>String(x||'').toLowerCase()).join(' ');
    return hay.includes(needle);
  }).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')) ||
    String(b.time||'').localeCompare(String(a.time||''))).slice(0,6);
  let html = '';
  for(const a of accs.slice(0,4))
    html += `<button type="button" class="mh-hs-row" onclick="openAccountStatement('${escJs(a.id)}')">${mhAccChipHtml(a.name, a.type, false, true)}<b dir="ltr">${esc(mhMoney(accountBalance(a)))}</b></button>`;
  for(const c of cards.slice(0,4))
    html += `<button type="button" class="mh-hs-row" onclick="openCardStatement('${escJs(c.id)}')">${mhAccChipHtml(c.name, 'card', true, true)}<b dir="ltr">${esc(mhMoney(cardTotalOutstanding(c)))}</b></button>`;
  for(const t of txs){
    const inc = t.type === 'income';
    const trn = t.type === 'transfer' || t.type === 'credit_payment';
    const amt = Math.abs(amountForBaseCurrency(t));
    html += `<button type="button" class="mh-hs-row" onclick="mhHomeSearchGoLog()">
      <span class="mh-hs-tx"><b data-xw-raw>${esc(trn ? mhT('تحويل','Transfer') : mhTxTitle(t))}</b>
      <small>${esc(String(t.date||''))}${t.category ? ' · ' + esc(t.category) : ''}</small></span>
      <b class="${trn ? '' : (inc ? 'blue' : 'red')}" dir="ltr">${trn ? '' : (inc ? '+' : '−')}${esc(mhMoney(amt))}</b></button>`;
  }
  box.innerHTML = html || `<p class="mh-empty mh-hs-empty">${mhT('لا نتائج مطابقة.','No matching results.')}</p>`;
  box.classList.add('show');
}
function mhHomeSearchGoLog(){
  go('trans', document.querySelector('.nav[data-page="trans"]'));
  const inp = document.getElementById('actSearch');
  if(inp && _mhHomeSearchQ.trim()){
    const row = document.getElementById('transSearchRow');
    if(row) row.style.display = '';
    inp.value = _mhHomeSearchQ.trim();
    if(typeof onTransactionsSearchInput === 'function') onTransactionsSearchInput();
  }
}

/* ---------- أعلى السجل/التقارير: تصميم ج (شريط مقارنة) ---------- */
function mh200ParseNum(txt){
  const n = parseFloat(String(txt || '').replace(/[^0-9.\-]/g, ''));
  return isNaN(n) ? 0 : Math.abs(n);
}
function mh200TopSearch(kind, val){
  if(kind === 'trans'){
    const inp = document.getElementById('actSearch');
    if(inp){ inp.value = val; if(typeof onTransactionsSearchInput === 'function') onTransactionsSearchInput(); }
  } else {
    const inp = document.getElementById('anaSearchInp');
    if(inp){ inp.value = val; if(typeof renderReportsScreen === 'function') renderReportsScreen(); }
  }
}
function mh200SyncTopOne(kind){
  const sec = document.getElementById(kind === 'trans' ? 'trans' : 'analytics');
  if(!sec) return;
  const strip = sec.querySelector('.mm-stats-card');
  let box = sec.querySelector('.mh-topc');
  if(mh200Pref('top') !== 'c'){
    if(box) box.remove();
    if(strip) strip.style.display = '';
    return;
  }
  if(!strip) return;
  const incEl = document.getElementById(kind === 'trans' ? 'incomeHero' : 'repStatsInc');
  const expEl = document.getElementById(kind === 'trans' ? 'expenseHero' : 'repStatsExp');
  const netEl = document.getElementById(kind === 'trans' ? 'remaining' : 'repStatsNet');
  const inc = mh200ParseNum(incEl && incEl.textContent);
  const exp = mh200ParseNum(expEl && expEl.textContent);
  const total = inc + exp;
  const incPct = total > 0 ? Math.round(inc / total * 100) : 50;
  if(!box){
    box = document.createElement('div');
    box.className = 'mh-topc';
    box.innerHTML = `
      <div class="mh-topc-search">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input type="search" autocomplete="off" placeholder="${mhT('ابحث في العمليات...','Search transactions...')}"
          oninput="mh200TopSearch('${kind}', this.value)">
        <button type="button" class="mh-topc-filter" aria-label="${mhT('فلترة','Filter')}"
          onclick="${kind === 'trans' ? 'toggleFilterFromFab()' : 'toggleAnaSearchBar()'}">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="20.5 3.5 3.5 3.5 10 12.4 10 18.4 14 20.5 14 12.4 20.5 3.5"/></svg>
        </button>
      </div>
      <div class="mh-topc-bar" dir="ltr"><i class="is-exp"></i><i class="is-inc"></i></div>
      <div class="mh-topc-legend">
        <button type="button" class="mh-topc-inc" onclick="${kind === 'trans' ? "switchTransSubTab('inc')" : "toggleAnalyticsStatTab('inc')"}"><i></i>${mhT('الدخل','Income')} <b dir="ltr"></b></button>
        <button type="button" class="mh-topc-exp" onclick="${kind === 'trans' ? "switchTransSubTab('exp')" : "toggleAnalyticsStatTab('exp')"}"><i></i>${mhT('المصروفات','Expenses')} <b dir="ltr"></b></button>
      </div>
      <div class="mh-topc-net">${mhT('الصافي','Net')} <b dir="ltr"></b> ${mhT('ج.م','EGP')}</div>`;
    strip.parentNode.insertBefore(box, strip);
  }
  strip.style.display = 'none';
  box.querySelector('.mh-topc-bar .is-inc').style.width = incPct + '%';
  box.querySelector('.mh-topc-bar .is-exp').style.width = (100 - incPct) + '%';
  box.querySelector('.mh-topc-inc b').textContent = incEl ? incEl.textContent : '0';
  box.querySelector('.mh-topc-exp b').textContent = expEl ? expEl.textContent : '0';
  box.querySelector('.mh-topc-net b').textContent = netEl ? netEl.textContent : '0';
}
function mh200SyncTop(){
  try{ mh200SyncTopOne('trans'); mh200SyncTopOne('analytics'); }catch(_){}
}

/* ---------- نموذج الإضافة أ/ب: شرائح وشبكة الحسابات ---------- */
function mh200AddStyleAB(){ const s = mh200Pref('add'); return s === 'a' || s === 'b'; }
/* أ/ب: النموذج كامل زي الماكيت والدوك مخفي، بيظهر بس عند لمس
   المبلغ (آلة حاسبة) أو القسم (منتقي الأقسام) */
function mh200HideDockAB(){
  if(mh200AddStyleAB() && typeof setQmDockMode === 'function') setQmDockMode('');
}
function mh200PickAcc(id, isCard, field){
  if(field === 'to'){ qmState.toAccountId = id; }
  else { qmState.accountId = id; qmState.isCard = !!isCard; }
  if(typeof renderQuickPickers === 'function') renderQuickPickers();
  mh200HideDockAB();
}
function mh200QuickAmt(v){
  qmState.calcTarget = 'qmAmount';
  qmState.calcExpr = String(v);
  if(typeof updateQmCalcDisplay === 'function') updateQmCalcDisplay(true);
  mh200HideDockAB();
}
function mh200SyncSaveLabel(style){
  const btn = document.getElementById('qmBtnSavePrimary');
  if(!btn || typeof qmState === 'undefined') return;
  const en = state.prefs && state.prefs.lang === 'en';
  if(style === 'current'){ btn.textContent = en ? 'Save' : 'حفظ'; return; }
  if(qmState.editId){ btn.textContent = en ? 'Save changes' : 'حفظ التعديلات'; return; }
  if(style === 'b'){ btn.textContent = en ? 'Save' : 'حفظ'; return; }
  btn.textContent = qmState.type === 'income' ? (en ? 'Save income' : 'حفظ الدخل')
    : qmState.type === 'transfer' ? (en ? 'Save transfer' : 'حفظ التحويل')
    : (en ? 'Save expense' : 'حفظ المصروف');
}
function mh200RenderAddExtras(){
  const style = mh200Pref('add');
  mh200SyncSaveLabel(style);
  const qm = document.getElementById('quickModal');
  const hasQm = typeof qmState !== 'undefined' && qmState;
  /* التقسيط للمصروف بالبطاقة بس — غير كده مفيش صف حساب أصلًا */
  if(qm){
    qm.classList.toggle('mh-card-selected', !!(hasQm && qmState.isCard && qmState.type === 'expense'));
    qm.classList.toggle('mh-transfer', !!(hasQm && qmState.type === 'transfer'));
  }
  if(hasQm && typeof setQmCardMode === 'function') setQmCardMode(qmState.cardMode);
  const note = document.getElementById('qmNote');
  if(note) note.placeholder = style === 'a' ? 'ملاحظات...' : style === 'b' ? 'اختياري' : '';
  const dl = document.getElementById('qmDateLabel');
  if(dl) dl.textContent = style === 'a' ? 'التاريخ والوقت' : 'التاريخ';
  const desc = document.getElementById('qmDesc');
  if(desc) desc.placeholder = style === 'b' ? 'اختياري' : '';
  const chips = document.getElementById('mhAddChips');
  const grid = document.getElementById('mhAddGrid');
  const quick = document.getElementById('mhQuickAmts');
  if(quick) quick.style.display = style === 'a' ? '' : 'none';
  if(!chips && !grid) return;
  if(style === 'current'){
    if(chips) chips.style.display = 'none';
    if(grid) grid.style.display = 'none';
    return;
  }
  const items = (typeof qmPickerItems === 'function') ? qmPickerItems(true) : [];
  const isTrn = qmState && qmState.type === 'transfer';
  const chipBtn = (a, field) => {
    const on = String(a.id) === String(field === 'to' ? qmState.toAccountId : qmState.accountId);
    return `<button type="button" class="mh-add-chip ${on ? 'selected' : ''}"
      onclick="mh200PickAcc('${escJs(a.id)}', ${!!a.isCard}, '${field}')">
      ${mhLogoWrap(a.name, a.kind || (a.isCard ? 'card' : 'bank'), a.isCard, 'mh-logo-sm', true)}
      <span class="mh-add-chip-name" data-xw-raw>${esc(a.name)}</span>${mhKindBadge(a.isCard)}</button>`;
  };
  const gridBtn = (a, field) => {
    const on = String(a.id) === String(field === 'to' ? qmState.toAccountId : qmState.accountId);
    return `<button type="button" class="mh-add-gcard ${on ? 'selected' : ''}"
      onclick="mh200PickAcc('${escJs(a.id)}', ${!!a.isCard}, '${field}')">
      ${mhLogoWrap(a.name, a.kind || (a.isCard ? 'card' : 'bank'), a.isCard, 'mh-logo-lg', true)}
      <span class="mh-add-gname" data-xw-raw>${esc(a.name)}</span>${mhKindBadge(a.isCard)}</button>`;
  };
  if(chips){
    chips.style.display = style === 'a' ? '' : 'none';
    if(style === 'a'){
      /* زي mock A: الشرائح على طول من غير عنوان (العنوان للتحويل بس) */
      chips.innerHTML =
        (isTrn ? `<div class="mh-add-chips-lbl">${mhT('من حساب / بطاقة','From account / card')}</div>` : '') +
        `<div class="mh-add-chips-row">${items.map(a=>chipBtn(a,'from')).join('')}</div>` +
        (isTrn ? `<div class="mh-add-chips-lbl">${mhT('إلى حساب / بطاقة','To account / card')}</div>
         <div class="mh-add-chips-row">${items.map(a=>chipBtn(a,'to')).join('')}</div>` : '');
      /* الشريحة المختارة تبان: لو بره الشاشة تتوسّط في صفها */
      chips.querySelectorAll('.mh-add-chips-row').forEach(row=>{
        const sel = row.querySelector('.mh-add-chip.selected');
        if(!sel) return;
        const rr = row.getBoundingClientRect(), sr = sel.getBoundingClientRect();
        if(sr.left < rr.left || sr.right > rr.right)
          row.scrollLeft += (sr.left - rr.left) - (rr.width - sr.width) / 2;
      });
    }
  }
  if(grid){
    grid.style.display = style === 'b' ? '' : 'none';
    if(style === 'b'){
      grid.innerHTML =
        `<div class="mh-add-chips-lbl">${isTrn ? mhT('من حساب / بطاقة','From account / card') : mhT('من حساب / بطاقة','Account / card')}</div>
         <div class="mh-add-grid">${items.map(a=>gridBtn(a,'from')).join('')}</div>` +
        (isTrn ? `<div class="mh-add-chips-lbl">${mhT('إلى حساب / بطاقة','To account / card')}</div>
         <div class="mh-add-grid">${items.map(a=>gridBtn(a,'to')).join('')}</div>` : '');
    }
  }
}


/* ---------- السجل: الشكل الحالي بس (2.0.19 شالت الـ6 بدائل) ---------- */
function mhLogOpen(r){ return `onclick="openEditAnyItem('${escJs(r.it.id)}','${escJs(r.itemKind)}')"`; }
function mhLogTitle(r){
  return `${esc(r.catLabel)}${r.instBadge ? ` <span class="tx-inst-badge" dir="ltr">${esc(r.instBadge)}</span>` : ''}`;
}
function mhLogRowsHtml(rows, d){
  const rowsHtml = rows.map(r=>`
        <div class="tx-wrap tx-wrap-${r.txIcoCls}" ${mhLogOpen(r)}>
          <div class="tx-row${r.isCardPayRow?' tx-row-xfer':''}">
            <span class="mh-tx-ico tx-ico ${r.txIcoCls}" aria-hidden="true">${r.txIco}</span>
            <div class="tx-main" data-xw-raw>
              <b>${mhLogTitle(r)}</b>
              <small class="tx-sub">${r.sub ? `<span class="tx-sub-cat">${esc(r.sub)}</span>` : ''}${r.memo ? `<span class="tx-sub-memo">${esc(r.memo)}</span>` : ''}</small>
            </div>
            <div class="tx-acc-col">${r.accHtml}</div>
            <div class="tx-amt-col mh-amt-pill ${r.amtClass}">${r.amtTxt}</div>
          </div>
        </div>`).join('');
  return `
      <div class="day-group">
        <div class="day-head">
          <span class="mh-date-chip" dir="ltr">${d.formattedDayHeader}</span>
          <span class="mh-day-pill inc ${amtCls(d.dayInc,'blue',true)} day-inc ${dispVal(d.dayInc,true)===0?'is-zero':''}">${maskable(fmt(d.dayInc))}</span>
          <span class="mh-day-pill exp ${amtCls(d.dayExp,'red',true)} day-exp ${dispVal(d.dayExp,true)===0?'is-zero':''}">${maskable(fmt(d.dayExp))}</span>
        </div>
        ${rowsHtml}
      </div>`;
}

/* ---------- لفّ الدوال الحالية ---------- */
(function(){
  if(typeof applyPreferences === 'function'){
    const _apply = applyPreferences;
    applyPreferences = function(){ const r = _apply.apply(this, arguments); mh200ApplyDatasets(); return r; };
  }
  if(typeof renderTransactionsScreen === 'function'){
    const _r = renderTransactionsScreen;
    renderTransactionsScreen = function(){ const r = _r.apply(this, arguments); mh200SyncTop(); return r; };
  }
  if(typeof renderReportsScreen === 'function'){
    const _r = renderReportsScreen;
    renderReportsScreen = function(){ const r = _r.apply(this, arguments); mh200SyncTop(); return r; };
  }
  if(typeof renderQuickPickers === 'function'){
    const _r = renderQuickPickers;
    renderQuickPickers = function(){
      const r = _r.apply(this, arguments);
      mh200ApplyDatasets();
      try{ mh200RenderAddExtras(); }catch(_){}
      return r;
    };
  }
  if(typeof openQuickAddModal === 'function'){
    const _open = openQuickAddModal;
    openQuickAddModal = function(){
      const r = _open.apply(this, arguments);
      mh200HideDockAB();
      const sc = document.getElementById('qmScrollArea');
      if(sc) sc.scrollTop = 0;
      return r;
    };
  }
  /* أ/ب: تبديل النوع واختيار حساب/قسم يرجّع النموذج الكامل من غير
     دوك، فالوصف والملاحظات باينين قبل الحفظ زي الماكيت */
  const mh200WrapHideDock = (name, when) => {
    if(typeof window[name] !== 'function') return;
    const _fn = window[name];
    window[name] = function(){
      const r = _fn.apply(this, arguments);
      if(!when || when()) mh200HideDockAB();
      return r;
    };
  };
  mh200WrapHideDock('setQuickTxType', ()=>!(typeof qmState !== 'undefined' && qmState && qmState.editId));
  mh200WrapHideDock('selectQuickAcc');
  mh200WrapHideDock('selectQuickToAcc');
  mh200WrapHideDock('selectQuickSubCat');
  mh200WrapHideDock('selectQuickMainCat',
    ()=>typeof qmState !== 'undefined' && qmState && qmState.dock === 'calc');
  if(typeof onQmDescBlur === 'function'){
    const _blur = onQmDescBlur;
    onQmDescBlur = function(){
      const r = _blur.apply(this, arguments);
      setTimeout(()=>{
        if(mh200AddStyleAB() && typeof qmState !== 'undefined' && qmState && !qmState.dock)
          document.getElementById('quickModal')?.classList.add('hide-bottom-dock');
      }, 180);
      return r;
    };
  }
  if(typeof syncUnifiedHeaderForPage === 'function'){
    const _sync = syncUnifiedHeaderForPage;
    syncUnifiedHeaderForPage = function(){ const r = _sync.apply(this, arguments);
      try{ mhInjectCycleBtns(); }catch(_){} return r; };
  }
  mh200ApplyDatasets();
})();
