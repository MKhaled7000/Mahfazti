/* transactions.js */

/* ---- Original app.js lines 1100-1458 ---- */
let activeReportCategoryFilter = null;
let transAdvFilter = { dateFrom:'', dateTo:'', accountId:'', accountLabel:'', mainCat:'', subCat:'', amountFrom:'', amountTo:'', type:'' };

function hasAnyTransAdvFilter(){
  return !!(transAdvFilter.dateFrom || transAdvFilter.dateTo || transAdvFilter.accountId || transAdvFilter.mainCat || transAdvFilter.subCat || transAdvFilter.amountFrom || transAdvFilter.amountTo || transAdvFilter.type);
}

function updateTransFilterGridUI(){
  const dCard = document.getElementById('fCardDate');
  const amCard = document.getElementById('fCardAmt');
  const aCard = document.getElementById('fCardAcc');
  const cCard = document.getElementById('fCardCat');
  const tCard = document.getElementById('fCardType');
  const box = document.getElementById('mmSearchBox');
  const isFilterOpen = box && box.style.display !== 'none';
  const hasAny = hasAnyTransAdvFilter() || !!(document.getElementById('actSearch')?.value || '').trim();
  /* no «✕ إلغاء» button replacing the month stepper — the same filter
     button toggles the grid and is coloured only while the filter is active. */
  document.getElementById('btnToggleFilterHdr')?.classList.toggle('active', isFilterOpen || hasAnyTransAdvFilter());
  document.getElementById('btnHdrFilter')?.classList.toggle('active', isFilterOpen || hasAny);

  // 2.4 & 2.10 No "الكل" in default state; show value + ✕ when active
  if(dCard){
    const hasD = !!(transAdvFilter.dateFrom || transAdvFilter.dateTo);
    dCard.classList.toggle('active', hasD);
    const el = document.getElementById('fValDate'); if(el) el.textContent = '';
  }
  if(amCard){
    const hasA = !!(transAdvFilter.amountFrom || transAdvFilter.amountTo);
    amCard.classList.toggle('active', hasA);
    const el = document.getElementById('fValAmt'); if(el) el.textContent = '';
  }
  if(aCard){
    const hasAcc = !!transAdvFilter.accountId;
    aCard.classList.toggle('active', hasAcc);
    const el = document.getElementById('fValAcc'); if(el) el.textContent = '';
  }
  if(cCard){
    const hasCat = !!(transAdvFilter.mainCat || transAdvFilter.subCat);
    cCard.classList.toggle('active', hasCat);
    const el = document.getElementById('fValCat'); if(el) el.textContent = '';
  }
  if(tCard){
    const hasT = !!transAdvFilter.type;
    tCard.classList.toggle('active', hasT);
    const el = document.getElementById('fValType'); if(el) el.textContent = '';
  }
  updateFabVisibility();
}

function handleFilterCardTap(kind, ev){
  // 2.10 If this filter is already active, tapping it clears ONLY this filter!
  if(kind === 'date' && (transAdvFilter.dateFrom || transAdvFilter.dateTo)){
    transAdvFilter.dateFrom = '';
    transAdvFilter.dateTo = '';
    updateTransFilterGridUI();
    renderTransactionsScreen();
    return;
  }
  if(kind === 'amount' && (transAdvFilter.amountFrom || transAdvFilter.amountTo)){
    transAdvFilter.amountFrom = '';
    transAdvFilter.amountTo = '';
    updateTransFilterGridUI();
    renderTransactionsScreen();
    return;
  }
  if(kind === 'account' && transAdvFilter.accountId){
    transAdvFilter.accountId = '';
    transAdvFilter.accountLabel = '';
    updateTransFilterGridUI();
    renderTransactionsScreen();
    return;
  }
  if(kind === 'cat' && (transAdvFilter.mainCat || transAdvFilter.subCat)){
    transAdvFilter.mainCat = '';
    transAdvFilter.subCat = '';
    updateTransFilterGridUI();
    renderTransactionsScreen();
    return;
  }
  if(kind === 'type' && transAdvFilter.type){
    transAdvFilter.type = '';
    updateTransFilterGridUI();
    renderTransactionsScreen();
    return;
  }
  openTransFilterPrompt(kind);
}

function toggleSearchFilterGrid(){
  const box = document.getElementById('mmSearchBox');
  const btn = document.getElementById('btnToggleFilterHdr') || document.getElementById('btnToggleSearch');
  if(!box) return;
  const open = box.style.display === 'none';
  if(open){
    /* 2.0.50 (Mohamed): no empty gap under the green card —
       stick the filter exactly under the card's real bottom
       (the old fixed offset assumed a taller card). */
    const card = document.querySelector('#trans .mm-stats-card');
    if(card) box.style.top = Math.round(card.offsetHeight + 64) + 'px';
  }
  box.style.display = open ? 'block' : 'none';
  btn?.classList.toggle('active', open || hasAnyTransAdvFilter());
  if(open){
    try{ history.pushState({xwGuard:2, xwFilter:1}, ''); }catch(_){}
    if(activeTransSubTab === 'monthly') switchTransSubTab('daily');
    /* paint the grid first, sync the rest next frame (lag) */
    requestAnimationFrame(()=>updateTransFilterGridUI());
    return;
  }
  updateTransFilterGridUI();
}

// 2.9 Helper: Get transactions matching current Date & Amount filters for dynamic Category/Account filtering
function getTransactionsMatchingDateAndAmount(){
  const hasD = !!(transAdvFilter.dateFrom || transAdvFilter.dateTo);
  const pool = hasD ? (state.transactions || []) : monthTx(selected());
  return pool.filter(it => {
    const dSlice = String(it.date||'').slice(0,10);
    if(transAdvFilter.dateFrom && dSlice < transAdvFilter.dateFrom) return false;
    if(transAdvFilter.dateTo && dSlice > transAdvFilter.dateTo) return false;
    if(transAdvFilter.amountFrom || transAdvFilter.amountTo){
      const itemAmt = Math.abs(Number(it.amount)||0);
      const hasF = transAdvFilter.amountFrom !== '' && Number.isFinite(Number(transAdvFilter.amountFrom));
      const hasT = transAdvFilter.amountTo !== '' && Number.isFinite(Number(transAdvFilter.amountTo));
      if(hasF && !hasT){
        if(Math.abs(itemAmt - Number(transAdvFilter.amountFrom)) > 0.009) return false;
      } else if(!hasF && hasT){
        if(Math.abs(itemAmt - Number(transAdvFilter.amountTo)) > 0.009) return false;
      } else if(hasF && hasT){
        const minA = Math.min(Number(transAdvFilter.amountFrom), Number(transAdvFilter.amountTo));
        const maxA = Math.max(Number(transAdvFilter.amountFrom), Number(transAdvFilter.amountTo));
        if(itemAmt < minA - 0.009 || itemAmt > maxA + 0.009) return false;
      }
    }
    return true;
  });
}

let _tempFilterMainCat = '';
function renderFilterCatColumnsModal(){
  syncCategoryTrees();
  const hasDateOrAmt = !!(transAdvFilter.dateFrom || transAdvFilter.dateTo || transAdvFilter.amountFrom || transAdvFilter.amountTo);
  const matchingTxs = hasDateOrAmt ? getTransactionsMatchingDateAndAmount() : null;

  let mainCats = [];
  let subMap = Object.create(null); /* keyed by category name — no prototype */

  if(matchingTxs){
    // 2.9 Show ONLY categories & subcategories that match the active Date / Amount filter!
    for(const t of matchingTxs){
      const mc = String(t.category||'').trim();
      const sc = String(t.subCategory||'').trim();
      if(!mc) continue;
      if(!mainCats.includes(mc)) mainCats.push(mc);
      if(!subMap[mc]) subMap[mc] = [];
      if(sc && !subMap[mc].includes(sc)) subMap[mc].push(sc);
    }
  } else {
    const expT = state.categoryTree.expense || {};
    const incT = state.categoryTree.income || {};
    mainCats = [...new Set([...Object.keys(expT), ...Object.keys(incT)])];
    mainCats.forEach(mc => {
      subMap[mc] = [...new Set([...(expT[mc]||[]), ...(incT[mc]||[])])];
    });
  }

  if(!_tempFilterMainCat || !mainCats.includes(_tempFilterMainCat)){
    _tempFilterMainCat = transAdvFilter.mainCat && mainCats.includes(transAdvFilter.mainCat) ? transAdvFilter.mainCat : (mainCats[0] || '');
  }

  const mainColEl = document.getElementById('fltMainCatCol');
  const subColEl = document.getElementById('fltSubCatCol');
  if(!mainColEl || !subColEl) return;

  if(!mainCats.length){
    mainColEl.innerHTML = '<div class="empty u-p-14px-6px">لا توجد أقسام مطابقة</div>';
    subColEl.innerHTML = '<div class="empty u-p-14px-6px">—</div>';
    return;
  }

  mainColEl.innerHTML = mainCats.map(mc => `
    <button type="button" class="mm-cat-item ${mc===_tempFilterMainCat?'active':''}" onclick="pickFilterMainCatCol('${escJs(mc)}')">
      <span class="mh-cat-item-ico">${typeof mhCatIcon==='function' ? mhCatIcon(mc) : ''}</span><span>${esc(mc)}</span>
      <small class="u-op-7">›</small>
    </button>
  `).join('');

  const subs = subMap[_tempFilterMainCat] || [];
  subColEl.innerHTML = `
    <button type="button" class="mm-cat-item ${!transAdvFilter.subCat && transAdvFilter.mainCat===_tempFilterMainCat?'active':''}" onclick="applyMergedCatFilter('${escJs(_tempFilterMainCat)}','')">
      <span class="mh-cat-item-ico">${typeof mhCatIcon==='function' ? mhCatIcon(_tempFilterMainCat) : ''}</span><span>كل «${esc(_tempFilterMainCat)}»</span>
    </button>
  ` + subs.map(sc => `
    <button type="button" class="mm-cat-item ${transAdvFilter.subCat===sc?'active':''}" onclick="applyMergedCatFilter('${escJs(_tempFilterMainCat)}','${escJs(sc)}')">
      <span class="mh-cat-item-ico">${typeof mhCatIcon==='function' ? mhCatIcon(sc) : ''}</span><span>${esc(sc)}</span>
    </button>
  `).join('');
}

function pickFilterMainCatCol(mc){
  _tempFilterMainCat = mc;
  renderFilterCatColumnsModal();
}

function applyMergedCatFilter(mc, sc){
  transAdvFilter.mainCat = mc || '';
  transAdvFilter.subCat = sc || '';
  closeAppDialog();
  updateTransFilterGridUI();
  renderTransactionsScreen();
}

function openTransFilterPrompt(kind){
  if(activeTransSubTab === 'monthly') switchTransSubTab('daily');
  if(kind === 'date'){
    const defStart = transAdvFilter.dateFrom || (selected() + '-01');
    const defEnd = transAdvFilter.dateTo || today();
    // 2.7 Formatted DD-MM-YYYY date triggers inside Date Filter modal
    const html = `
      <div class="c-list">
        <div class="c-row" onclick="openNativeInputPicker('fltDateFromInp')">
          <label>من تاريخ</label>
          <div class="picker-trigger u-pos-relative">
            <b id="fltFromDisp" dir="ltr">${formatDateDMY(defStart)}</b>
            <input id="fltDateFromInp" type="hidden" value="${esc(defStart)}" onchange="document.getElementById('fltFromDisp').textContent=formatDateDMY(this.value)">
          </div>
        </div>
        <div class="c-row" onclick="openNativeInputPicker('fltDateToInp')">
          <label>إلى تاريخ</label>
          <div class="picker-trigger u-pos-relative">
            <b id="fltToDisp" dir="ltr">${formatDateDMY(defEnd)}</b>
            <input id="fltDateToInp" type="hidden" value="${esc(defEnd)}" onchange="document.getElementById('fltToDisp').textContent=formatDateDMY(this.value)">
          </div>
        </div>
      </div>
    `;
    showAppCustomForm('فلترة بالتاريخ (من : إلى)', html, ()=>{
      transAdvFilter.dateFrom = val('fltDateFromInp') || '';
      transAdvFilter.dateTo = val('fltDateToInp') || '';
      updateTransFilterGridUI();
      renderTransactionsScreen();
      return true;
    });
    return;
  }
  if(kind === 'amount'){
    // 2.8 Removed the hint text below From/To Amount
    const html = `
      <div class="c-list">
        <div class="c-row"><label>من مبلغ</label><input id="fltAmtFromInp" type="number" step="0.01" placeholder="0" value="${esc(transAdvFilter.amountFrom||'')}"></div>
        <div class="c-row"><label>إلى مبلغ</label><input id="fltAmtToInp" type="number" step="0.01" placeholder="اختياري" value="${esc(transAdvFilter.amountTo||'')}"></div>
      </div>
    `;
    showAppCustomForm('فلترة بالمبلغ (من : إلى)', html, ()=>{
      transAdvFilter.amountFrom = String(val('fltAmtFromInp')||'').trim();
      transAdvFilter.amountTo = String(val('fltAmtToInp')||'').trim();
      updateTransFilterGridUI();
      renderTransactionsScreen();
      return true;
    });
    return;
  }
  if(kind === 'account'){
    const opts = [];
    state.accounts.forEach(a=>opts.push({id:a.id, name:a.name, kind:a.type, isCard:false}));
    state.cards.forEach(c=>opts.push({id:'card:'+c.id, name:c.name, kind:'card', isCard:true}));
    /* 2.0.37: account vs card is always clear here — headings
       plus a lamp (green account / yellow card), whatever the
       badge/dot preference is */
    const optBtn = o => `
      <button type="button" class="cs-opt-btn ${transAdvFilter.accountId===o.id?'selected':''}" onclick="selectTransFilterAccount('${escJs(o.id)}','${escJs(o.name)}')">
        <i class="mh-filter-lamp ${o.isCard?'is-card':'is-acc'}" aria-label="${o.isCard?mhT('بطاقة','Card'):mhT('حساب','Account')}"></i>${mhLogoWrap(o.name, o.kind, o.isCard, 'mh-logo-sm', true)}<span class="mh-opt-name" data-xw-raw>${esc(o.name)}</span>${mhOptCheck(transAdvFilter.accountId===o.id)}
      </button>`;
    const accOpts = opts.filter(o=>!o.isCard), cardOpts = opts.filter(o=>o.isCard);
    const listHtml = `<div class="cs-opt-list">`
      + (accOpts.length ? `<div class="mh-filter-group-lbl">${mhT('الحسابات','Accounts')}</div>` + accOpts.map(optBtn).join('') : '')
      + (cardOpts.length ? `<div class="mh-filter-group-lbl">${mhT('البطاقات','Cards')}</div>` + cardOpts.map(optBtn).join('') : '')
      + `</div>`;
    showAppCustomForm('فلترة بالحساب', listHtml, null, true);
    return;
  }
  if(kind === 'cat'){
    // 2.2 Merged Main & Sub Category vertical 2-column picker
    _tempFilterMainCat = transAdvFilter.mainCat || '';
    const html = `
      <div class="mm-cat-split u-h-260px u-bd-1px-solid-var-line2 u-br-var-r u-ov-hidden">
        <div class="mm-cat-col u-bg-var-panel u-p-4px" id="fltMainCatCol"></div>
        <div class="mm-cat-col u-bg-var-surface u-p-4px" id="fltSubCatCol"></div>
      </div>
    `;
    showAppCustomForm('فلترة بالقسم الرئيسي والفرعي', html, null, true);
    renderFilterCatColumnsModal();
    return;
  }
  if(kind === 'type'){
    const opts = [
      { id:'income', name:'دخل' },
      { id:'expense', name:'مصروفات' },
      { id:'transfer', name:'تحويلات' }
    ];
    const listHtml = `<div class="cs-opt-list">` + opts.map(o=>`
      <button type="button" class="cs-opt-btn ${transAdvFilter.type===o.id?'selected':''}" onclick="selectTransFilterType('${o.id}')">
        ${mhTypeOptIcon(o.id)}<span class="mh-opt-name">${o.name}</span>${mhOptCheck(transAdvFilter.type===o.id)}
      </button>
    `).join('') + `</div>`;
    showAppCustomForm('فلترة بالنوع', listHtml, null, true);
  }
}

function selectTransFilterType(tp){
  transAdvFilter.type = tp || '';
  closeAppDialog();
  updateTransFilterGridUI();
  renderTransactionsScreen();
}

function selectTransFilterAccount(id, name){
  transAdvFilter.accountId = id;
  transAdvFilter.accountLabel = id ? name : '';
  closeAppDialog();
  updateTransFilterGridUI();
  renderTransactionsScreen();
}

function onTransactionsSearchInput(){
  const inp = document.getElementById('actSearch');
  const qVal = (inp?.value || '').trim();
  if(qVal && activeTransSubTab === 'monthly'){
    activeTransSubTab = 'daily';
  }
  if(activeReportCategoryFilter && qVal !== activeReportCategoryFilter.category){
    activeReportCategoryFilter = null;
  }
  state.prefs = state.prefs || {};
  state.prefs.savedSearch = qVal;
  persistStorageOnly().catch(err=>console.error('Mahfazti search preference save failed:',err));
  const clrBtn = document.getElementById('btnClearSearch');
  if(clrBtn) clrBtn.style.display = (qVal || hasAnyTransAdvFilter()) ? 'block' : 'none';
  renderTransactionsScreen();
}
function clearTransactionsSearch(){
  activeReportCategoryFilter = null;
  transAdvFilter = { dateFrom:'', dateTo:'', accountId:'', accountLabel:'', mainCat:'', subCat:'', amountFrom:'', amountTo:'', type:'' };
  const inp = document.getElementById('actSearch');
  if(inp) inp.value = '';
  /* 2.0.50: the visible search lives in the header row —
     clear and blur it too, or the text survives back. */
  document.querySelectorAll('#hdrTransControls .mh-top-search input,#trans .mh-top-search input')
    .forEach(i=>{ i.value = ''; i.blur(); });
  state.prefs = state.prefs || {};
  state.prefs.savedSearch = '';
  persistStorageOnly().catch(err=>console.error('Mahfazti search preference save failed:',err));
  const clrBtn = document.getElementById('btnClearSearch');
  if(clrBtn) clrBtn.style.display = 'none';
  updateTransFilterGridUI();
  renderTransactionsScreen();
}

function toggleItemActions(el, ev){
  if(ev && ev.target.closest('button')) return;
  const was = el.classList.contains('expanded');
  document.querySelectorAll('.tx-wrap.expanded, .listitem.expanded').forEach(x=>x.classList.remove('expanded'));
  if(!was) el.classList.add('expanded');
}

/* ---- Original app.js lines 1577-2194 ---- */
/* =========================================================
   #2.2 DIRECT-TAP DAILY TRANSACTIONS BUILDER
   (Tapping any transaction opens it directly in Edit Mode, where Copy & Delete live inside!)
   ========================================================= */
let activeTransSubTab = 'daily';

function switchTransSubTab(mode){
  if(mode === 'inc' || mode === 'exp'){
    activeReportTab = mode;
    /* 2.0.1 note 5: entering analysis via income/expense shows the
       chart and lights its header icon */
    if(typeof mainRepChartOpen !== 'undefined') mainRepChartOpen = true;
    go('analytics', document.querySelector('.nav[data-page="analytics"]'));
    switchReportTab(mode);
    return;
  }
  activeTransSubTab = (mode === 'monthly') ? 'monthly' : 'daily';
  document.getElementById('transTabDaily')?.classList.toggle('active', activeTransSubTab === 'daily' || activeTransSubTab === 'monthly');

  const dailyWrap = document.getElementById('transDailyMainWrap');
  if(dailyWrap) dailyWrap.style.display = 'block';

  renderTransactionsScreen();
  updateFabVisibility();
  updateTopTabTitle('trans');
}

function renderForecastMonthlyView(){
  const lang = state.prefs?.lang || 'ar';
  const isEn = (lang === 'en');
  const lbl = document.getElementById('fcMonthlyYearLabel');
  if(lbl) lbl.textContent = String(activeYear);
  let yrInc = 0, yrExp = 0;
  const monthRows = [];
  for(let mn = 12; mn >= 1; mn--){
    const ym = String(activeYear) + '-' + String(mn).padStart(2, '0');
    const mt = totals(ym);
    yrInc = round2(yrInc + mt.inc);
    yrExp = round2(yrExp + mt.exp);
    const mLabel = isEn ? monthNamesEn[mn-1] : monthNamesAr[mn-1];
    monthRows.push({ mn, ym, mLabel, inc: mt.inc, exp: mt.exp, net: mt.net });
  }
  const yrNet = dispNet(yrInc, yrExp); /* 2.0.68 displayed net */
  /* 2.0.68: month rows display-allocated per column; row net is
     displayed income minus displayed expenses, so every column
     sums to its displayed year total. */
  const _dInc = dispAlloc(monthRows.map(r=>r.inc), yrInc);
  const _dExp = dispAlloc(monthRows.map(r=>r.exp), yrExp);
  monthRows.forEach((r,i)=>{ r.dInc=_dInc[i]; r.dExp=_dExp[i]; r.dNet=round2(r.dInc-r.dExp); });
  const incEl = document.getElementById('fcMonthIncHero');
  const expEl = document.getElementById('fcMonthExpHero');
  const netEl = document.getElementById('fcMonthNetHero');
  if(incEl){ incEl.textContent = maskable(fmtNum(yrInc)); incEl.className = amtCls(yrInc,'blue'); }
  if(expEl){ expEl.textContent = maskable(fmtNum(yrExp)); expEl.className = amtCls(yrExp,'red'); }
  if(netEl){
    netEl.textContent = maskable(fmtNum(yrNet));
    netEl.className = signCls(yrNet);
  }
  const headHtml = `
    <div class="mm-monthly-head">
      <div>${isEn ? 'Month' : 'الشهر'}</div>
      <div class="num">${isEn ? 'Income' : 'الدخل'}</div>
      <div class="num">${isEn ? 'Expenses' : 'المصروفات'}</div>
      <div class="num">${isEn ? 'Net' : 'الصافي'}</div>
    </div>
  `;
  const feed = document.getElementById('fcMonthlyFeed');
  if(feed){
    feed.innerHTML = `<div class="day-group">` + headHtml + monthRows.map(r => `
      <div class="mm-month-row ${r.mn === activeMonth ? 'cur-month' : ''}" onclick="selectMonthFromForecastTab(${activeYear}, ${r.mn})">
        <div><b>${esc(r.mLabel)}</b></div>
        <div class="num ${amtCls(r.dInc,'blue')}">${maskable(fmtNum(r.dInc))}</div>
        <div class="num ${amtCls(r.dExp,'red')}">${maskable(fmtNum(r.dExp))}</div>
        <div class="num ${signCls(r.dNet)}">${maskable(fmtNum(r.dNet))}</div>
      </div>
    `).join('') + `</div>`;
  }
}

function selectMonthFromForecastTab(yr, mn){
  activeYear = yr;
  activeMonth = mn;
  homePeriodMode = 'monthly';
  go('trans', document.querySelector('.nav[data-page="trans"]'));
  switchTransSubTab('daily');
}

function syncTransPeriodArrowLabels(){
  const yearly = (activeTransSubTab === 'monthly' || homePeriodMode === 'yearly');
  const arrows = document.querySelectorAll('#transNavStepper .step-arrow');
  if(arrows[0]) arrows[0].setAttribute('aria-label', yearly ? 'السنة السابقة' : 'الشهر السابق');
  if(arrows[1]) arrows[1].setAttribute('aria-label', yearly ? 'السنة التالية' : 'الشهر التالي');
}
function shiftTransPeriod(delta){
  if(activeTransSubTab === 'monthly'){
    activeYear += delta;
    renderAll();
  } else {
    shiftActiveMonth(delta);
  }
}

function openTransPeriodPicker(){
  openHomePeriodPicker();
}

function selectMonthFromMonthlyTab(yr, mn){
  activeYear = yr;
  activeMonth = mn;
  homePeriodMode = 'monthly';
  switchTransSubTab('daily');
  renderAll();
}

/* newest first by full date and time. Records without a time go to the end of their day (no time is invented). */
function txTimeKey(it){
  const t = String((it && it.time) || '');
  if(!/^\d{2}:\d{2}/.test(t)) return '';
  return t.length >= 8 ? t.slice(0,8) : t.slice(0,5) + ':00';
}
function compareTxNewestFirst(a, b){
  const dc = String(b.date||'').localeCompare(String(a.date||''));
  if(dc !== 0) return dc;
  const tc = txTimeKey(b).localeCompare(txTimeKey(a));
  if(tc !== 0) return tc;
  return (b._order || 0) - (a._order || 0);
}
function getItemTimestampOrder(it, idx){
  if(it.createdAt) return Number(it.createdAt)||0;
  const m = String(it.id||'').match(/(\d{10,15})/);
  if(m) return Number(m[1]);
  return idx;
}

function txMatchesAccount(it, targetAccId){
  if(!targetAccId) return true;
  if(targetAccId.startsWith('card:')){
    const cid = targetAccId.replace('card:','');
    const opId = String(it.source||'').replace('card-purchase:','');
    const op = (state.cardOps||[]).find(o=>String(o.id)===opId);
    if(op && String(op.cardId) === cid) return true;
    const card = (state.cards||[]).find(c=>String(c.id)===cid);
    if(card){
      const cLbl = String(card.name||'').trim().toLowerCase();
      if(cLbl && String(it.accountLabel||'').trim().toLowerCase() === cLbl) return true;
    }
    return false;
  }
  const sid = String(targetAccId);
  if(String(it.accountId||'') === sid || String(it.toAccountId||'') === sid) return true;

  const targetAcc = (state.accounts||[]).find(a=>String(a.id) === sid);
  if(targetAcc){
    const lbl = String(it.accountLabel||'').trim().toLowerCase();
    if(lbl && lbl === String(targetAcc.name||'').trim().toLowerCase()) return true;

    // If this is a Cash account, include legacy/imported transactions that resolve to Cash!
    const isCashTarget = targetAcc.type === 'cash' || String(targetAcc.name||'').trim().toLowerCase() === 'cash' || String(targetAcc.name||'').trim() === 'كاش';
    if(isCashTarget && !isCardPurchaseTx(it)){
      const rawId = String(it.accountId||'').trim();
      const hasValidOtherAcc = rawId && state.accounts.some(a=>a.id === rawId);
      if(!rawId || rawId.toLowerCase().includes('cash') || !hasValidOtherAcc){
        return true;
      }
    }
  }
  return false;
}

function resolveAccountDisplayLabel(it, isEn){
  if(it._kind === 'ledger'){
    return it.accountLabel || '';
  }
  const accObj = state.accounts.find(a=>a.id === it.accountId);
  if(accObj && accObj.name) return accObj.name;
  if(it.accountLabel) return it.accountLabel;
  if(isCardPurchaseTx(it)){
    const opId = String(it.source||'').replace('card-purchase:','');
    const op = state.cardOps.find(o=>o.id===opId);
    const card = op ? state.cards.find(c=>c.id===op.cardId) : null;
    return card ? card.name : (isEn ? 'Credit Card' : 'بطاقة ائتمان');
  }
  if(it.accountId && String(it.accountId).toLowerCase().includes('cash')){
    return isEn ? 'Cash' : 'كاش';
  }
  const cashAcc = state.accounts.find(a=>a.type==='cash');
  if(cashAcc) return cashAcc.name;
  return isEn ? 'Cash' : 'كاش';
}

function buildDailyGroupedFeedHtml(itemsList, emptyMsg){
  itemsList = (Array.isArray(itemsList) ? itemsList : []).filter(item => item && !item.deletedAt);
  const isEn = (state.prefs?.lang === 'en');
  if(!itemsList || !itemsList.length){
    return `<div class="panel"><div class="empty">${emptyMsg || (isEn ? 'No transactions found.' : 'لا توجد معاملات مسجلة.')}</div></div>`;
  }
  /* 2.0.0 note 2: same day, newest first (time, then created order) */
  itemsList = itemsList.slice()
    .map((it, idx)=> (it._order === undefined || it._order === null)
      ? Object.assign({}, it, { _order: getItemTimestampOrder(it, idx) }) : it)
    .sort(compareTxNewestFirst);
  const byDay = Object.create(null); /* keyed by date string from data */
  for(const it of itemsList){
    const dStr = String(it.date||'').slice(0,10);
    if(!byDay[dStr]) byDay[dStr] = [];
    byDay[dStr].push(it);
  }
  let html = '';
  const _allDates = Object.keys(byDay);
  let _dayIdx = 0;
  for(const [dStr, items] of Object.entries(byDay)){ _dayIdx++;
    const dtObj = new Date(dStr + 'T12:00:00');
    const dayNum = dStr.slice(8,10);
    const monNum = dStr.slice(5,7);
    const yrNum = dStr.slice(0,4);
    const dayName = !isNaN(dtObj) ? (isEn ? dayNamesEn[dtObj.getDay()] : dayNamesAr[dtObj.getDay()]) : '';
    /* 1.10.0 note 8: LTR direction reads day first, then the date
       (direction is the user's appDir choice, not the language) */
    const _ltrDir = (typeof xwAppDirOf === 'function') ? xwAppDirOf() === 'ltr' : isEn;
    /* separate spans: one mixed string reorders under bidi and the
       day ended up after the date visually in LTR */
    const _daySpan = `<span class="mh-day-name">${dayName}</span>`;
    const _dateSpan = `<span dir="ltr">${dayNum}-${monNum}-${yrNum}</span>`;
    const formattedDayHeader = _ltrDir
      ? `${_daySpan}<span aria-hidden="true">|</span>${_dateSpan}`
      : `${_dateSpan}<span aria-hidden="true">|</span>${_daySpan}`;

    let dayInc = 0, dayExp = 0;
    for(const it of items){
      const baseValue=typeof transactionBaseAmount==='function'?transactionBaseAmount(it):(Number(it.amount)||0);
      if(isCardRefundTx(it)) dayExp -= baseValue;
      else if(it.type === 'income') dayInc += baseValue;
      else if(isActualExpenseTx(it) || isCardPurchaseTx(it)) dayExp += baseValue;
    }

    const baseValueOf = (x)=> typeof transactionBaseAmount==='function'
      ? transactionBaseAmount(x) : (Number(x.amount)||0);
    const rowData = items.map(it=>{
      const accName = resolveAccountDisplayLabel(it, isEn);
      const _isMz = document.documentElement.dataset.theme === 'mizan';
      const isCardPayRow = String(it.source||'') === 'card-payment' || String(it.type||'') === 'credit_payment';
      let amtClass = amtCls(Math.abs(Number(it.amount)||0), it.type==='income' ? 'blue' : ((it.type==='transfer' || isCardPayRow) ? 'mint' : 'red'), true); /* card payment is a transfer, not an expense. card purchases use the unified expense red everywhere. */
      if(_isMz && (it.type==='transfer' || isCardPayRow)) amtClass += ' xw-amt-plain';
      let amtPrefix = it.type==='income' ? '+' : ((it.type==='transfer' || isCardPayRow) ? '⇄ ' : '−'); /* /209: minus on expenses in every theme; card payment shows as transfer */

      let rawTitle = String(it.title || it.note || '').trim();
      rawTitle = rawTitle.replace(/^شراء بالبطاقة\s*-\s*/,'');
      const catClean = String(it.category||'').trim();
      const subClean = String(it.subCategory||'').trim();
      const isDupTitle = !rawTitle ||
                         rawTitle.toLowerCase() === catClean.toLowerCase() ||
                         rawTitle.toLowerCase() === subClean.toLowerCase() ||
                         rawTitle.toLowerCase() === accName.toLowerCase();
      let instBadge = '';
      if(it.repeatIndex && it.repeatTotal && Number(it.repeatTotal) > 1){
        instBadge = `(${it.repeatIndex}/${it.repeatTotal})`;
      } else if(it.installmentIndex && it.installmentTotal && Number(it.installmentTotal) > 1){
        instBadge = `(${it.installmentIndex}/${it.installmentTotal})`;
      } else {
        const ratioM = String(it.title||it.note||it.description||'').match(/\((\d{1,2}\/\d{1,2})\)/);
        if(ratioM){
          instBadge = `(${ratioM[1]})`;
        } else if(it.source && String(it.source).startsWith('card-purchase:')){
          const opId = String(it.source).replace('card-purchase:','');
          const op = (state.cardOps||[]).find(o=>String(o.id)===opId);
          if(op && Number(op.months) > 1){
            const startYM = String(op.firstMonth || op.date || '').slice(0,7);
            const curYM = String(it.date || '').slice(0,7);
            let idxM = 1;
            if(startYM.length === 7 && curYM.length === 7){
              const [sy, sm] = startYM.split('-').map(Number);
              const [cy, cm] = curYM.split('-').map(Number);
              idxM = Math.max(1, Math.min(Number(op.months), (cy - sy)*12 + (cm - sm) + 1));
            }
            instBadge = `(${idxM}/${op.months})`;
          }
        }
      }
      let cleanMemo = instBadge ? rawTitle.replace(instBadge, '').trim() : rawTitle;
      if((it.source === 'card-payment' || it.type === 'credit_payment') && cleanMemo){
        const pm = cleanMemo.match(/سداد(?:\s+قسط)?\s+بطاقة\s*\(([^)]+)\)/);
        if(pm && pm[1]) cleanMemo = pm[1].trim();
      }
      const memoLine = isDupTitle ? '' : xwAppTitleLabel(cleanMemo);
      /* 2.0.61: description stays stored/searchable/editable but is not rendered in the log row (owner decision). */
      const itemKind = it._kind || 'tx';
      const itemCurrency=String(it.currency||state.accounts.find(a=>String(a.id)===String(it.accountId))?.currency||'EGP').toUpperCase();

      // 2.2 Direct tap on row opens openEditAnyItem directly!
      let catLabel = it.category || (isEn ? 'Other' : 'أخرى');
      /* 2.0.0 note 1: account logo + حساب/بطاقة badge (or dot);
         transfers show both sides. Stored names are unchanged. */
      const _fromSide = mhResolveSide(it.accountId, accName) ||
        { name: accName, kind: isCardPurchaseTx(it) ? 'card' : 'bank',
          isCard: isCardPurchaseTx(it) || (state.cards||[]).some(c=>String(c.name||'')===String(accName||'')) };
      let accHtml = mhAccChipHtml(_fromSide.name, _fromSide.kind, _fromSide.isCard);
      let _toSide = null;
      if(it.type === 'transfer'){
        catLabel = isEn ? 'Transfer' : 'تحويل';
        _toSide = mhResolveSide(it.toAccountId, it.toAccountLabel);
        if(_toSide) accHtml += `<span class="mh-trn-arrow" aria-hidden="true">${mhTrnArrow()}</span>` +
          mhAccChipHtml(_toSide.name, _toSide.kind, _toSide.isCard);
      }
      if(isCardPayRow){
        catLabel = isEn ? 'Transfer' : 'تحويل';
        const _op = (state.cardOps||[]).find(o=>String(o.id)===String(it.linkedCardOpId));
        const _card = _op ? (state.cards||[]).find(c=>String(c.id)===String(_op.cardId)) : null;
        const _tm = String(it.title||'').match(/سداد(?:\s+قسط)?\s+بطاقة\s*\(([^)]+)\)/);
        const _lbl = String(it.accountLabel||'').trim();
        const _toName = (_card && _card.name) || (_tm && _tm[1].trim()) || ((_lbl && _lbl.toLowerCase()!==String(accName).toLowerCase()) ? _lbl : '') || String(it.title||'').trim() || (isEn?'Card':'بطاقة');
        _toSide = mhResolveSide(_card && _card.id, _toName) ||
          { name: _toName, kind:'card', isCard:true };
        accHtml += `<span class="mh-trn-arrow" aria-hidden="true">${mhTrnArrow()}</span>` +
          mhAccChipHtml(_toSide.name, _toSide.kind, true);
      }
      catLabel = xwAppCatLabel(catLabel);
      const txIco = (it.type==='transfer' || isCardPayRow) ? '⇄' : ((typeof mhCatIcon==='function' && mhCatIcon(it.category)) || (it.type==='income' ? '↓' : '↑')); /* 1.6.0 note 10 */
      const txIcoCls = it.type==='income' ? 'inc' : ((it.type==='transfer' || isCardPayRow) ? 'trn' : 'exp');
      return { it, catLabel, instBadge, sub: it.subCategory ? xwAppCatLabel(it.subCategory) : '',
        memo: (memoLine && !it.subCategory && !isCardPayRow) ? memoLine : '',
        accHtml, fromSide:_fromSide, toSide:_toSide, amtClass, amtPrefix,
        amtTxt: maskable(amtPrefix + fmt(Math.abs(Number(it.amount)||0))) +
          (itemCurrency==='EGP' ? '' : ' ' + esc(itemCurrency)),
        amtAbs: Math.abs(Number(it.amount)||0), baseAmt: baseValueOf(it),
        txIco, txIcoCls, isCardPayRow, itemKind,
        isTransfer: it.type==='transfer' || isCardPayRow };
    });
    const rowsHtml = mhLogRowsHtml(rowData, { dStr, dayName, dayNum, monNum, yrNum,
      dayInc, dayExp, formattedDayHeader, isEn, allDates:_allDates, isFirstDay:_dayIdx===1 });
    if(rowsHtml !== null){ html += rowsHtml; continue; }

    html += `
      <div class="day-group">
        <div class="day-head">
          <span class="mh-date-chip" dir="ltr">${formattedDayHeader}</span>
          <span class="mh-day-pill inc ${amtCls(dayInc,'blue',true)} day-inc ${dispVal(dayInc,true)===0?'is-zero':''}">${maskable(fmt(dayInc))}</span>
          <span class="mh-day-pill exp ${amtCls(dayExp,'red',true)} day-exp ${dispVal(dayExp,true)===0?'is-zero':''}">${maskable(fmt(dayExp))}</span>
        </div>
        ${rowsHtml}
      </div>
    `;
  }
  return html;
}

function renderTransactionsScreen(){
  const lang = state.prefs?.lang || 'ar';
  const isEn = lang === 'en';
  const m = selected();

  document.getElementById('transTabDaily')?.classList.toggle('active', activeTransSubTab === 'daily');
  document.getElementById('transTabMonthly')?.classList.toggle('active', activeTransSubTab === 'monthly');
  document.getElementById('xwTabDaily')?.classList.toggle('active', activeTransSubTab !== 'monthly');
  document.getElementById('xwTabNet')?.classList.toggle('active', activeTransSubTab === 'monthly');

  const searchInputEl = document.getElementById('actSearch');
  if(searchInputEl && !searchInputEl.value && state.prefs?.savedSearch){
    searchInputEl.value = state.prefs.savedSearch;
    const box = document.getElementById('mmSearchBox');
    const btn = document.getElementById('btnToggleSearch');
    if(box) box.style.display = 'block';
    if(btn) btn.classList.add('active');
  }
  const rawQ = (searchInputEl?.value||'').trim();
  const q = rawQ.toLowerCase();
  const hasAdv = hasAnyTransAdvFilter();
  const clrBtn = document.getElementById('btnClearSearch');
  if(clrBtn) clrBtn.style.display = (rawQ || hasAdv) ? 'block' : 'none';
  updateTransFilterGridUI();
  const accFilter = transAdvFilter.accountId || '';

  const feed = document.getElementById('dailyTransactionsFeed');

  // === MONTHLY SUMMARY TAB ===
  if(activeTransSubTab === 'monthly'){
    document.getElementById('homePeriodLabel').textContent = String(activeYear);
    syncTransPeriodArrowLabels();
    let yrInc = 0, yrExp = 0;
    const monthRows = [];
    for(let mn = 12; mn >= 1; mn--){
      const ym = String(activeYear) + '-' + String(mn).padStart(2, '0');
      const mt = totals(ym);
      yrInc = round2(yrInc + mt.inc);
      yrExp = round2(yrExp + mt.exp);
      const mLabel = isEn ? monthNamesEn[mn-1] : monthNamesAr[mn-1];
      monthRows.push({ mn, ym, mLabel, inc: mt.inc, exp: mt.exp, net: mt.net });
    }
    const yrNet = dispNet(yrInc, yrExp); /* 2.0.68 displayed net */
    const _dInc = dispAlloc(monthRows.map(r=>r.inc), yrInc);
    const _dExp = dispAlloc(monthRows.map(r=>r.exp), yrExp);
    monthRows.forEach((r,i)=>{ r.dInc=_dInc[i]; r.dExp=_dExp[i]; r.dNet=round2(r.dInc-r.dExp); });
    const yrIncEl = document.getElementById('incomeHero');
    yrIncEl.textContent = maskable(fmtSum(yrInc)); yrIncEl.className = amtCls(yrInc,'blue');
    const yrExpEl = document.getElementById('expenseHero');
    yrExpEl.textContent = maskable(fmtSum(yrExp)); yrExpEl.className = amtCls(yrExp,'red');
    setNetPeriodLabel('remainingLbl','yearly');
    const remEl = document.getElementById('remaining');
    remEl.textContent = maskable(fmtSum(yrNet));
    remEl.className = signCls(yrNet);

    const headHtml = `
      <div class="mm-monthly-head">
        <div>${isEn ? 'Month' : 'الشهر'}</div>
        <div class="num">${isEn ? 'Income' : 'الدخل'}</div>
        <div class="num">${isEn ? 'Expenses' : 'المصروفات'}</div>
        <div class="num">${isEn ? 'Net' : 'الصافي'}</div>
      </div>
    `;

    feed.innerHTML = `<div class="day-group">` + headHtml + monthRows.map(r => `
      <div class="mm-month-row ${r.mn === activeMonth ? 'cur-month' : ''}" onclick="selectMonthFromMonthlyTab(${activeYear}, ${r.mn})">
        <div><b>${esc(r.mLabel)}</b></div>
        <div class="num ${amtCls(r.dInc,'blue')}">${maskable(fmtNum(r.dInc))}</div>
        <div class="num ${amtCls(r.dExp,'red')}">${maskable(fmtNum(r.dExp))}</div>
        <div class="num ${signCls(r.dNet)}">${maskable(fmtNum(r.dNet))}</div>
      </div>
    `).join('') + `</div>`;
    return;
  }

  // === DAILY TRANSACTIONS TAB ===
  const isHomeYearly = (homePeriodMode === 'yearly');
  const yStrHome = String(activeYear);
  const t = isHomeYearly ? totalsForYear(activeYear) : totals(m);
  document.getElementById('homePeriodLabel').textContent = isHomeYearly
    ? (yStrHome)
    : (isEn ? `${monthNamesEn[activeMonth-1]} ${activeYear}` : formatYMArabic(m));
  syncTransPeriodArrowLabels();

  const useGlobalDateRange = !!(transAdvFilter.dateFrom || transAdvFilter.dateTo || q); /* 2.0.71: log search is global, all months */
  const rawTxSource = useGlobalDateRange
    ? (state.transactions||[])
    : (isHomeYearly ? (state.transactions||[]).filter(tx=>String(tx.date||'').startsWith(yStrHome)) : monthTx(m));
  const rawLedSource = useGlobalDateRange
    ? (state.ledger||[])
    : (isHomeYearly ? (state.ledger||[]).filter(l=>String(l.date||'').startsWith(yStrHome)) : (state.ledger||[]).filter(l=>monthKey(l.date)===m));
  const txList = rawTxSource.map((x, idx)=>({...x, _kind:'tx', _order: getItemTimestampOrder(x, idx)}));
  const ledList = rawLedSource.map((l, idx)=>{
    const fromA = transferPartyName(l.from, isEn?'Cash':'كاش');
    const toA = transferPartyName(l.to, isEn?'Cash':'كاش');
    const feeTxt = (Number(l.fee)||0) > 0 ? ` (${isEn?'Fee':'رسوم'}: ${fmt(l.fee)})` : '';
    return {
      id: l.id,
      type: l.type,
      category: l.type==='transfer' ? (isEn?'Transfer':'تحويل') : (isEn?'Adjustment':'تسوية'),
      subCategory: '',
      title: (l.note && l.note !== 'تحويل بين الحسابات') ? l.note : '',
      note: l.note || '',
      description: l.description || '',
      accountLabel: (l.type==='transfer' ? `${fromA} → ${toA}` : fromA) + feeTxt,
      accountId: l.from,
      toAccountId: l.to,
      amount: l.type==='transfer' ? Number(l.amount)||0 : Number(l.delta??l.amount)||0,
      fee: Number(l.fee)||0,
      date: l.date,
      _kind: 'ledger',
      _order: getItemTimestampOrder(l, 100000 + idx)
    };
  });

  let combined = [...txList, ...ledList].filter(it=>{
    if(accFilter && !txMatchesAccount(it, accFilter)) return false;
    const dSlice = String(it.date||'').slice(0,10);
    if(transAdvFilter.dateFrom && dSlice < transAdvFilter.dateFrom) return false;
    if(transAdvFilter.dateTo && dSlice > transAdvFilter.dateTo) return false;
    if(transAdvFilter.mainCat && String(it.category||'').trim() !== transAdvFilter.mainCat) return false;
    if(transAdvFilter.subCat && String(it.subCategory||'').trim() !== transAdvFilter.subCat) return false;
    if(transAdvFilter.type){
      if(transAdvFilter.type === 'income' && it.type !== 'income') return false;
      if(transAdvFilter.type === 'expense' && !isActualExpenseTx(it)) return false;
      if(transAdvFilter.type === 'transfer' && it.type !== 'transfer') return false;
    }
    if(transAdvFilter.amountFrom || transAdvFilter.amountTo){
      const itemAmt = Math.abs(Number(it.amount)||0);
      const hasF = transAdvFilter.amountFrom !== '' && Number.isFinite(Number(transAdvFilter.amountFrom));
      const hasT = transAdvFilter.amountTo !== '' && Number.isFinite(Number(transAdvFilter.amountTo));
      if(hasF && !hasT){
        // Exact match when only "من مبلغ" is entered (450 matches 450 ONLY, never 4500!)
        if(Math.abs(itemAmt - Number(transAdvFilter.amountFrom)) > 0.009) return false;
      } else if(!hasF && hasT){
        if(Math.abs(itemAmt - Number(transAdvFilter.amountTo)) > 0.009) return false;
      } else if(hasF && hasT){
        const minA = Math.min(Number(transAdvFilter.amountFrom), Number(transAdvFilter.amountTo));
        const maxA = Math.max(Number(transAdvFilter.amountFrom), Number(transAdvFilter.amountTo));
        if(itemAmt < minA - 0.009 || itemAmt > maxA + 0.009) return false;
      }
    }
    if(q){
      const isPureNum = /^\d+(\.\d+)?$/.test(q);
      const itemAmt = Math.abs(Number(it.amount)||0);
      const exactNumMatch = isPureNum && Math.abs(itemAmt - Number(q)) < 0.009;
      const accDisp = resolveAccountDisplayLabel(it, isEn).toLowerCase();
      const hay = [
        it.title,
        it.note,
        it.description,
        it.category,
        it.subCategory,
        accDisp
      ].map(s=>String(s||'').toLowerCase()).join(' ');
      if(!exactNumMatch && !hay.includes(q)) return false;
    }
    return true;
  }).sort(compareTxNewestFirst);

  // Update summary boxes dynamically when search/filter is active
  setNetPeriodLabel('remainingLbl', (q||accFilter||hasAdv) ? 'period' : (isHomeYearly ? 'yearly' : 'monthly'));
  if(q || accFilter || hasAdv){
    const fInc = round2(combined.filter(x=>!x.deletedAt&&x.type==='income'&&!isCardRefundTx(x)).reduce((s,x)=>s+(typeof transactionBaseAmount==='function'?transactionBaseAmount(x):(Number(x.amount)||0)),0));
    const fExp = round2(combined.filter(x=>!x.deletedAt).reduce((s,x)=>s+(isCardRefundTx(x)?-1:(isActualExpenseTx(x)?1:0))*(typeof transactionBaseAmount==='function'?transactionBaseAmount(x):(Number(x.amount)||0)),0));
    const fNet = dispNet(fInc, fExp); /* 2.0.68 */
    const fIncEl = document.getElementById('incomeHero');
    fIncEl.textContent = maskable(fmtSum(fInc)); fIncEl.className = amtCls(fInc,'blue');
    const fExpEl = document.getElementById('expenseHero');
    fExpEl.textContent = maskable(fmtSum(fExp)); fExpEl.className = amtCls(fExp,'red');
    const remEl = document.getElementById('remaining');
    remEl.textContent = maskable(fmtSum(fNet));
    remEl.className = signCls(fNet);
  } else {
    const tIncEl = document.getElementById('incomeHero');
    tIncEl.textContent = maskable(fmtSum(t.inc)); tIncEl.className = amtCls(t.inc,'blue');
    const tExpEl = document.getElementById('expenseHero');
    tExpEl.textContent = maskable(fmtSum(t.exp)); tExpEl.className = amtCls(t.exp,'red');
    const remEl = document.getElementById('remaining');
    const _dNet = dispNet(t.inc, t.exp); /* 2.0.68 */
    remEl.textContent = maskable(fmtSum(_dNet));
    remEl.className = signCls(_dNet);
  }

  const emptyMsg = isEn ? 'No transactions in this period.<br>Tap <b>+</b> to add one.' : `لا توجد معاملات مطابقة في ${formatYMArabic(m)}.`;
  feed.innerHTML = buildDailyGroupedFeedHtml(combined, emptyMsg);
  alignTransactionAmountColumns(feed);
}

/* 2.2 Copy & Delete Actions Directly Inside Quick Edit Modal */
function copyCurrentQuickModalItem(){
  if(!qmState.editId) return;
  duplicateItemToday(qmState.editId, qmState.editKind || 'tx');
  closeQuickModal();
}
function deleteCurrentQuickModalItem(){
  if(!qmState.editId) return;
  const id = qmState.editId;
  const kind = qmState.editKind || 'tx';
  _txReturnKeep = true; /* confirm dialog next; restore after it */
  closeQuickModal();
  deleteAnyItem(id, kind);
}

function duplicateItemToday(id, kind){
  const nowTs = Date.now();
  if(kind === 'ledger'){
    const origL = state.ledger.find(x=>String(x.id)===String(id));
    if(!origL) return;
    const copyDate=today();
    const fromCurrency=String(origL.fromCurrency||origL.currency||accountCurrency(origL.from)||'EGP').toUpperCase();
    const toCurrency=String(origL.toCurrency||accountCurrency(origL.to)||origL.currency||'EGP').toUpperCase();
    const fromAmount=Number(origL.fromAmount??origL.amount)||0;
    const fromRate=getCurrencyRateToBase(fromCurrency,copyDate);
    const toRate=getCurrencyRateToBase(toCurrency,copyDate);
    const toAmount=convertCurrencyAmount(fromAmount,fromCurrency,toCurrency,copyDate,fromRate,toRate);
    const copiedLedger={
      ...origL,
      id:uid('ledger'),
      date:copyDate,
      amount:fromAmount,fromAmount,toAmount,fromCurrency,toCurrency,
      currency:fromCurrency,fromExchangeRateAtCreation:fromRate,toExchangeRateAtCreation:toRate,
      exchangeRateAtCreation:fromRate,
      fee:origL.fee||0,
      feeTransactionId:null,
      createdAt:nowTs
    };
    const originalFeeTx=(state.transactions||[]).find(t=>!t.deletedAt&&(String(t.id)===String(origL.feeTransactionId||'')||String(t.linkedTransferLedgerId||'')===String(origL.id)));
    // A linked fee is already a separate expense. Do not also copy a legacy ledger fee.
    if(originalFeeTx)copiedLedger.fee=0;
    state.ledger.push(copiedLedger);
    if(originalFeeTx){
      const feeCurrency=String(originalFeeTx.currency||fromCurrency).toUpperCase();
      const feeSnapshot=typeof transactionCurrencySnapshot==='function'?transactionCurrencySnapshot(Number(originalFeeTx.amount)||0,feeCurrency,copyDate):{};
      const copiedFeeTx={...originalFeeTx,...feeSnapshot,id:uid('tx-fee'),date:copyDate,accountId:origL.from,linkedTransferLedgerId:String(copiedLedger.id),createdAt:nowTs+1};
      state.transactions.push(copiedFeeTx);
      copiedLedger.feeTransactionId=copiedFeeTx.id;
    }
    persist();
    refreshSecondaryFeeds();
    toast('تم نسخ التحويل بتاريخ اليوم ✓');
    return;
  }
  const orig = state.transactions.find(x=>String(x.id)===String(id));
  if(!orig) return;
  if(orig.linkedCardOpId||orig.linkedCommitmentPaymentId||orig.linkedCardPaymentRecordId||orig.source==='card-payment'||orig.source==='commitment-payment'){
    toast(xwPick('لا تنسخ حركة سداد مرتبطة من سجل المعاملات؛ استخدم شاشة البطاقة أو الالتزام لتسجيل سداد جديد.','Do not copy a linked payment from the log; use the card or commitment screen to record a new payment.'));
    return;
  }

  if(isCardPurchaseTx(orig)){
    const oldOpId = String(orig.source||'').replace('card-purchase:','');
    const origOp = state.cardOps.find(o=>o.id===oldOpId);
    const newOpId = uid('op');
    const dToday = today();
    if(!origOp)return toast(xwPick('العملية الأصلية غير موجودة؛ لم يتم النسخ','The original operation is missing; nothing was copied'));
    const origCard=state.cards.find(c=>c.id===origOp.cardId);
    if(!origCard)return toast(xwPick('بطاقة العملية الأصلية غير موجودة؛ لم يتم النسخ','The original operation card is missing; nothing was copied'));
    const split=origOp?.type==='installment'&&cardPurchaseRows(origOp.id).some(isSplitInstallmentRow);
    const copiedCurrency=String(orig.currency||state.cards.find(c=>c.id===origOp?.cardId)?.currency||'EGP').toUpperCase();
    const copiedFx=typeof transactionCurrencySnapshot==='function'?transactionCurrencySnapshot(Number(split?origOp.amount:orig.amount)||0,copiedCurrency,dToday):{};
    {
      const _card = origCard;
      /* 2.0.81: a copied installment keeps its original rates, not
         the card's current terms. 2.0.85: guard on the exact debt
         the copy adds (amount + stored interest + stored fee, i.e.
         the original-rate total), because repricing from a derived
         rate can differ by rounding from the stored interest and
         let a copy slip past the limit or block one inside it. */
      const _need = origOp?.type==='installment'
        ? round2((Number(origOp.amount)||0)+(Number(origOp.interest)||0)+(Number(origOp.feeDue)||0))
        : (Number(orig.amount)||0);
      if(cardPurchaseExceedsLimit(_card, _need)){
        const avail=cardCurrentAvailable(_card);
        return toast(xwPick('المبلغ أكبر من المتاح في البطاقة ('+fmt(avail)+')','Amount exceeds the card available balance ('+fmt(avail)+')'),{immediate:true,cls:'mh-top-toast'});
      }
    }
    if(origOp){
      const card = state.cards.find(c=>c.id===origOp.cardId);
      const newOp = JSON.parse(JSON.stringify(origOp));
      newOp.id = newOpId;
      newOp.date = dToday;
      Object.assign(newOp,copiedFx);
      newOp.paid = 0;
      newOp.dueDate = card ? dueDateFor(card, dToday) : dToday;
      if(newOp.type === 'installment'){
        const pYM = dToday.slice(0,7);
        const months = Number(newOp.months)||12;
        const built = buildInstallmentSchedulesForCard(card, dToday, months, newOp.installment, newOp.feeDue||0, (Number(newOp.amount)||0)+(Number(newOp.interest)||0));
        newOp.purchaseMonth = pYM;
        newOp.feeMonth = built.feeYM;
        newOp.feePaid = 0;
        newOp.schedules = built.schedules;
      }
      state.cardOps.push(newOp);
    }
    if(split){const newOp=state.cardOps.find(o=>o.id===newOpId);const card=state.cards.find(c=>c.id===newOp.cardId);syncInstallmentTransactionRows(newOp,card,{...orig,...copiedFx,createdAt:nowTs});persist();refreshSecondaryFeeds();toast('تم نسخ عملية التقسيط بتاريخ اليوم ✓');return;}
    state.transactions.push({
      ...orig,
      ...copiedFx,
      id: 'card-purchase-' + newOpId,
      date: dToday,
      source: 'card-purchase:' + newOpId,
      createdAt: nowTs
    });
    persist();
    refreshSecondaryFeeds();
    toast('تم نسخ عملية البطاقة بتاريخ اليوم ✓');
    return;
  }

  const copyDate=today();
  const copyCurrency=String(orig.currency||state.accounts.find(a=>String(a.id)===String(orig.accountId))?.currency||'EGP').toUpperCase();
  const copiedFx=typeof transactionCurrencySnapshot==='function'?transactionCurrencySnapshot(Number(orig.amount)||0,copyCurrency,copyDate):{};
  /* 2.0.72: copying a card refund must apply its credit to the card
     again, with fresh parts — never copy the old cardCredits record
     without applying it. */
  let copiedExtra={};
  if(typeof isCardRefundTx==='function' && isCardRefundTx(orig)){
    const card=state.cards.find(c=>String(c.id)===String(orig.accountId));
    if(!card) return toast(xwPick('البطاقة الأصلية غير موجودة؛ لم يتم النسخ','The original card is missing; nothing was copied'));
    const credit=applyCardCredit(card.id, Number(orig.amount)||0);
    copiedExtra={cardCredits:[{cardId:card.id, parts:credit.parts}]};
  }
  state.transactions.push({
    ...orig,
    ...copiedFx,
    ...copiedExtra,
    id: uid('tx'),
    date: copyDate,
    createdAt: nowTs
  });
  persist();
  refreshSecondaryFeeds();
  toast('تم نسخ الحركة بتاريخ اليوم ✓');
}

function openEditAnyItem(id, kind){
  if(typeof mhCaptureTxReturnScroll === 'function') mhCaptureTxReturnScroll();
  if(kind === 'ledger'){
    const l = state.ledger.find(x=>String(x.id)===String(id));
    if(!l) return;
    openEditLedgerModal(l);
    return;
  }
  const t = state.transactions.find(x=>String(x.id)===String(id));
  if(!t) return;
  openEditQuickTx(t.id);
}

function findLinkedCommitmentPaymentForTransaction(txObj){
  if(!txObj)return null;
  const payments=state.commitmentPayments||[];
  if(txObj.linkedCommitmentPaymentId){
    return payments.find(p=>String(p.id)===String(txObj.linkedCommitmentPaymentId))||null;
  }
  if(txObj.source!=='commitment-payment')return null;
  const txDate=String(txObj.date||'');
  const txAccount=String(txObj.accountId||'');
  const txAccountCurrency=String(txObj.currency||'EGP').toUpperCase();
  const settledAmount=Number(txObj.settledAmount);
  const hasSettled=Number.isFinite(settledAmount)&&txObj.settledAmount!==null&&txObj.settledAmount!=='';
  const txAmount=Number(txObj.amount)||0;
  const candidates=payments.filter(p=>{
    if(String(p.date||'')!==txDate)return false;
    if(txAccount&&p.accountId&&String(p.accountId)!==txAccount)return false;
    if(hasSettled){
      if(Math.abs((Number(p.amount)||0)-settledAmount)>=0.01)return false;
      if(txObj.settledCurrency&&String(p.currency||'EGP').toUpperCase()!==String(txObj.settledCurrency).toUpperCase())return false;
      if(p.accountAmount!==undefined&&Math.abs((Number(p.accountAmount)||0)-txAmount)>=0.01)return false;
      if(p.accountCurrency&&String(p.accountCurrency).toUpperCase()!==txAccountCurrency)return false;
    }else if(p.accountAmount!==undefined){
      if(Math.abs((Number(p.accountAmount)||0)-txAmount)>=0.01)return false;
      if(p.accountCurrency&&String(p.accountCurrency).toUpperCase()!==txAccountCurrency)return false;
    }else if(Math.abs((Number(p.amount)||0)-txAmount)>=0.01){
      return false;
    }
    return true;
  });
  // Old records may lack a stable link ID. Only remove a payment when the match is unique.
  return candidates.length===1?candidates[0]:null;
}

function revertLinkedPaymentOnTxDelete(txObj){
  if(!txObj) return;
  const commitmentPayment=findLinkedCommitmentPaymentForTransaction(txObj);
  if(commitmentPayment){
    state.commitmentPayments=(state.commitmentPayments||[]).filter(p=>String(p.id)!==String(commitmentPayment.id));
  }
  if(txObj.linkedCardOpId){
    const op = (state.cardOps||[]).find(o=>String(o.id)===String(txObj.linkedCardOpId));
    const amt = Number(txObj.settledAmount??txObj.amount)||0;
    if(op && amt > 0){
      if(txObj.linkedCardPayKind === 'card_swipe'){
        op.paid = round2(Math.max(0, (Number(op.paid)||0) - amt));
      } else if(txObj.linkedCardPayKind === 'card_fee'){
        op.feePaid = round2(Math.max(0, (Number(op.feePaid)||0) - amt));
      } else if(txObj.linkedCardPayKind === 'card_inst'){
        const sc = (op.schedules||[]).find(s=>String(s.month) === String(txObj.linkedCardPayMonth));
        if(sc) sc.paid = round2(Math.max(0, (Number(sc.paid)||0) - amt));
      }
    }
    if(txObj.linkedCardPaymentRecordId){
      state.cardPayments = (state.cardPayments||[]).filter(p=>p.id !== txObj.linkedCardPaymentRecordId);
    }
  }
}

function archiveCardPurchaseDeletion(txObj, opObj){
  state.cancelledTransactions=Array.isArray(state.cancelledTransactions)?state.cancelledTransactions:[];
  const clone=value=>value?JSON.parse(JSON.stringify(value)):null;
  const tx=clone(txObj);
  if(!tx)return false;
  if(state.cancelledTransactions.some(x=>String(x.transaction?.id||x.id)===String(tx.id)))return false;
  state.cancelledTransactions.unshift({transaction:tx,related:{cardPurchaseOp:clone(opObj)},cancelledAt:new Date().toISOString(),archiveType:'card_purchase'});
  state.cancelledTransactions=state.cancelledTransactions.slice(0,500);
  if(typeof auditRecord==='function')auditRecord('حذف','معاملة',tx.id,tx,null);
  return true;
}

function deleteCardPurchaseGroup(opId){
  const op=(state.cardOps||[]).find(o=>String(o.id)===String(opId));
  const rows=cardPurchaseRows(opId);
  if(!op&&!rows.length)throw new Error('عملية البطاقة غير موجودة');
  if(op&&cardOperationHasPayments(op))throw new Error('ألغِ سجلات السداد المرتبطة أولاً');
  if((state.transactions||[]).some(x=>!x.deletedAt&&String(x.linkedCardOpId||'')===String(opId)&&Number(x.settledAmount??x.amount)>0))throw new Error('ألغِ سجلات السداد المرتبطة أولاً');
  for(const row of rows)archiveCardPurchaseDeletion(row,op);
  state.transactions=state.transactions.filter(t=>String(t.source||'')!=='card-purchase:'+String(opId));
  state.cardOps=state.cardOps.filter(o=>String(o.id)!==String(opId));
}
function deleteAnyItem(id,kind){
  if(kind==='ledger'){
    if(!state.ledger.some(x=>String(x.id)===String(id)))return;
    showAppConfirm('حذف التحويل','سيتم حذف التحويل ورسومه المرتبطة مع الاحتفاظ بنقطة استعادة. هل تريد المتابعة؟',async()=>{
      const ok=await withUndoableDeletion('قبل حذف التحويل',()=>{
        const ledger=state.ledger.find(x=>String(x.id)===String(id));
        if(!ledger)throw new Error('التحويل غير موجود');
        const fees=(state.transactions||[]).filter(t=>String(t.id)===String(ledger.feeTransactionId||'')||String(t.linkedTransferLedgerId||'')===String(ledger.id));
        for(const feeTx of fees){
          state.cancelledTransactions=Array.isArray(state.cancelledTransactions)?state.cancelledTransactions:[];
          state.cancelledTransactions.unshift({transaction:JSON.parse(JSON.stringify(feeTx)),related:{transferLedgerId:String(ledger.id)},cancelledAt:new Date().toISOString(),archiveType:'transfer_fee'});
          if(typeof auditRecord==='function')auditRecord('حذف','معاملة',feeTx.id,feeTx,null);
        }
        state.cancelledTransactions=(state.cancelledTransactions||[]).slice(0,500);
        state.transactions=state.transactions.filter(t=>!fees.includes(t));
        revertCardMovement(ledger);state.ledger=state.ledger.filter(x=>String(x.id)!==String(id));
        if(typeof auditRecord==='function')auditRecord('حذف','حركة حساب',ledger.id,ledger,null);
      },'تم حذف التحويل ورسومه ✓');
      if(ok)refreshSecondaryFeeds();
    },true);
    return;
  }
  const t=state.transactions.find(x=>String(x.id)===String(id));
  if(t&&isCardPurchaseTx(t)&&String(t.source||'').startsWith('card-purchase:')){
    const opId=String(t.source).slice('card-purchase:'.length);
    showAppConfirm('حذف عملية البطاقة','سيتم حذف العملية وجميع أقساطها ورسومها المرتبطة مع نسخة استعادة. هل تريد المتابعة؟',async()=>{
      const ok=await withUndoableDeletion('قبل حذف عملية البطاقة',()=>deleteCardPurchaseGroup(opId),'تم حذف العملية وجميع أقساطها ✓');if(ok)refreshSecondaryFeeds();
    },true);return;
  }
  deleteTransaction(id);
}
function deleteTransaction(id){
  showAppConfirm('إلغاء الحركة','سيتم إلغاء تأثير الحركة على الأرصدة مع الاحتفاظ بسجل الاستعادة. هل تريد المتابعة؟',async()=>{
    const txObj=state.transactions.find(x=>String(x.id)===String(id));if(!txObj)return;
    if(txObj.source==='card-payment'||txObj.source==='commitment-payment'||txObj.linkedCardPaymentRecordId||txObj.linkedCommitmentPaymentId){await cancelAndDeleteLinkedPaymentTx(txObj.id);refreshSecondaryFeeds();return;}
    const ok=await withUndoableDeletion('قبل حذف معاملة',()=>{
      const tx=state.transactions.find(x=>String(x.id)===String(id));if(!tx)throw new Error('المعاملة غير موجودة');
      const clone=value=>value?JSON.parse(JSON.stringify(value)):null;
      const related={commitmentPayment:clone(findLinkedCommitmentPaymentForTransaction(tx)),cardPayment:clone((state.cardPayments||[]).find(x=>String(x.id)===String(tx.linkedCardPaymentRecordId))),cardOp:tx.linkedCardOpId?{id:tx.linkedCardOpId}:null};
      const archived=clone(tx);revertCardMovement(tx);revertLinkedPaymentOnTxDelete(tx);
      state.transactions=state.transactions.filter(x=>String(x.id)!==String(id));
      state.cancelledTransactions=[{transaction:archived,related,cancelledAt:new Date().toISOString()},...(state.cancelledTransactions||[])].slice(0,500);
      if(typeof auditRecord==='function')auditRecord('حذف','معاملة',tx.id,archived,null);
    },'تم إلغاء المعاملة ✓');if(ok)refreshSecondaryFeeds();
  },true);
}

function refreshSecondaryFeeds(){
  if(activeStatementState && document.getElementById('statementFullModal')?.classList.contains('show')){
    renderFullStatementModalContent();
  }
  if(activeCatDrillState){
    renderCategoryDrillDownContent();
  }
  /* 1.14.0 note 4: a finished deletion restores the log position */
  if(typeof _txReturnScroll !== 'undefined' && _txReturnScroll && _txReturnKeep
     && !document.getElementById('quickModal')?.classList.contains('show')){
    mhRestoreTxReturnScroll();
  }
}

// Share one measured amount column across visible daily rows, including explicit separators.
function alignTransactionAmountColumns(feed){
  if(!feed)return;
  const amounts=[...feed.querySelectorAll('.tx-amt-col')];
  if(!amounts.length||!feed.getBoundingClientRect().width)return;
  let width=0;
  for(const el of amounts){
    const range=document.createRange();range.selectNodeContents(el);
    const cs=getComputedStyle(el);
    const w=Math.ceil(range.getBoundingClientRect().width)+Math.max(8,parseFloat(cs.paddingLeft)||0)+Math.max(1,parseFloat(cs.borderLeftWidth)||0);
    if(w>width) width=w;
  }
  /* amount format (minus, no EGP suffix on rows) is identical
     across themes, so no per-theme column-width compensation. */
  /* V15.3.249: column floor back to 109px so the amount column and the
     account column keep the 164 geometry (109 / 87). */
  width=Math.max(109,width);
  const value=width+'px';if(feed.style.getPropertyValue('--tx-amount-width')!==value)feed.style.setProperty('--tx-amount-width',value);
  if(!feed._amountColumnObserver&&typeof ResizeObserver!=='undefined'){
    feed._amountColumnObserver=new ResizeObserver(()=>alignTransactionAmountColumns(feed));
    feed._amountColumnObserver.observe(feed);
  }
}
