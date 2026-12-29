/* محفظتي 2.0.0 — خيارات التصميم الجديدة (شارة/نقطة، هيرو الرئيسية،
   أعلى السجل والتقارير، نموذج الإضافة) + بحث الرئيسية السريع.
   الخيارات محفوظة في state.prefs.mh200 (نفس تخزين الإعدادات). */
const MH200_DEFAULTS = { kind:'badge', hero:'a', top:'current', add:'current', log:'current', wallet:'visa', picker:'current', more:'current' };
const MH200_ALLOWED = {
  kind:['badge','dot'], hero:['a','b','c'],
  top:['current','a','c'], add:['current','a','b'],
  log:['current','r1','r2','r3','s1','s2','s3'],
  wallet:['old','visa','grid','tabs','pockets','simple'],
  picker:['current','b','visa'], more:['current','a','b']
};
const MH200_LABELS = {
  hero:{a:'هيرو أ',b:'هيرو ب',c:'هيرو ج'},
  top:{current:'أعلى: الحالي',a:'أعلى: أ',c:'أعلى: ج'},
  add:{current:'نموذج: الحالي',a:'نموذج: أ',b:'نموذج: ب'},
  log:{current:'سجل: الحالي',r1:'سجل: خط زمني',r2:'سجل: المبلغ أولًا',
    r3:'سجل: كشف بنكي',s1:'سجل: أعمدة واسعة',s2:'سجل: حسب الحساب',s3:'سجل: تقويم وكروت'},
  kind:{badge:'شارة',dot:'نقطة'},
  wallet:{old:'محفظة: القديم',visa:'محفظة: فيزا هادية',grid:'محفظة: 2 في الصف',
    tabs:'محفظة: قائمة واحدة',pockets:'محفظة: جيوب منقطة',simple:'محفظة: بسيط'},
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
  return {home:'hero', trans:'log', analytics:'top', wallet:'wallet', settings:'more'}[page] || null;
}
function mhSyncCycleBtns(){
  const pageKey = mhPageCycleKey();
  document.querySelectorAll('[data-mh-cycle]').forEach(b=>{
    let key = b.dataset.mhCycle;
    if(b.id === 'mhCycleMain'){
      if(!pageKey){ b.style.display = 'none'; return; }
      key = pageKey; b.dataset.mhCycle = key; b.style.display = '';
    }
    if(b.id === 'mhCycleTop'){
      const page = document.querySelector('.screen.active')?.id;
      b.style.display = (page === 'trans') ? '' : 'none';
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
      mhCycleBtnHtml('log').replace('data-mh-cycle=', 'id="mhCycleMain" data-mh-cycle=') +
      mhCycleBtnHtml('top').replace('data-mh-cycle=', 'id="mhCycleTop" data-mh-cycle='));
  }
  /* كشف الحساب: جنب زر الثيم هناك يبدّل شكل السجل */
  const stmtTheme = document.getElementById('stmtBtnCycleTheme');
  if(stmtTheme && !document.getElementById('mhCycleStmt'))
    stmtTheme.insertAdjacentHTML('afterend',
      mhCycleBtnHtml('log').replace('data-mh-cycle=', 'id="mhCycleStmt" data-mh-cycle='));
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
function mh200ApplyDatasets(){
  const h = document.documentElement;
  h.setAttribute('data-mh-kind', mh200Pref('kind'));
  h.setAttribute('data-mh-hero', mh200Pref('hero'));
  h.setAttribute('data-mh-top', mh200Pref('top'));
  h.setAttribute('data-mh-add', mh200Pref('add'));
  h.setAttribute('data-mh-log', mh200Pref('log'));
  h.setAttribute('data-mh-wallet', mh200Pref('wallet'));
  h.setAttribute('data-mh-picker', mh200Pref('picker'));
  h.setAttribute('data-mh-more', mh200Pref('more'));
  try{ mhInjectCycleBtns(); }catch(_){}
  const qm = document.getElementById('quickModal');
  if(qm) qm.setAttribute('data-mh-add', mh200Pref('add'));
  mh200SyncOptionSelects();
}
function mh200SyncOptionSelects(){
  const map = { mhOptKind:'kind', mhOptHero:'hero', mhOptTop:'top', mhOptAdd:'add', mhOptLog:'log', mhOptWallet:'wallet', mhOptPicker:'picker', mhOptMore:'more' };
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
function mhVisaBg(name, isCard){
  const b = (typeof mhBrandMatch === 'function') ? mhBrandMatch(name) : null;
  if(b && b[1]) return b[1];
  return isCard ? '#8a6d1a' : '#0a6b4f';
}
/* 2.0.9: picker visa cards — saturated logo-derived colours
   (account vs card can differ for the same brand). */
function mhPickerVisaBg(name, isCard){
  const b = (typeof mhBrandMatch === 'function') ? mhBrandMatch(name) : null;
  const key = b && b[5];
  const over = {
    qnb:['#0b4fc0','#c9971c'], suez:['#0f6fb8','#0a2a52'],
    fawry:['#f58a07','#b07d10'], bdc:['#e64a19','#e64a19'],
    vodafone:['#e60000','#e60000'], valu:['#ff5a00','#ff5a00'],
    contact:['#14206e','#14206e']
  };
  if(key && over[key]) return over[key][isCard ? 1 : 0];
  if(!b) return isCard ? '#8a6d1a' : '#0a7a55';
  return b[1];
}
function mhHexLum(hex){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if(!m) return 0;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
}
/* Real logo, transparent version, no white frame. Dark marks
   become a white silhouette on dark/saturated cards; on a
   light/gold card the original colours stay. Cash and unknown
   names keep a plain glyph drawn for the card. */
function mhPickerVisaLogo(name, kind, isCard, bg){
  const b = (typeof mhBrandMatch === 'function') ? mhBrandMatch(name) : null;
  const key = b && b[5];
  const logo = (key && typeof MH_BRAND_LOGOS_T !== 'undefined') ? MH_BRAND_LOGOS_T[key] : null;
  if(logo){
    const light = typeof MH_VISA_LOGO_LIGHT !== 'undefined' &&
      MH_VISA_LOGO_LIGHT.includes(key) && mhHexLum(bg) < 0.52;
    return `<img class="mh-visa-pick-logo${light ? ' is-light' : ''}" src="${logo}" alt="" aria-hidden="true" draggable="false">`;
  }
  if(b && b[4] === 'cash')
    return `<svg class="mh-visa-pick-glyph" viewBox="0 0 40 40" aria-hidden="true"><rect x="11" y="6" width="18" height="8" rx="2.5" fill="#e9c46a"/><path d="M6 15a3 3 0 0 1 3-3h22a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="none" stroke="#ffffff" stroke-width="2.4"/><path d="M34 21h-7a3.5 3.5 0 0 0 0 7h7z" fill="#ffffff"/><circle cx="29.5" cy="24.5" r="1.8" fill="#0a7a55"/></svg>`;
  const initial = esc(String(name || '?').trim().charAt(0).toUpperCase() || '?');
  return `<span class="mh-visa-pick-initial" aria-hidden="true">${initial}</span>`;
}

/* ---------- هيرو الرئيسية أ/ب/ج ---------- */
function mhHeroTopHtml(){
  return `<div class="mh-hero-top">
    <span class="mh-brand mh-page-title"><img src="icon.svg" alt="" class="mh-brand-logo"> ${mhT('محفظتي','Mahfazti')}</span>
    <span class="mh-hero-tools">${mhCycleBtnHtml('hero','mh-cycle-hero')}${mhThemeBtnHtml()}</span>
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


/* ---------- 2.0.2: أشكال السجل (الحالي + 6) ---------- */
function mhLogOpen(r){ return `onclick="openEditAnyItem('${escJs(r.it.id)}','${escJs(r.itemKind)}')"`; }
function mhLogTitle(r){
  return `${esc(r.catLabel)}${r.instBadge ? ` <span class="tx-inst-badge" dir="ltr">${esc(r.instBadge)}</span>` : ''}`;
}
function mhLogSub(r){
  const t = r.sub || r.memo;
  return t ? `<small class="mh-log-sub" data-xw-raw>${esc(t)}</small>` : '';
}
function mhLogDayTotals(d){
  return `<span class="mh-log-day-totals">
    <span class="mh-day-pill inc ${amtCls(d.dayInc,'blue',true)} ${dispVal(d.dayInc,true)===0?'is-zero':''}">${maskable(fmt(d.dayInc))}</span>
    <span class="mh-day-pill exp ${amtCls(d.dayExp,'red',true)} ${dispVal(d.dayExp,true)===0?'is-zero':''}">${maskable(fmt(d.dayExp))}</span></span>`;
}
function mhLogRowsHtml(rows, d){
  const style = mh200Pref('log');
  const dayLbl = `${d.dayName} ${Number(d.dayNum)}-${d.monNum}-${d.yrNum}`;
  if(style === 'current'){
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
  if(style === 'r1'){ /* خط زمني */
    return `<div class="mh-log mh-log-r1">
      <div class="mh-log-r1-head"><i></i><b>${esc(dayLbl)}</b>${mhLogDayTotals(d)}</div>
      ${rows.map(r=>`<div class="mh-log-card ${r.isTransfer?'is-trn':''}" ${mhLogOpen(r)}>
        <div class="mh-log-card-top"><b data-xw-raw>${mhLogTitle(r)}</b>
          <span class="mh-log-amt ${r.amtClass}" dir="ltr">${r.amtTxt}</span></div>
        ${mhLogSub(r)}
        <div class="mh-log-acc-line">${r.accHtml}</div>
      </div>`).join('')}
    </div>`;
  }
  if(style === 'r2'){ /* المبلغ أولًا */
    return `<div class="mh-log mh-log-r2">
      <div class="mh-log-r2-head"><b>${esc(dayLbl)}</b>${mhLogDayTotals(d)}</div>
      ${rows.map(r=>`<div class="mh-log-card mh-log-r2-card ${r.isTransfer?'is-trn':''}" ${mhLogOpen(r)}>
        <div class="mh-log-r2-main"><b data-xw-raw>${mhLogTitle(r)}</b>${mhLogSub(r)}
          <div class="mh-log-acc-line">${r.accHtml}</div></div>
        <div class="mh-log-r2-amt"><span class="mh-log-amt ${r.amtClass}" dir="ltr">${r.amtTxt}</span>
          <small>${mhT('ج.م','EGP')}</small></div>
      </div>`).join('')}
    </div>`;
  }
  if(style === 'r3'){ /* كشف بنكي */
    return `<div class="mh-log mh-log-r3">
      <div class="mh-log-r3-head"><b>${esc(dayLbl)}</b><span>${mhT('المبلغ','Amount')}</span>${mhLogDayTotals(d)}</div>
      ${rows.map(r=>`<div class="mh-log-r3-row ${r.isTransfer?'is-trn':''}" ${mhLogOpen(r)}>
        <div class="mh-log-r3-main"><b data-xw-raw>${mhLogTitle(r)}</b>
          <small data-xw-raw>${[r.sub||r.memo,
            r.isTransfer && r.toSide ? `${r.fromSide.name} ${mhTrnArrow()} ${r.toSide.name}` : r.fromSide.name]
            .filter(Boolean).map(esc).join(' · ')}</small></div>
        <span class="mh-log-amt ${r.amtClass}" dir="ltr">${r.amtTxt}</span>
      </div>`).join('')}
    </div>`;
  }
  if(style === 's1'){ /* أعمدة واسعة */
    const normal = rows.filter(r=>!r.isTransfer), trns = rows.filter(r=>r.isTransfer);
    return `<div class="mh-log mh-log-s1">
      <div class="mh-log-s1-head"><b>${esc(dayLbl)}</b>${mhLogDayTotals(d)}</div>
      <div class="mh-log-s1-card">${normal.map(r=>`
        <div class="mh-log-s1-row" ${mhLogOpen(r)}>
          <div class="mh-log-s1-cat"><b data-xw-raw>${mhLogTitle(r)}</b>${mhLogSub(r)}</div>
          <div class="mh-log-s1-acc">${r.accHtml}</div>
          <span class="mh-log-amt mh-amt-pill ${r.amtClass}" dir="ltr">${r.amtTxt}</span>
        </div>`).join('')}</div>
      ${trns.map(r=>`<div class="mh-log-s1-trn" ${mhLogOpen(r)}>
        <b>${mhT('تحويل','Transfer')}</b><span class="mh-log-acc-line">${r.accHtml}</span>
        <span class="mh-log-amt mh-amt-pill ${r.amtClass}" dir="ltr">${r.amtTxt}</span></div>`).join('')}
    </div>`;
  }
  if(style === 's2'){ /* حسب الحساب */
    const groups = [], byKey = {};
    for(const r of rows){
      if(r.isTransfer) continue;
      const k = r.fromSide.name + '|' + (r.fromSide.isCard?'c':'a');
      if(!byKey[k]){ byKey[k] = { side:r.fromSide, rows:[], inc:0, exp:0 }; groups.push(byKey[k]); }
      byKey[k].rows.push(r);
      if(r.it.type==='income') byKey[k].inc += r.baseAmt; else byKey[k].exp += r.baseAmt;
    }
    const trns = rows.filter(r=>r.isTransfer);
    return `<div class="mh-log mh-log-s2">
      <div class="mh-log-s2-head"><b>${esc(dayLbl)}</b>${mhLogDayTotals(d)}</div>
      ${groups.map(g=>`<div class="mh-log-s2-group">
        <div class="mh-log-s2-acc">${mhAccChipHtml(g.side.name, g.side.kind, g.side.isCard)}
          <span class="mh-log-s2-total" dir="ltr">${g.inc?`<b class="blue">+${esc(fmt(g.inc))}</b>`:''}${g.exp?`<b class="red">−${esc(fmt(g.exp))}</b>`:''}</span></div>
        ${g.rows.map(r=>`<div class="mh-log-s2-row" ${mhLogOpen(r)}>
          <div><b data-xw-raw>${mhLogTitle(r)}</b>${mhLogSub(r)}</div>
          <span class="mh-log-amt ${r.amtClass}" dir="ltr">${r.amtTxt}</span></div>`).join('')}
      </div>`).join('')}
      ${trns.map(r=>`<div class="mh-log-s2-trn" ${mhLogOpen(r)}>
        <b>${mhT('تحويل','Transfer')}</b><span class="mh-log-acc-line">${r.accHtml}</span>
        <span class="mh-log-amt" dir="ltr">${r.amtTxt}</span></div>`).join('')}
    </div>`;
  }
  /* s3 تقويم وكروت */
  let strip = '';
  if(d.isFirstDay){
    const names = d.isEn ? dayNamesEn : dayNamesAr;
    strip = `<div class="mh-log-s3-strip">${(d.allDates||[]).map(ds=>{
      const dt = new Date(ds + 'T12:00:00');
      return `<button type="button" class="mh-log-s3-day ${ds===d.dStr?'active':''}"
        onclick="document.getElementById('mhLogDay-${ds}')?.scrollIntoView({behavior:'smooth',block:'start'})">
        <small>${isNaN(dt)?'':names[dt.getDay()]}</small><b dir="ltr">${Number(ds.slice(8,10))}</b></button>`;
    }).join('')}</div>`;
  }
  return `${strip}<div class="mh-log mh-log-s3" id="mhLogDay-${d.dStr}">
    <div class="mh-log-s3-head"><b>${esc(dayLbl)}</b>${mhLogDayTotals(d)}</div>
    ${rows.map(r=>`<div class="mh-log-card ${r.isTransfer?'is-trn':''}" ${mhLogOpen(r)}>
      <div class="mh-log-card-top"><b data-xw-raw>${mhLogTitle(r)}</b>
        <span class="mh-log-amt ${r.amtClass}" dir="ltr">${r.amtTxt}</span></div>
      ${mhLogSub(r)}
      <div class="mh-log-s3-acc">${r.accHtml}</div>
    </div>`).join('')}
  </div>`;
}
function mhLogScrollToDay(ds){
  document.getElementById('mhLogDay-' + ds)?.scrollIntoView({behavior:'smooth',block:'start'});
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
