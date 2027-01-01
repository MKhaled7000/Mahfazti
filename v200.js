/* محفظتي 2.0.0 — خيارات التصميم الجديدة (شارة/نقطة، هيرو الرئيسية،
   أعلى السجل والتقارير، نموذج الإضافة) + بحث الرئيسية السريع.
   الخيارات محفوظة في state.prefs.mh200 (نفس تخزين الإعدادات). */
const MH200_DEFAULTS = { kind:'badge', picker:'current', more:'list', dayhead:'current' };
const MH200_ALLOWED = {
  kind:['badge','dot'],
  picker:['current','b','visa'], more:['list'], dayhead:['current','b','d']
};
const MH200_LABELS = {
  kind:{badge:'شارة',dot:'نقطة'},
  picker:{current:'اختيار الحساب: الحالي',b:'اختيار الحساب: ب',visa:'اختيار الحساب: فيزا'},
  more:{list:'المزيد: قائمة مجمعة هادية'},
  dayhead:{current:'سطر اليوم: الحالي',b:'سطر اليوم: B رقم اليوم كبير',d:'سطر اليوم: D كبسولة موحدة'}
};
/* 2.0.38: switch-style labels in English too (title/toast) */
const MH200_LABELS_EN = {
  kind:{badge:'Badge',dot:'Dot'},
  picker:{current:'Account picker: Current',b:'Account picker: B',visa:'Account picker: Visa'},
  more:{list:'More: Calm grouped list'},
  dayhead:{current:'Day header: Current',b:'Day header: B big day number',d:'Day header: D unified capsule'}
};
function mh200Label(key, value){
  const en = (typeof mhIsEn === 'function' && mhIsEn());
  return (en ? MH200_LABELS_EN : MH200_LABELS)[key][value];
}
/* 2.0.2: زر سريع في كل صفحة يبدّل الشكل بالتناوب للتجربة */
function mhCycleStyle(key){
  const list = MH200_ALLOWED[key]; if(!list) return;
  const next = list[(list.indexOf(mh200Pref(key)) + 1) % list.length];
  if(key === 'picker' && state.prefs) state.prefs.qmAccViewMode = 'grid';
  mh200Set(key, next);
  mhSyncCycleBtns();
  if(typeof toast === 'function') toast(mh200Label(key,next), {cls:'mh-style-toast'});
}
function mhCycleBtnHtml(key, cls){
  return `<button type="button" class="utb-ico-btn mh-cycle-btn ${cls||''}" data-mh-cycle="${key}"
    onclick="mhCycleStyle(this.dataset.mhCycle)" title="${mhT('تبديل الشكل','Switch style')}: ${mh200Label(key,mh200Pref(key))}"
    aria-label="${mhT('تبديل الشكل','Switch style')}: ${mh200Label(key,mh200Pref(key))}">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h13M13 3l4 4-4 4M20 17H7M11 13l-4 4 4 4"/></svg></button>`;
}
function mhSyncCycleBtns(){
  document.querySelectorAll('[data-mh-cycle]').forEach(b=>{
    let key = b.dataset.mhCycle;
    const lbl = mh200Label(key,mh200Pref(key));
    b.title = mhT('تبديل الشكل','Switch style') + ': ' + lbl;
    b.setAttribute('aria-label', b.title);
  });
}
function mhInjectCycleBtns(){
  /* 2.0.47: style-switch arrow deleted from page headers
     (Mohamed); picker switch stays in the dock head. */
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
    for(const k of ['log','add','hero','top','homecards','top19']) if(k in p){ delete p[k]; dirty = true; }
    /* no persist here: at script load storage is not verified
       yet and persist() errors; the in-memory prefs are saved
       by the next natural save, and migration re-checks. */
  }catch(_){}
}
function mh200ApplyDatasets(){
  mh200Migrate19();
  const h = document.documentElement;
  h.setAttribute('data-mh-kind', mh200Pref('kind'));
  h.setAttribute('data-mh-picker', mh200Pref('picker'));
  h.setAttribute('data-mh-more', mh200Pref('more'));
  h.setAttribute('data-mh-dayhead', mh200Pref('dayhead'));
  try{ mhInjectCycleBtns(); }catch(_){}
  mh200SyncOptionSelects();
}
function mh200SyncOptionSelects(){
  const map = { mhOptKind:'kind', mhOptPicker:'picker', mhOptMore:'more' };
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
  const d = ltr ? 'M2 7h15M12 2l5 5-5 5' : 'M18 7H3M8 2L3 7l5 5';
  return `<svg class="mh-trn-arrow-svg" viewBox="0 0 20 14" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function mhAccChipHtml(name, kind, isCard, withLogo){
  const dot = (!withLogo && mh200Pref('kind') === 'dot')
    ? `<i class="mh-kind-dot mh-kind-dot-inline ${isCard ? 'is-card' : 'is-acc'}" aria-label="${isCard ? mhT('بطاقة','Card') : mhT('حساب','Account')}"></i>` : '';
  return `<span class="mh-acc-chip${dot ? ' mh-acc-chip-dot' : ''}">${withLogo ? mhLogoWrap(name, kind, isCard, 'mh-logo-sm') : dot}<span class="mh-acc-chip-name" data-xw-raw>${esc(name)}</span>${mhKindBadge(isCard)}</span>`;
}
/* 2.0.10: picker visa cards — saturated logo-derived colours
   (account vs card can differ for the same brand). */
function mhPickerVisaBg(name, isCard){
  /* 2.0.31 note 1: the add-picker Visa copies the home
     mini-Visa colours exactly (same function, same values). */
  return mhMiniVisaBg(name, isCard);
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
  /* 2.0.31 note 1: same logo chip treatment as home mini-Visa. */
  return mhMiniVisaLogo(name, kind, isCard);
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
    qnb:['#125fb4','#c9971c'], suez:['#0a3d91','#0a3d91'],
    fawry:['#f5b301','#f5b301'], bdc:['#e64a19','#e64a19'],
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
  /* 2.0.56: Fawry uses its full original logo — white ball on
     yellow — not the transparent arrow on a white capsule. */
  const logo = key === 'fawry'
    ? (typeof MH_BRAND_LOGOS !== 'undefined' ? MH_BRAND_LOGOS.fawry : null)
    : ((key && typeof MH_BRAND_LOGOS_T !== 'undefined') ? MH_BRAND_LOGOS_T[key] : null);
  if(logo){
    const darkMark = key !== 'fawry' &&
      (typeof MH_VISA_LOGO_LIGHT !== 'undefined' && MH_VISA_LOGO_LIGHT.includes(key));
    const fawryChip = key === 'fawry' ? ' mh-mv-logo-fawry' : '';
    return `<span class="mh-mv-logo-chip${darkMark ? ' mh-mv-logo-dark' : ''}${fawryChip}"><img class="mh-mv-logo mh-visa-logo-${key}" src="${logo}" alt="" aria-hidden="true" draggable="false"></span>`;
  }
  return `<span class="mh-mv-logo-chip mh-mv-logo-generic">${mhBrandIcon(name, kind)}</span>`;
}

/* ---------- هيرو الرئيسية أ/ب/ج ---------- */
function mhHeroTopHtml(net){
  /* 2.0.47 correction: bigger logo at the start side, net on
     the opposite side — never under the logo; no switch/theme */
  return `<div class="mh-hero-top">
    <span class="mh-brand mh-page-title"><img src="icon.svg" alt="" class="mh-brand-logo"> ${mhT('محفظتي','Mahfazti')}</span>
    <span class="mh-hero-net"><small>${mhT('صافي الرصيد الحالي','Current net balance')}</small>
    <span class="mh-hero-bal"><b class="${signCls(net)}" dir="ltr">${esc(mhMoney(net))}</b><span>ج.م</span></span></span>
  </div>`;
}
function mhHeroStripHtml(cur){
  return `<div class="mh-hero-stats">
    <div><small>${mhT('الدخل','Income')}</small><b class="${amtCls(cur.inc,'blue')}" dir="ltr">${esc(mhMoney(cur.inc))}</b></div>
    <div><small>${mhT('المصروفات','Expenses')}</small><b class="${amtCls(cur.exp,'red')}" dir="ltr">${esc(mhMoney(cur.exp))}</b></div>
    <div><small>${mhT('الصافي','Net')}</small><b class="${signCls(dispNet(cur.inc,cur.exp))}" dir="ltr">${esc(mhMoney(dispNet(cur.inc,cur.exp)))}</b></div>
  </div>`;
}
function mhHeroHtml(assets, debt, net, cur){
  const proj = mhHomeProjectionHtml(net);
  ({assets, debt, net} = mhDispTotals(assets, debt, net));
  /* أ — الشكل الوحيد (2.0.47: ب الحلقي وج المتراكب اتحذفوا) */
  return `<section class="mh-hero mh-hero-a">
    ${mhHeroTopHtml(net)}
    <div class="mh-hero-minis">
      <div class="mh-hero-mini"><small>${mhT('أصول','Assets')}</small><b dir="ltr">${esc(mhMoney(assets))}</b></div>
      <div class="mh-hero-mini"><small>${mhT('مديونيات','Debts')}</small><b dir="ltr">${esc(mhMoney(debt))}</b></div>
    </div>
    ${proj}
    ${mhHeroStripHtml(cur)}
    ${mhHomeSearchHtml()}
  </section>`;
}

/* ---------- بحث الرئيسية السريع ---------- */
let _mhHomeSearchQ = '';
let _mhHomeSearchArmed = false;
function mhHomeSearchFocus(){
  if(_mhHomeSearchArmed) return;
  _mhHomeSearchArmed = true;
  try{ history.pushState({xwGuard:2, xwHomeSearch:1}, ''); }catch(_){}
}
function mhClearHomeSearch(){
  const had = !!(_mhHomeSearchQ.trim() ||
    document.getElementById('mhHomeSearchInp')?.value ||
    document.getElementById('mhHomeSearchResults')?.classList.contains('show'));
  _mhHomeSearchQ = '';
  _mhHomeSearchArmed = false;
  const inp = document.getElementById('mhHomeSearchInp');
  if(inp){ inp.value = ''; inp.blur(); }
  const box = document.getElementById('mhHomeSearchResults');
  if(box){ box.innerHTML = ''; box.classList.remove('show'); }
  return had;
}
function mhHomeSearchHtml(){
  if(_mhHomeSearchQ.trim())
    requestAnimationFrame(()=>mhHomeSearchInput(_mhHomeSearchQ));
  return `<section class="mh-home-search">
    <div class="mh-home-search-bar">
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="mhHomeSearchInp" type="search" autocomplete="off" value="${esc(_mhHomeSearchQ)}"
        placeholder="${mhT('بحث سريع في العمليات والحسابات...','Quick search transactions and accounts...')}"
        onfocus="mhHomeSearchFocus()" oninput="mhHomeSearchInput(this.value)" onkeydown="if(event.key==='Enter')mhHomeSearchGoLog()">
    </div>
    <div id="mhHomeSearchResults" class="mh-home-search-results"></div>
  </section>`;
}
function mhHomeSearchInput(q){
  if(String(q || '').trim()) mhHomeSearchFocus();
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
      <small>${esc(String(t.date||''))}${t.category ? ' · ' + esc(typeof xwAppCatLabel==='function' ? xwAppCatLabel(t.category) : t.category) : ''}</small></span>
      <b class="${trn ? '' : (inc ? 'blue' : 'red')}" dir="ltr">${trn ? '' : (inc ? '+' : '−')}${esc(mhMoney(amt))}</b></button>`;
  }
  box.innerHTML = html || `<p class="mh-empty mh-hs-empty">${mhT('لا نتائج مطابقة.','No matching results.')}</p>`;
  box.classList.add('show');
}
function mhHomeSearchGoLog(){
  go('trans', document.querySelector('.nav[data-page="trans"]'));
  const inp = document.getElementById('actSearch');
  if(inp && _mhHomeSearchQ.trim()){
    inp.value = _mhHomeSearchQ.trim();
    if(typeof onTransactionsSearchInput === 'function') onTransactionsSearchInput();
    mh200SyncTop();
  }
}

/* ---------- أعلى السجل/التقارير: نمطان بس (2.0.31) ----------
   أ = الكارت الأخضر (بحث زجاجي + 3 صناديق)، ج = الفاتح
   (بحث + شريط تقدّم). الشريط الفاتح المقسّم اتحذف،
   وأيقونات البحث/الفلتر فوق اتشالت لأنها جوه شريط البحث. */
function mh200ParseNum(txt){
  const n = parseFloat(String(txt || '').replace(/[^0-9.\-]/g, ''));
  return isNaN(n) ? 0 : Math.abs(n);
}
function mh200TopSearchFocus(kind){
  /* 2.0.33: back closes the in-card search too — arm the
     same history guard the old search row used. */
  if(kind === 'trans' && typeof _transSearchActive !== 'undefined' && !_transSearchActive){
    _transSearchActive = true;
    try{ history.pushState({xwGuard:2, xwSearch:1}, ''); }catch(_){}
    if(typeof updateFabVisibility === 'function') updateFabVisibility();
  }
}
function mh200TopSearch(kind, val){
  if(kind === 'trans'){
    if(val && typeof _transSearchActive !== 'undefined') _transSearchActive = true;
    const inp = document.getElementById('actSearch');
    if(inp){ inp.value = val; if(typeof onTransactionsSearchInput === 'function') onTransactionsSearchInput(); }
  } else {
    const inp = document.getElementById('anaSearchInp');
    if(inp){ inp.value = val; if(typeof renderReportsScreen === 'function') renderReportsScreen(); }
  }
}
/* 2.0.68: log search only covers the open period — say so in the
   search box itself (month, year, or the picked date range). */
function mhLogSearchPlaceholder(){
  const adv = (typeof transAdvFilter !== 'undefined') ? transAdvFilter : {};
  /* short enough that «بس»/only is never clipped at 390px; the
     stepper beside it already shows the month and year */
  if(adv.dateFrom || adv.dateTo)
    return mhT('ابحث في الفترة بس','Search period only');
  if(typeof homePeriodMode !== 'undefined' && homePeriodMode === 'yearly')
    return mhT('ابحث في ' + activeYear + ' بس','Search ' + activeYear + ' only');
  return mhT('ابحث في ' + monthNamesAr[activeMonth-1] + ' بس',
             'Search ' + monthNamesEn[activeMonth-1] + ' only');
}
function mhTopSearchHtml(kind, cls){
  const isTrans = kind === 'trans';
  const btn = isTrans
    ? `<button type="button" class="mh-top-search-btn mh-top-filter-btn" aria-label="${mhT('فلترة','Filter')}" title="${mhT('فلترة','Filter')}" onclick="toggleFilterFromFab()"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="20.5 3.5 3.5 3.5 10 12.4 10 18.4 14 20.5 14 12.4 20.5 3.5"/></svg></button>`
    : `<button type="button" class="mh-top-search-btn mh-top-chart-btn" aria-label="${mhT('إظهار / إخفاء الرسم البياني','Toggle chart')}" title="${mhT('إظهار / إخفاء الرسم البياني','Toggle chart')}" onclick="toggleAnaChartFromHeader()"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/></svg></button>`;
  return `<div class="${cls}">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input type="search" autocomplete="off" placeholder="${isTrans ? mhLogSearchPlaceholder() : mhT('ابحث في البنود...','Search categories...')}"
          onfocus="mh200TopSearchFocus('${kind}')" oninput="mh200TopSearch('${kind}', this.value)">
        ${btn}
      </div>`;
}
function mh200SyncTopOne(kind){
  const sec = document.getElementById(kind === 'trans' ? 'trans' : 'analytics');
  if(!sec) return;
  const strip = sec.querySelector('.mm-stats-card');
  if(!strip) return;
  const srcInp = document.getElementById(kind === 'trans' ? 'actSearch' : 'anaSearchInp');
  const q = srcInp ? srcInp.value : '';
  /* 2.0.47 (Mohamed): search box lives in the month row
     (header), same glass colour/frame as the boxes below */
  let greenSearch = document.querySelector(
    (kind === 'trans' ? '#hdrTransControls' : '#hdrAnaControls') + ' .mh-top-search');
  if(!greenSearch){
    const hdr = document.getElementById(kind === 'trans' ? 'hdrTransControls' : 'hdrAnaControls');
    /* 2.0.62: prefer the month stepper itself — '.ym-stepper, .rep-inline-dates'
       matched the hidden inline-dates first in analytics, flipping search/month sides vs the log */
    const stepper = hdr && (hdr.querySelector('.ym-stepper') || hdr.querySelector('.rep-inline-dates'));
    if(stepper) stepper.insertAdjacentHTML('afterend', mhTopSearchHtml(kind, 'mh-top-search'));
    else strip.insertAdjacentHTML('afterbegin', mhTopSearchHtml(kind, 'mh-top-search'));
    greenSearch = (hdr && hdr.querySelector('.mh-top-search')) || strip.querySelector('.mh-top-search');
  }
  const gInp = greenSearch.querySelector('input');
  if(gInp && document.activeElement !== gInp && gInp.value !== q) gInp.value = q;
  /* 2.0.41: placeholder follows language + page, even when the
     bar was first built in the other language */
  if(gInp) gInp.placeholder = kind === 'trans'
    ? mhLogSearchPlaceholder()
    : mhT('ابحث في البنود...','Search categories...');
  /* 2.0.68: the hidden drawer input says the same scope */
  if(kind === 'trans'){
    const drawer = document.getElementById('actSearch');
    if(drawer) drawer.placeholder = mhLogSearchPlaceholder();
  }
  const fBtn = greenSearch.querySelector('.mh-top-filter-btn');
  if(fBtn && typeof hasAnyTransAdvFilter === 'function')
    fBtn.classList.toggle('active', hasAnyTransAdvFilter() ||
      document.getElementById('mmSearchBox')?.style.display !== 'none');
  strip.style.display = '';
}
function mh200SyncTop(){
  try{ mh200SyncTopOne('trans'); mh200SyncTopOne('analytics'); }catch(_){}
}

/* ---------- نموذج الإضافة: الشكل الحالي بس (2.0.20 شالت أ/ب) ---------- */
function mh200RenderAddExtras(){
  const btn = document.getElementById('qmBtnSavePrimary');
  if(btn) btn.textContent = (state.prefs && state.prefs.lang === 'en') ? 'Save ✓' : 'حفظ ✓';
  const en = state.prefs && state.prefs.lang === 'en';
  const descEl = document.getElementById('qmDesc');
  if(descEl) descEl.placeholder = en ? 'Write a description here' : 'اكتب وصفًا هنا';
  const qm = document.getElementById('quickModal');
  const hasQm = typeof qmState !== 'undefined' && qmState;
  /* التقسيط للمصروف بالبطاقة بس */
  if(qm){
    qm.classList.toggle('mh-card-selected', !!(hasQm && qmState.isCard && qmState.type === 'expense'));
    qm.classList.toggle('mh-transfer', !!(hasQm && qmState.type === 'transfer'));
  }
  if(hasQm && typeof setQmCardMode === 'function') setQmCardMode(qmState.cardMode);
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
  /* 2.0.66 (Mohamed): day-header styles B and D beside the current
     one, switchable in the log so he can choose; the loser will be
     root-deleted afterwards. Default stays current until he switches,
     and the choice is saved in prefs.mh200.dayhead. */
  const style = mh200Pref('dayhead');
  const hasInc = dispVal(d.dayInc,true)!==0;
  const incPill = hasInc ? `<span class="mh-day-pill inc ${amtCls(d.dayInc,'blue',true)} day-inc">${maskable(fmt(d.dayInc))}</span>` : '';
  const expPill = `<span class="mh-day-pill exp ${amtCls(d.dayExp,'red',true)} day-exp ${dispVal(d.dayExp,true)===0?'is-zero':''}">${maskable(fmt(d.dayExp))}</span>`;
  const monthName = (()=>{ try{ return new Date(d.dStr+'T12:00:00').toLocaleDateString(d.isEn?'en-GB':'ar-EG',{month:'long'}); }catch(_){ return ''; } })();
  let head;
  if(style==='b'){
    head = `<div class="day-head day-head-b">
          <span class="mh-day-b-num" dir="ltr">${esc(String(Number(d.dayNum)||d.dayNum))}</span>
          <span class="mh-day-b-meta"><b>${esc(d.dayName)}</b><small>${esc(monthName)} ${esc(d.yrNum)}</small></span>
          <span class="mh-day-b-totals">${expPill}${hasInc?`<small class="mh-day-b-inc">${mhT('دخل','Income')} ${maskable(fmt(d.dayInc))}</small>`:''}</span>
        </div>`;
  }else if(style==='d'){
    head = `<div class="day-head day-head-d">
          <span class="mh-day-d-date" dir="ltr">${d.formattedDayHeader}</span>
          ${hasInc?`<span class="mh-day-d-inc">${mhT('دخل','Income')} ${maskable(fmt(d.dayInc))}</span>`:''}
          <span class="mh-day-d-exp">${maskable(fmt(d.dayExp))}</span>
        </div>`;
  }else{
    head = `<div class="day-head">
          <span class="mh-date-chip" dir="ltr">${d.formattedDayHeader}</span>
          ${hasInc ? incPill : '<span class="mh-day-pill day-inc is-hidden-pill" aria-hidden="true"></span>'}
          ${expPill}
        </div>`;
  }
  const toggle = d.isFirstDay ? `<div class="mh-dayhead-toggle-row">${mhCycleBtnHtml('dayhead','mh-cycle-dayhead')}</div>` : '';
  return `${toggle}
      <div class="day-group">
        ${head}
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
      const sc = document.getElementById('qmScrollArea');
      if(sc) sc.scrollTop = 0;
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
