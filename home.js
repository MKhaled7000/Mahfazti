/* محفظتي 1.4.0 — الشاشة الرئيسية بهوية بنكية خضراء، بنفس هندسة عنوان/تاريخ باقي الصفحات.
   كل القيم حقيقية من state: الرصيد الكلي، مقارنة الشهر،
   الحسابات والبطاقات، دونات مصروفات الشهر، آخر المعاملات. */
/* 1.5.0: theme switch button on home too (same cycleTheme as the header) */
function mhThemeBtnHtml(extraCls){
  return `<button type="button" class="mh-theme-btn ${extraCls||''}" onclick="cycleTheme()" title="${mhT('تبديل الثيم','Switch theme')}" aria-label="${mhT('تبديل الثيم','Switch theme')}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/></svg></button>`;
}
function mhIsEn(){ return (state.prefs && state.prefs.lang) === 'en'; }
function mhT(ar,en){ return mhIsEn() ? en : ar; }
function mhMoney(n){ return maskable(fmtNum(n)); }
function mhPrevMonthKey(){
  let m = activeMonth - 1, y = activeYear;
  if(m < 1){ m = 12; y -= 1; }
  return y + '-' + String(m).padStart(2,'0');
}
function mhHomeTotals(){
  let assets = 0, debt = 0;
  for(const a of state.accounts || []){
    if(a.hidden || a.includeInTotals === false) continue;
    assets = round2(assets + accountBalance(a));
  }
  for(const c of state.cards || []){
    if(c.hidden || c.includeInTotals === false) continue;
    debt = round2(debt + cardTotalOutstanding(c));
  }
  return { assets, debt, net: round2(assets - debt) };
}
function mhDonutData(){
  const m = selected();
  const byCat = {};
  let total = 0;
  for(const t of state.transactions || []){
    if(t.deletedAt || monthKey(t.date) !== m || !isActualExpenseTx(t)) continue;
    const cat = String(t.category || '').trim() || mhT('أخرى','Other');
    const amt = Math.abs(amountForBaseCurrency(t));
    byCat[cat] = round2((byCat[cat] || 0) + amt);
    total = round2(total + amt);
  }
  const rows = Object.entries(byCat).map(([cat,amt])=>({cat,amt}))
    .sort((a,b)=>b.amt-a.amt);
  const top = rows.slice(0,4);
  const rest = rows.slice(4).reduce((s,r)=>round2(s+r.amt),0);
  if(rest > 0) top.push({cat:mhT('أخرى','Other'), amt:rest});
  return { total, rows: top.map(r=>({...r, pct: total>0 ? Math.round(r.amt/total*100) : 0})) };
}
const MH_DONUT_COLORS = ['#0f7a5f','#c9a227','#35b58c','#8fd0b8','#c7d8cf'];
function mhDonutSvg(data){
  const R = 62, C = 2*Math.PI*R;
  if(!data.total){
    return `<svg viewBox="0 0 160 160" class="mh-donut-svg" role="img" aria-label="${mhT('لا مصروفات هذا الشهر','No expenses this month')}">
      <circle cx="80" cy="80" r="${R}" fill="none" stroke="var(--surface2)" stroke-width="20"/>
      <text x="80" y="76" text-anchor="middle" class="mh-donut-center-num">0</text>
      <text x="80" y="96" text-anchor="middle" class="mh-donut-center-lbl">ج.م</text></svg>`;
  }
  let off = 0;
  const segs = data.rows.map((r,i)=>{
    const frac = r.amt / data.total;
    const len = Math.max(0, frac*C - 2);
    const s = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${MH_DONUT_COLORS[i%MH_DONUT_COLORS.length]}"
      stroke-width="20" stroke-dasharray="${len.toFixed(1)} ${(C-len).toFixed(1)}"
      stroke-dashoffset="${(-off*C).toFixed(1)}" transform="rotate(-90 80 80)"/>`;
    off += frac;
    return s;
  }).join('');
  return `<svg viewBox="0 0 160 160" class="mh-donut-svg" role="img" aria-label="${mhT('مصروفات الشهر','Monthly expenses')}">
    <circle cx="80" cy="80" r="${R}" fill="none" stroke="var(--surface2)" stroke-width="20"/>${segs}
    <text x="80" y="76" text-anchor="middle" class="mh-donut-center-num">${esc(mhMoney(data.total))}</text>
    <text x="80" y="96" text-anchor="middle" class="mh-donut-center-lbl">${mhT('إجمالي الإنفاق','Total spent')}</text></svg>`;
}
function mhRecentTx(){
  return (state.transactions || [])
    .filter(t=>!t.deletedAt && (t.type==='income' || isActualExpenseTx(t)))
    .slice()
    .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')) ||
      String(b.time||'').localeCompare(String(a.time||'')))
    .slice(0,5);
}
function mhTxTitle(t){
  return String(t.title || t.note || t.category || mhT('معاملة','Transaction')).trim();
}
function renderHomeScreen(){
  const wrap = document.getElementById('homeContent');
  if(!wrap) return;
  const _identity = document.documentElement.getAttribute('data-theme');
  if(_identity === 'dakna') return renderHomeDakna(wrap);
  const en = mhIsEn();
  const { assets, debt, net } = mhHomeTotals();
  const cur = totals(selected());
  const prev = totals(mhPrevMonthKey());
  const diff = round2(cur.net - prev.net);
  const pct = prev.net !== 0 ? Math.round(Math.abs(diff)/Math.abs(prev.net)*100) : null;
  const chip = pct === null
    ? `<span class="mh-chip">${mhT('صافي الشهر','Month net')} <b dir="ltr">${esc(mhMoney(cur.net))}</b> ج.م</span>`
    : `<span class="mh-chip">${diff>=0?'▲':'▼'} ${pct}% ${mhT('مقارنة بالشهر الماضي','vs last month')}</span>`;
  const monthName = (en ? monthNamesEn : monthNamesAr)[activeMonth-1] + ' ' + activeYear;

  const accs = (state.accounts || []).filter(a=>!a.hidden);
  const cards = (state.cards || []).filter(c=>!c.hidden);
  const accCards = accs.map(a=>{
    const b = accountBalance(a);
    return `<button type="button" class="mh-acc-card" onclick="openAccountStatement('${escJs(a.id)}')">
      <span class="mh-acc-top"><span class="mh-acc-ico">🏦</span><span class="mh-acc-name" data-xw-raw>${esc(a.name)}</span><span class="mh-acc-kind">${mhT('حساب','Account')}</span></span>
      <span class="mh-acc-balrow"><small>${mhT('الرصيد الحالي','Current balance')}</small><b class="mh-acc-bal ${signCls(b)}" dir="ltr">${esc(mhMoney(b))}</b></span>
    </button>`;
  }).join('');
  const cardCards = cards.map(c=>{
    const d = cardTotalOutstanding(c);
    const av = (typeof cardCurrentAvailable==='function') ? cardCurrentAvailable(c) : 0;
    return `<button type="button" class="mh-acc-card mh-card-card" onclick="openCardStatement('${escJs(c.id)}')">
      <span class="mh-acc-top"><span class="mh-acc-ico">💳</span><span class="mh-acc-name" data-xw-raw>${esc(c.name)}</span><span class="mh-acc-kind">${mhT('بطاقة','Card')}</span></span>
      <span class="mh-acc-balrow"><small>${mhT('المستحق','Outstanding')}</small><b class="mh-acc-bal ${dispVal(d)>0?'red':dispVal(d)<0?'blue':''}" dir="ltr">${esc(mhMoney(d))}</b></span>
      <span class="mh-acc-sub">${mhT('المتاح','Available')} <b dir="ltr">${esc(mhMoney(av))}</b></span>
    </button>`;
  }).join('');

  const donut = mhDonutData();
  const legend = donut.rows.length
    ? donut.rows.map((r,i)=>`<div class="mh-legend-row">
        <span class="mh-legend-ico" style="color:${MH_DONUT_COLORS[i%MH_DONUT_COLORS.length]}">${(typeof mhCatIcon==='function' && mhCatIcon(r.cat)) || '<span class="mh-legend-dot" style="background:'+MH_DONUT_COLORS[i%MH_DONUT_COLORS.length]+'"></span>'}</span>
        <span class="mh-legend-cat" data-xw-raw>${esc(r.cat)}</span>
        <b class="mh-legend-pct" dir="ltr">${r.pct}%</b></div>`).join('')
    : `<p class="mh-empty">${mhT('لا مصروفات مسجلة هذا الشهر بعد.','No expenses recorded this month yet.')}</p>`;

  const recent = mhRecentTx();
  const recentHtml = recent.length
    ? recent.map(t=>{
        const inc = t.type === 'income';
        const amt = Math.abs(amountForBaseCurrency(t));
        return `<button type="button" class="mh-tx-row" onclick="go('trans',document.querySelector('.nav[data-page=&quot;trans&quot;]')||null)">
          <span class="mh-tx-ico ${inc?'inc':'exp'}">${inc?'↓':'↑'}</span>
          <span class="mh-tx-main"><b data-xw-raw>${esc(mhTxTitle(t))}</b>
          <small>${esc(String(t.date||''))}${t.category&&t.category!==mhTxTitle(t)?' · '+esc(t.category):''}</small></span>
          <b class="mh-tx-amt mh-amt-pill ${amtCls(amt,inc?'blue':'red')}" dir="ltr">${inc?'+':'−'}${esc(mhMoney(amt))}</b>
        </button>`;
      }).join('')
    : `<p class="mh-empty">${mhT('لا معاملات بعد. اضغط + لإضافة أول معاملة.','No transactions yet. Tap + to add your first.')}</p>`;

  wrap.innerHTML = `
  <section class="mh-hero">
    <div class="mh-hero-top">
      <span class="mh-brand mh-page-title"><img src="icon.svg" alt="" class="mh-brand-logo"> ${mhT('محفظتي','Mahfazti')}</span>
      <span class="mh-hero-tools">${mhThemeBtnHtml()}
      <div class="ym-stepper utb-stepper mh-hero-stepper" dir="ltr">
        <button type="button" class="step-arrow" onclick="shiftActiveMonth(-1)" aria-label="${mhT('الشهر السابق','Previous month')}"><svg viewBox="0 0 24 24" width="8" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4 L7 12 L15 20"/></svg></button>
        <button type="button" class="step-label" id="homeHeroPeriodLabel" onclick="openHomePeriodPicker()">${esc(monthName)}</button>
        <button type="button" class="step-arrow" onclick="shiftActiveMonth(1)" aria-label="${mhT('الشهر التالي','Next month')}"><svg viewBox="0 0 24 24" width="8" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 L17 12 L9 20"/></svg></button>
      </div></span>
    </div>
    <div class="mh-hero-lbl">${mhT('إجمالي الرصيد','Total balance')}</div>
    <div class="mh-hero-bal"><b dir="ltr">${esc(mhMoney(net))}</b><span>ج.م</span></div>
    <div class="mh-hero-row">${chip}
      <span class="mh-hero-sub">${mhT('أصول','Assets')} <b dir="ltr">${esc(mhMoney(assets))}</b> · ${mhT('مديونيات','Debts')} <b dir="ltr">${esc(mhMoney(debt))}</b></span>
    </div>
    <div class="mh-hero-stats">
      <div><small>${mhT('الدخل','Income')}</small><b class="${amtCls(cur.inc,'blue')}" dir="ltr">${esc(mhMoney(cur.inc))}</b></div>
      <div><small>${mhT('المصروفات','Expenses')}</small><b class="${amtCls(cur.exp,'red')}" dir="ltr">${esc(mhMoney(cur.exp))}</b></div>
      <div><small>${mhT('الصافي','Net')}</small><b class="${signCls(cur.net)}" dir="ltr">${esc(mhMoney(cur.net))}</b></div>
    </div>
  </section>

  <section class="mh-quick" aria-label="${mhT('إجراءات سريعة','Quick actions')}">
    <button type="button" onclick="openQuickAddModal('transfer')"><span class="mh-q-ico q-trn">⇄</span>${mhT('تحويل','Transfer')}</button>
    <button type="button" onclick="openQuickAddModal('income')"><span class="mh-q-ico q-inc">↓</span>${mhT('إضافة دخل','Add income')}</button>
    <button type="button" onclick="openQuickAddModal('expense')"><span class="mh-q-ico q-exp">↑</span>${mhT('إضافة مصروف','Add expense')}</button>
    <button type="button" onclick="go('settings',document.querySelector('.nav[data-page=&quot;settings&quot;]'))"><span class="mh-q-ico q-more">•••</span>${mhT('المزيد','More')}</button>
  </section>

  <section class="mh-block">
    <div class="mh-block-head"><h2>${mhT('حساباتي','My accounts')}</h2>
      <button type="button" class="mh-view-all" onclick="go('wallet',document.querySelector('.nav[data-page=&quot;wallet&quot;]'))">${mhT('عرض الكل','View all')} ‹</button></div>
    ${accCards || cardCards
      ? `<div class="mh-acc-scroll">${accCards}${cardCards}</div>`
      : `<p class="mh-empty">${mhT('لا حسابات بعد.','No accounts yet.')}
         <button type="button" class="primary mh-empty-add" onclick="openAddAccountFullModal()">${mhT('＋ إضافة حساب','＋ Add account')}</button></p>`}
  </section>

  <section class="mh-block mh-donut-block">
    <div class="mh-block-head"><h2>${mhT('مصروفات هذا الشهر','This month\'s expenses')}</h2>
      <button type="button" class="mh-view-all" onclick="go('analytics',document.querySelector('.nav[data-page=&quot;analytics&quot;]'))">${mhT('التقارير','Reports')} ‹</button></div>
    <div class="mh-donut-wrap">${mhDonutSvg(donut)}<div class="mh-legend">${legend}</div></div>
  </section>

  <section class="mh-block">
    <div class="mh-block-head"><h2>${mhT('آخر العمليات','Recent transactions')}</h2>
      <button type="button" class="mh-view-all" onclick="go('trans',null)">${mhT('عرض الكل','View all')} ‹</button></div>
    <div class="mh-tx-list">${recentHtml}</div>
  </section>`;
}

/* ================= داكنة home layout =================
   داكنة is a different design, not a recolour: month pills + glass
   balance card + income/expense cards + budget ring + glowing
   timeline. Data is the same real state. */
function mhIdentity(){ return document.documentElement.getAttribute('data-theme') || ''; }
function mhSetMonthOffset(delta){
  let m = activeMonth + delta, y = activeYear;
  while(m < 1){ m += 12; y -= 1; }
  while(m > 12){ m -= 12; y += 1; }
  activeMonth = m; activeYear = y;
  if(typeof homePeriodMode !== 'undefined') homePeriodMode = 'monthly';
  renderAll();
}
function mhDailySeries(){
  const m = selected();
  const days = new Date(activeYear, activeMonth, 0).getDate();
  const inc = new Array(days).fill(0), exp = new Array(days).fill(0);
  for(const t of state.transactions || []){
    if(t.deletedAt || monthKey(t.date) !== m) continue;
    const d = Number(String(t.date).slice(8,10)) - 1;
    if(d < 0 || d >= days) continue;
    const amt = Math.abs(amountForBaseCurrency(t));
    if(t.type === 'income') inc[d] = round2(inc[d] + amt);
    else if(isActualExpenseTx(t)) exp[d] = round2(exp[d] + amt);
  }
  return { days, inc, exp };
}
function mhSparkline(series, color){
  let run = 0; const cum = series.map(v => (run = round2(run + v)));
  const max = Math.max(...cum, 1);
  const pts = cum.map((v,i)=>`${(i/Math.max(1,cum.length-1)*96).toFixed(1)},${(26 - v/max*22).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 96 30" class="mh-spark" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function mhQuickRow(){
  return `<section class="mh-quick" aria-label="${mhT('إجراءات سريعة','Quick actions')}">
    <button type="button" onclick="openQuickAddModal('transfer')"><span class="mh-q-ico q-trn">⇄</span>${mhT('تحويل','Transfer')}</button>
    <button type="button" onclick="openQuickAddModal('income')"><span class="mh-q-ico q-inc">↓</span>${mhT('إضافة دخل','Add income')}</button>
    <button type="button" onclick="openQuickAddModal('expense')"><span class="mh-q-ico q-exp">↑</span>${mhT('إضافة مصروف','Add expense')}</button>
    <button type="button" onclick="go('settings',document.querySelector('.nav[data-page=&quot;settings&quot;]'))"><span class="mh-q-ico q-more">•••</span>${mhT('المزيد','More')}</button>
  </section>`;
}
function mhAccCardsHtml(){
  const accs = (state.accounts || []).filter(a=>!a.hidden);
  const cards = (state.cards || []).filter(c=>!c.hidden);
  const a = accs.map(x=>{
    const b = accountBalance(x);
    return `<button type="button" class="mh-acc-card" onclick="openAccountStatement('${escJs(x.id)}')">
      <span class="mh-acc-top"><span class="mh-acc-ico">🏦</span><span class="mh-acc-name" data-xw-raw>${esc(x.name)}</span><span class="mh-acc-kind">${mhT('حساب','Account')}</span></span>
      <span class="mh-acc-balrow"><small>${mhT('الرصيد الحالي','Current balance')}</small><b class="mh-acc-bal ${signCls(b)}" dir="ltr">${esc(mhMoney(b))}</b></span>
    </button>`;
  }).join('');
  const c = cards.map(x=>{
    const d = cardTotalOutstanding(x);
    const av = (typeof cardCurrentAvailable==='function') ? cardCurrentAvailable(x) : 0;
    return `<button type="button" class="mh-acc-card mh-card-card" onclick="openCardStatement('${escJs(x.id)}')">
      <span class="mh-acc-top"><span class="mh-acc-ico">💳</span><span class="mh-acc-name" data-xw-raw>${esc(x.name)}</span><span class="mh-acc-kind">${mhT('بطاقة','Card')}</span></span>
      <span class="mh-acc-balrow"><small>${mhT('المستحق','Outstanding')}</small><b class="mh-acc-bal ${dispVal(d)>0?'red':dispVal(d)<0?'blue':''}" dir="ltr">${esc(mhMoney(d))}</b></span>
      <span class="mh-acc-sub">${mhT('المتاح','Available')} <b dir="ltr">${esc(mhMoney(av))}</b></span>
    </button>`;
  }).join('');
  return a + c;
}
function mhRecentTimelineHtml(){
  const recent = mhRecentTx();
  if(!recent.length) return `<p class="mh-empty">${mhT('لا معاملات بعد. اضغط + لإضافة أول معاملة.','No transactions yet. Tap + to add your first.')}</p>`;
  return recent.map(t=>{
    const inc = t.type === 'income';
    const amt = Math.abs(amountForBaseCurrency(t));
    const ico = (typeof mhCatIcon==='function' && mhCatIcon(t.category)) || (inc?'↓':'↑');
    return `<button type="button" class="mh-tx-row mh-tl-row ${inc?'inc':'exp'}" onclick="go('trans',document.querySelector('.nav[data-page=&quot;trans&quot;]')||null)">
      <span class="mh-tx-ico ${inc?'inc':'exp'}">${ico}</span>
      <span class="mh-tx-main"><b data-xw-raw>${esc(mhTxTitle(t))}</b>
      <small>${esc(String(t.date||''))}${t.category&&t.category!==mhTxTitle(t)?' · '+esc(t.category):''}</small></span>
      <b class="mh-tx-amt mh-amt-pill ${amtCls(amt,inc?'blue':'red')}" dir="ltr">${inc?'+':'−'}${esc(mhMoney(amt))}</b>
    </button>`;
  }).join('');
}
function renderHomeDakna(wrap){
  const en = mhIsEn();
  const { assets, debt, net } = mhHomeTotals();
  const cur = totals(selected());
  const prev = totals(mhPrevMonthKey());
  const diff = round2(cur.net - prev.net);
  const pct = prev.net !== 0 ? Math.round(Math.abs(diff)/Math.abs(prev.net)*100) : null;
  const names = en ? monthNamesEn : monthNamesAr;
  const pills = [-2,-1,0,1].map(off=>{
    let m = activeMonth + off; while(m<1)m+=12; while(m>12)m-=12;
    return `<button type="button" class="mh-month-pill ${off===0?'active':''}" onclick="mhSetMonthOffset(${off})">${esc(names[m-1])}</button>`;
  }).join('');
  const daily = mhDailySeries();
  const incPct = prev.inc > 0 ? Math.round((cur.inc-prev.inc)/prev.inc*100) : null;
  const expPct = prev.exp > 0 ? Math.round((cur.exp-prev.exp)/prev.exp*100) : null;
  const spentPct = cur.inc > 0 ? Math.min(100, Math.round(cur.exp/cur.inc*100)) : (cur.exp>0?100:0);
  const R = 34, C = 2*Math.PI*R;
  wrap.innerHTML = `
  <section class="mh-dk-top">
    <span class="mh-brand mh-page-title"><img src="icon.svg" alt="" class="mh-brand-logo"> ${mhT('محفظتي','Mahfazti')}</span>
    <span class="mh-hero-tools">${mhThemeBtnHtml('mh-theme-btn-dk')}<button type="button" class="mh-dk-eye" onclick="togglePrivacyMode()" aria-label="${mhT('إخفاء الأرقام','Hide amounts')}">👁</button></span>
  </section>
  <nav class="mh-month-pills" aria-label="${mhT('اختيار الشهر','Choose month')}">${pills}</nav>
  <section class="mh-dk-balance">
    <div class="mh-dk-bal-head"><span>${mhT('الرصيد المتاح','Available balance')}</span><span class="mh-dk-year" dir="ltr">${activeYear}</span></div>
    <div class="mh-hero-bal"><b dir="ltr">${esc(mhMoney(net))}</b><span>ج.م</span></div>
    <div class="mh-hero-row">
      ${pct===null
        ? `<span class="mh-chip">${mhT('صافي الشهر','Month net')} <b dir="ltr">${esc(mhMoney(cur.net))}</b></span>`
        : `<span class="mh-chip">${diff>=0?'▲':'▼'} ${pct}% ${mhT('مقارنة بالشهر الماضي','vs last month')}</span>`}
      <span class="mh-hero-sub">${mhT('أصول','Assets')} <b dir="ltr">${esc(mhMoney(assets))}</b> · ${mhT('مديونيات','Debts')} <b dir="ltr">${esc(mhMoney(debt))}</b></span>
    </div>
  </section>
  <section class="mh-dk-duo">
    <div class="mh-dk-stat inc">
      <span class="mh-dk-stat-ico">↓</span>
      <small>${mhT('الدخل','Income')}</small>
      <b class="${amtCls(cur.inc,'blue')}" dir="ltr">${esc(mhMoney(cur.inc))}</b>
      ${mhSparkline(daily.inc,'#6ee7b7')}
      ${incPct===null?'':`<span class="mh-dk-pct" dir="ltr">${incPct>=0?'+':''}${incPct}%</span>`}
    </div>
    <div class="mh-dk-stat exp">
      <span class="mh-dk-stat-ico">↑</span>
      <small>${mhT('المصروف','Expenses')}</small>
      <b class="${amtCls(cur.exp,'red')}" dir="ltr">${esc(mhMoney(cur.exp))}</b>
      ${mhSparkline(daily.exp,'#f5b04c')}
      ${expPct===null?'':`<span class="mh-dk-pct" dir="ltr">${expPct>=0?'+':''}${expPct}%</span>`}
    </div>
  </section>
  <section class="mh-block mh-dk-budget">
    <div class="mh-dk-ring">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r="${R}" fill="none" stroke="rgba(110,231,183,.18)" stroke-width="8"/>
        <circle cx="42" cy="42" r="${R}" fill="none" stroke="#6ee7b7" stroke-width="8" stroke-linecap="round"
          stroke-dasharray="${(spentPct/100*C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 42 42)"/>
      </svg>
      <span><b dir="ltr">${spentPct}%</b><small>${mhT('من الدخل','of income')}</small></span>
    </div>
    <div class="mh-dk-budget-main">
      <b>${mhT('ميزانية الشهر','Month budget')}</b>
      <small>${mhT('اتصرف','Spent')} <b dir="ltr">${esc(mhMoney(cur.exp))}</b> ${mhT('من دخل','of')} <b dir="ltr">${esc(mhMoney(cur.inc))}</b></small>
      <div class="mh-dk-bar"><i style="width:${spentPct}%"></i></div>
      <small>${mhT('المتبقي','Left')} <b dir="ltr">${esc(mhMoney(round2(cur.inc-cur.exp)))}</b></small>
    </div>
  </section>
  ${mhQuickRow()}
  <section class="mh-block">
    <div class="mh-block-head"><h2>${mhT('حساباتي','My accounts')}</h2>
      <button type="button" class="mh-view-all" onclick="go('wallet',document.querySelector('.nav[data-page=&quot;wallet&quot;]'))">${mhT('عرض الكل','View all')} ‹</button></div>
    ${mhAccCardsHtml() ? `<div class="mh-acc-scroll">${mhAccCardsHtml()}</div>`
      : `<p class="mh-empty">${mhT('لا حسابات بعد.','No accounts yet.')}</p>`}
  </section>
  <section class="mh-block">
    <div class="mh-block-head"><h2>${mhT('المعاملات','Transactions')}</h2>
      <button type="button" class="mh-view-all" onclick="go('trans',null)">${mhT('عرض الكل','View all')} ‹</button></div>
    <div class="mh-tx-list mh-timeline">${mhRecentTimelineHtml()}</div>
  </section>`;
}
