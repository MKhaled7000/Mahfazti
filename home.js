/* محفظتي 1.2.0 — الشاشة الرئيسية بهوية بنكية خضراء، بنفس هندسة عنوان/تاريخ باقي الصفحات.
   كل القيم حقيقية من state: الرصيد الكلي، مقارنة الشهر،
   الحسابات والبطاقات، دونات مصروفات الشهر، آخر المعاملات. */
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
      <span class="mh-acc-top"><span class="mh-acc-ico">🏦</span><span class="mh-acc-name" data-xw-raw>${esc(a.name)}</span></span>
      <span class="mh-acc-bal ${b<0?'red':''}" dir="ltr">${esc(mhMoney(b))}</span>
      <span class="mh-acc-sub">${esc(a.currency || 'EGP') === 'EGP' ? 'ج.م' : esc(a.currency)} · ${mhT('الرصيد الحالي','Current balance')}</span>
    </button>`;
  }).join('');
  const cardCards = cards.map(c=>{
    const d = cardTotalOutstanding(c);
    const av = (typeof cardCurrentAvailable==='function') ? cardCurrentAvailable(c) : 0;
    return `<button type="button" class="mh-acc-card mh-card-card" onclick="openCardStatement('${escJs(c.id)}')">
      <span class="mh-acc-top"><span class="mh-acc-ico">💳</span><span class="mh-acc-name" data-xw-raw>${esc(c.name)}</span></span>
      <span class="mh-acc-bal ${d>0?'red':''}" dir="ltr">${esc(mhMoney(d))}</span>
      <span class="mh-acc-sub">${mhT('المستحق','Outstanding')} · ${mhT('المتاح','Available')} <b dir="ltr">${esc(mhMoney(av))}</b></span>
    </button>`;
  }).join('');

  const donut = mhDonutData();
  const legend = donut.rows.length
    ? donut.rows.map((r,i)=>`<div class="mh-legend-row">
        <span class="mh-legend-dot" style="background:${MH_DONUT_COLORS[i%MH_DONUT_COLORS.length]}"></span>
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
          <small>${esc(String(t.date||''))}${t.category?' · '+esc(t.category):''}</small></span>
          <b class="mh-tx-amt mh-amt-pill ${inc?'blue':'red'}" dir="ltr">${inc?'+':'−'}${esc(mhMoney(amt))}</b>
        </button>`;
      }).join('')
    : `<p class="mh-empty">${mhT('لا معاملات بعد. اضغط + لإضافة أول معاملة.','No transactions yet. Tap + to add your first.')}</p>`;

  wrap.innerHTML = `
  <section class="mh-hero">
    <div class="mh-hero-top">
      <span class="mh-brand mh-page-title"><img src="icon.svg" alt="" class="mh-brand-logo"> ${mhT('محفظتي','Mahfazti')}</span>
      <div class="ym-stepper utb-stepper mh-hero-stepper" dir="ltr">
        <button type="button" class="step-arrow" onclick="shiftActiveMonth(-1)" aria-label="${mhT('الشهر السابق','Previous month')}"><svg viewBox="0 0 24 24" width="8" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4 L7 12 L15 20"/></svg></button>
        <button type="button" class="step-label" id="homeHeroPeriodLabel" onclick="openHomePeriodPicker()">${esc(monthName)}</button>
        <button type="button" class="step-arrow" onclick="shiftActiveMonth(1)" aria-label="${mhT('الشهر التالي','Next month')}"><svg viewBox="0 0 24 24" width="8" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 L17 12 L9 20"/></svg></button>
      </div>
    </div>
    <div class="mh-hero-lbl">${mhT('إجمالي الرصيد','Total balance')}</div>
    <div class="mh-hero-bal"><b dir="ltr">${esc(mhMoney(net))}</b><span>ج.م</span></div>
    <div class="mh-hero-row">${chip}
      <span class="mh-hero-sub">${mhT('أصول','Assets')} <b dir="ltr">${esc(mhMoney(assets))}</b> · ${mhT('مديونيات','Debts')} <b dir="ltr">${esc(mhMoney(debt))}</b></span>
    </div>
    <div class="mh-hero-stats">
      <div><small>${mhT('دخل الشهر','Month income')}</small><b dir="ltr">${esc(mhMoney(cur.inc))}</b></div>
      <div><small>${mhT('مصروفات الشهر','Month expenses')}</small><b dir="ltr">${esc(mhMoney(cur.exp))}</b></div>
      <div><small>${mhT('الصافي','Net')}</small><b dir="ltr">${esc(mhMoney(cur.net))}</b></div>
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
