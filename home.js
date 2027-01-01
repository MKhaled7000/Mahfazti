/* محفظتي 1.6.0 — الشاشة الرئيسية بهوية بنكية خضراء، بنفس هندسة عنوان/تاريخ باقي الصفحات.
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
  let m = Number(today().slice(5,7)) - 1, y = Number(today().slice(0,4));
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
/* 2.0.42: displayed net must equal displayed assets minus
   displayed debts. With decimals off each figure rounds to a
   whole pound on its own, so net rounded independently could
   differ by 1 pound from assets-debts on screen (Nada). */
function mhDispTotals(assets, debt, net){
  if(state.prefs?.homeDecimals) return {assets, debt, net};
  const dA = dispVal(assets), dD = dispVal(debt);
  return {assets:dA, debt:dD, net:round2(dA - dD)};
}
function mhHomeProjectionHtml(rawNet){
  /* 2.0.66: projected net is computed in piastres from the RAW net,
     rounding only for display. Feeding it the already-rounded
     displayed net lost a pound (80.49 + 0.49 showed 80, not 81). */
  const accounts=(state.accounts||[]).filter(a=>!a.hidden&&a.includeInTotals!==false);
  const deltaCents=accounts.reduce((sum,a)=>sum+Math.round((accountProjectedBalance(a)-accountBalance(a))*100),0);
  if(!deltaCents)return '';
  const projected=(Math.round((Number(rawNet)||0)*100)+deltaCents)/100;
  return '<div class="mh-projection"><small>'+mhT('الصافي المتوقع بعد الحركات المستقبلية المسجلة','Projected net after recorded future movements')+'</small><b dir="ltr">'+esc(mhMoney(projected))+' '+mhT('ج.م','EGP')+'</b></div>';
}
function mhDonutData(monthKeyArg){
  const m = monthKeyArg || selected();
  const byCat = {};
  let total = 0;
  for(const t of state.transactions || []){
    if(t.deletedAt || monthKey(t.date) !== m || !(isActualExpenseTx(t)||isCardRefundTx(t))) continue;
    const cat = String(t.category || '').trim() || mhT('أخرى','Other');
    const amt = (isCardRefundTx(t)?-1:1)*Math.abs(amountForBaseCurrency(t));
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
    const s = `<circle class="mh-donut-seg" data-idx="${i}" cx="80" cy="80" r="${R}" fill="none" stroke="${MH_DONUT_COLORS[i%MH_DONUT_COLORS.length]}"
      stroke-width="20" stroke-dasharray="${len.toFixed(1)} ${(C-len).toFixed(1)}"
      stroke-dashoffset="${(-off*C).toFixed(1)}" transform="rotate(-90 80 80)" onclick="mhHomeDonutTap(${i})"><title>${esc(r.cat)} ${r.pct}%</title></circle>`;
    off += frac;
    return s;
  }).join('');
  return `<svg viewBox="0 0 160 160" class="mh-donut-svg" role="img" aria-label="${mhT('مصروفات الشهر','Monthly expenses')}">
    <circle cx="80" cy="80" r="${R}" fill="none" stroke="var(--surface2)" stroke-width="20"/>${segs}
    <text x="80" y="76" text-anchor="middle" class="mh-donut-center-num">${esc(mhMoney(data.total))}</text>
    <text x="80" y="96" text-anchor="middle" class="mh-donut-center-lbl">${mhT('إجمالي الإنفاق','Total spent')}</text></svg>`;
}

/* 1.6.0 note 3: home donut is interactive — tapping a segment or a
   legend row highlights it, shows its percentage in the centre,
   then opens the reports page (expenses) after a short beat so the
   percentage is actually seen. */
let _mhHomeDonutTimer = null;
function mhHomeDonutTap(idx){
  const data = mhDonutData();
  const r = data.rows[idx];
  if(!r){ go('analytics',document.querySelector('.nav[data-page="analytics"]')); return; }
  document.querySelectorAll('.mh-donut-seg').forEach((el,i)=>{
    el.setAttribute('stroke-width', i===idx ? '25' : '20');
    el.style.opacity = i===idx ? '1' : '.4';
  });
  document.querySelectorAll('.mh-legend-row').forEach((el,i)=>{
    el.classList.toggle('mh-legend-active', i===idx);
  });
  const num = document.querySelector('.mh-donut-center-num');
  const lbl = document.querySelector('.mh-donut-center-lbl');
  if(num) num.textContent = r.pct + '%';
  if(lbl) lbl.textContent = r.cat;
  clearTimeout(_mhHomeDonutTimer);
  _mhHomeDonutTimer = setTimeout(()=>{
    go('analytics',document.querySelector('.nav[data-page="analytics"]'));
    if(typeof switchReportTab === 'function') switchReportTab('exp');
  }, 750);
}
function mhRecentTx(){
  /* 2.0.1 note 2: transfers live in state.ledger (from/to), not only
     in transactions — آخر العمليات merges both, deduped by id so an
     imported transfer stored in both places shows once. */
  const txs = (state.transactions || [])
    .filter(t=>!t.deletedAt && (t.type==='income' || t.type==='transfer' ||
      t.type==='credit_payment' || isActualExpenseTx(t)));
  const seen = new Set(txs.map(t=>String(t.id)));
  const led = (state.ledger || [])
    .filter(l=>!l.deletedAt && l.type==='transfer' && !seen.has(String(l.id)))
    .map(l=>({ id:l.id, type:'transfer', amount:Number(l.amount)||0,
      date:l.date, time:l.time || '', createdAt:l.createdAt || 0,
      accountId:l.from, toAccountId:l.to, category:'تحويل',
      subCategory:'', title:l.note || '', currency:l.currency || 'EGP' }));
  return txs.concat(led)
    .slice()
    .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')) ||
      String(b.time||'').localeCompare(String(a.time||'')) ||
      (Number(b.createdAt)||0) - (Number(a.createdAt)||0))
    .slice(0,5);
}
function mhResolveSide(id, label){
  const acc = (state.accounts || []).find(a=>String(a.id)===String(id));
  if(acc) return { name: acc.name, kind: acc.type, isCard:false };
  const card = (state.cards || []).find(c=>String(c.id)===String(id));
  if(card) return { name: card.name, kind:'card', isCard:true };
  if(label){
    const c2 = (state.cards || []).find(c=>String(c.name)===String(label));
    if(c2) return { name: c2.name, kind:'card', isCard:true };
    const a2 = (state.accounts || []).find(a=>String(a.name)===String(label));
    if(a2) return { name: a2.name, kind: a2.type, isCard:false };
    return { name: label, kind:'bank', isCard:false };
  }
  return null;
}
function mhRecentRowHtml(t, extraCls){
  const inc = t.type === 'income';
  const trn = t.type === 'transfer' || t.type === 'credit_payment';
  const amt = (isCardRefundTx(t)?-1:1)*Math.abs(amountForBaseCurrency(t));
  const ico = trn ? '⇄' : ((typeof mhCatIcon==='function' && mhCatIcon(t.category)) || (inc?'↓':'↑'));
  let title, sub;
  if(trn){
    title = mhT('تحويل','Transfer');
    const from = mhResolveSide(t.accountId, t.accountLabel);
    let to = mhResolveSide(t.toAccountId, null);
    if(!to && t.type === 'credit_payment'){
      const op = (state.cardOps || []).find(o=>String(o.id)===String(t.linkedCardOpId));
      if(op) to = mhResolveSide(op.cardId, null);
    }
    sub = [from, to].filter(Boolean)
      .map(s=>mhAccChipHtml(s.name, s.kind, s.isCard)).join(`<span class="mh-trn-arrow" aria-hidden="true">${mhTrnArrow()}</span>`);
    if(!sub) sub = '';
  } else {
    title = mhTxTitle(t);
    const side = mhResolveSide(t.accountId, t.accountLabel);
    sub = side ? mhAccChipHtml(side.name, side.kind, side.isCard) : '';
  }
  return `<button type="button" class="mh-tx-row ${extraCls||''} ${inc?'inc':trn?'trn':'exp'}" onclick="go('trans',document.querySelector('.nav[data-page=&quot;trans&quot;]')||null)">
    <span class="mh-tx-ico ${inc?'inc':trn?'trn':'exp'}">${ico}</span>
    <span class="mh-tx-main"><b data-xw-raw>${esc(title)}</b>
    <small class="mh-tx-sub">${sub}</small></span>
    <b class="mh-tx-amt mh-amt-pill ${trn?'mh-amt-trn':amtCls(amt,inc?'blue':'red')}" dir="ltr">${trn?'':(inc?'+':'−')}${esc(mhMoney(amt))}</b>
  </button>`;
}
function mhTxTitle(t){
  const raw = String(t.title || t.note || t.category || mhT('معاملة','Transaction')).trim();
  /* 2.0.41: a title that is just the (default) category name
     translates in English like the category itself. */
  const asCat = (typeof xwAppCatLabel === 'function') ? xwAppCatLabel(raw) : raw;
  return asCat !== raw ? asCat : xwAppTitleLabel(raw);
}

/* 2.0.6 note 1: home wallet split — الحسابات card and البطاقات
   card, titles inside each frame, current card size/style and
   horizontal scroll in each. */
function mhHomeWalletSections(accCards, cardCards, totals){
  if(!accCards && !cardCards){
    return `<section class="mh-block mh-home-wallet">
      <div class="mh-block-head"><h2>${mhT('الحسابات','Accounts')}</h2></div>
      <p class="mh-empty">${mhT('لا حسابات بعد.','No accounts yet.')}
       <button type="button" class="primary mh-empty-add" onclick="openAddAccountFullModal()">${mhT('+ إضافة حساب','+ Add account')}</button></p>
    </section>`;
  }
  const t = totals || {acc:0, due:0, avail:0};
  /* 2.0.10: ONE card, accounts row + divider + cards row,
     totals in both headers, no عرض الكل. */
  return `<section class="mh-block mh-home-wallet mh-home-onecard">
    ${accCards ? `<div class="mh-home-row-head"><h2>${mhT('الحسابات','Accounts')}</h2>
      <span class="mh-home-head-totals"><span class="mh-home-head-total"><small>${mhT('الإجمالي','Total')}</small><b class="mh-home-total-acc" dir="ltr">${esc(mhMoney(t.acc))}</b></span></span></div>
    <div class="mh-acc-scroll">${accCards}</div>` : ''}
    ${accCards && cardCards ? '<hr class="mh-home-onecard-divider">' : ''}
    ${cardCards ? `<div class="mh-home-row-head"><h2>${mhT('البطاقات','Cards')}</h2>
      <span class="mh-home-head-totals"><span class="mh-home-head-total"><small>${mhT('المستحق','Outstanding')}</small><b class="mh-home-total-due" dir="ltr">${esc(mhMoney(t.due))}</b></span><span class="mh-home-head-total"><small>${mhT('المتاح','Available')}</small><b class="mh-home-total-avail" dir="ltr">${esc(mhMoney(t.avail))}</b></span></span></div>
    <div class="mh-acc-scroll">${cardCards}</div>` : ''}
  </section>`;
}
function mhHomeCardTotals(accs, cards){
  let acc = 0, due = 0, avail = 0;
  for(const a of accs){ if(a.includeInTotals === false) continue; acc = round2(acc + accountBalance(a)); }
  for(const c of cards){ if(c.includeInTotals === false) continue;
    due = round2(due + cardTotalOutstanding(c));
    avail = round2(avail + ((typeof cardCurrentAvailable === 'function') ? cardCurrentAvailable(c) : 0));
  }
  return {acc, due, avail};
}
/* 2.0.19: home account/card cards — current design (glass
   white amount strip, المستحق small red above the strip on
   cards) or design C mini-visa when selected in appearance. */
function mhHomeAccCardHtml(a, dispB){
  const b = (dispB===undefined) ? accountBalance(a) : dispB;
  { /* 2.0.47: mini-Visa only, current cards deleted */
    const bg = mhMiniVisaBg(a.name, false);
    return `<button type="button" class="mh-acc-card mh-mini-visa" style="--mv-bg:${bg};--mv-fg:${mhMiniVisaFg(bg)}" onclick="openAccountStatement('${escJs(a.id)}')">
      <span class="mh-mv-top"><span class="mh-mv-name" data-xw-raw>${esc(a.name)}</span>${mhMiniVisaLogo(a.name, a.type, false)}</span>
      <span class="mh-mv-lbl">${mhT('الرصيد الحالي','Current balance')}</span>
      <b class="mh-mv-num" dir="ltr">${esc(mhMoney(b))}</b>
    </button>`;
  }
}
function mhHomeCardCardHtml(c, dispD, dispAv){
  const d = (dispD===undefined) ? cardTotalOutstanding(c) : dispD;
  const av = (dispAv===undefined)
    ? ((typeof cardCurrentAvailable==='function') ? cardCurrentAvailable(c) : 0) : dispAv;
  { /* 2.0.47: mini-Visa only */
    const bg = mhMiniVisaBg(c.name, true);
    return `<button type="button" class="mh-acc-card mh-card-card mh-mini-visa" style="--mv-bg:${bg};--mv-fg:${mhMiniVisaFg(bg)}" onclick="openCardStatement('${escJs(c.id)}')">
      <span class="mh-mv-top"><span class="mh-mv-name" data-xw-raw>${esc(c.name)}</span>${mhMiniVisaLogo(c.name, 'card', true)}</span>
      <span class="mh-mv-cols">
        <span class="mh-mv-col"><small>${mhT('المستحق','Outstanding')}</small><b dir="ltr">${esc(mhMoney(d))}</b></span>
        <span class="mh-mv-col"><small>${mhT('المتاح','Available')}</small><b dir="ltr">${esc(mhMoney(av))}</b></span>
      </span>
    </button>`;
  }
}
function renderHomeScreen(){
  const wrap = document.getElementById('homeContent');
  if(!wrap) return;


  const en = mhIsEn();
  const { assets, debt, net } = mhHomeTotals();
  /* 2.0.0 note 5: no month stepper on home — strip is الشهر الحالي */
  const curKey = today().slice(0,7);
  const cur = totals(curKey);

  const accs = (state.accounts || []).filter(a=>!a.hidden);
  const cards = (state.cards || []).filter(c=>!c.hidden);
  const {accCards, cardCards} = mhHomeCardsAlloc(accs, cards);

  const donut = mhDonutData(curKey);
  const legend = donut.rows.length
    ? donut.rows.map((r,i)=>`<button type="button" class="mh-legend-row" onclick="mhHomeDonutTap(${i})" aria-label="${esc(xwAppCatLabel(r.cat))} ${r.pct}%">
        <span class="mh-legend-ico" style="color:${MH_DONUT_COLORS[i%MH_DONUT_COLORS.length]}">${(typeof mhCatIcon==='function' && mhCatIcon(r.cat)) || '<span class="mh-legend-dot" style="background:'+MH_DONUT_COLORS[i%MH_DONUT_COLORS.length]+'"></span>'}</span>
        <span class="mh-legend-cat" data-xw-raw>${esc(xwAppCatLabel(r.cat))}</span>
        <b class="mh-legend-pct" dir="ltr">${r.pct}%</b></button>`).join('')
    : `<p class="mh-empty">${mhT('لا مصروفات مسجلة هذا الشهر بعد.','No expenses recorded this month yet.')}</p>`;

  const recent = mhRecentTx();
  const recentHtml = recent.length
    ? recent.map(t=>mhRecentRowHtml(t)).join('')
    : `<p class="mh-empty">${mhT('لا معاملات بعد. اضغط + لإضافة أول معاملة.','No transactions yet. Tap + to add your first.')}</p>`;

  wrap.innerHTML = `
  ${mhHeroHtml(assets, debt, net, cur)}

  <section class="mh-quick" aria-label="${mhT('إجراءات سريعة','Quick actions')}">
    <button type="button" onclick="openQuickAddModal('income')"><span class="mh-q-ico q-inc">↓</span>${mhT('إضافة دخل','Add income')}</button>
    <button type="button" onclick="openQuickAddModal('expense')"><span class="mh-q-ico q-exp">↑</span>${mhT('إضافة مصروف','Add expense')}</button>
    <button type="button" onclick="openQuickAddModal('transfer')"><span class="mh-q-ico q-trn">⇄</span>${mhT('تحويل','Transfer')}</button>
    <button type="button" onclick="go('settings',document.querySelector('.nav[data-page=&quot;settings&quot;]'))"><span class="mh-q-ico q-more"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="8.6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="15.4" cy="12" r="1.3"/></svg></span>${mhT('المزيد','More')}</button>
  </section>

  ${mhHomeWalletSections(accCards, cardCards, mhHomeCardTotals(accs, cards))}

  <section class="mh-block mh-donut-block">
    <div class="mh-block-head"><h2>${mhT('مصروفات هذا الشهر','This month\'s expenses')}</h2>
      <button type="button" class="mh-view-all" onclick="go('analytics',document.querySelector('.nav[data-page=&quot;analytics&quot;]'))">${mhT('التقارير','Reports')} ${mhIsEn() ? '›' : '‹'}</button></div>
    <div class="mh-donut-wrap">${mhDonutSvg(donut)}<div class="mh-legend">${legend}</div></div>
  </section>

  <section class="mh-block">
    <div class="mh-block-head"><h2>${mhT('آخر العمليات','Recent transactions')}</h2>
      <button type="button" class="mh-view-all" onclick="go('trans',null)">${mhT('عرض الكل','View all')} ${mhIsEn() ? '›' : '‹'}</button></div>
    <div class="mh-tx-list">${recentHtml}</div>
  </section>`;
}

/* 2.0.68: home cards display-allocated against their header totals
   (included rows only), so shown cards sum to the shown total. */
function mhHomeCardsAlloc(accs, cards){
  const t = mhHomeCardTotals(accs, cards);
  const alloc=(items,fn,total)=>{
    const inc=items.filter(x=>x.includeInTotals!==false);
    const disp=dispAlloc(inc.map(fn),total);
    const m=new Map(); inc.forEach((x,i)=>m.set(x,disp[i]));
    return x=>m.has(x)?m.get(x):dispVal(fn(x));
  };
  const accDisp=alloc(accs,a=>accountBalance(a),t.acc);
  const dueDisp=alloc(cards,c=>cardTotalOutstanding(c),t.due);
  const avDisp=alloc(cards,c=>(typeof cardCurrentAvailable==='function')?cardCurrentAvailable(c):0,t.avail);
  return {
    accCards: accs.map(a=>mhHomeAccCardHtml(a,accDisp(a))).join(''),
    cardCards: cards.map(c=>mhHomeCardCardHtml(c,dueDisp(c),avDisp(c))).join('')
  };
}
function mhAccCardsHtml(){
  const accs = (state.accounts || []).filter(a=>!a.hidden);
  const cards = (state.cards || []).filter(c=>!c.hidden);
  const {accCards, cardCards} = mhHomeCardsAlloc(accs, cards);
  return {acc:accCards, card:cardCards, totals:mhHomeCardTotals(accs, cards)};
}
/* 1.10.0 note 4: horizontal scrolling of the home account cards must
   not fire the card tap (which opened log/statement by mistake).
   Track the gesture on the scroller; a click after real movement
   (pointer travel or scroll offset change) is swallowed once, a
   plain tap still opens the card. */
(function(){
  let g = null;
  document.addEventListener('pointerdown', e=>{
    const sc = e.target && e.target.closest ? e.target.closest('.mh-acc-scroll') : null;
    g = sc ? {x:e.clientX, y:e.clientY, sl:sc.scrollLeft, moved:false} : null;
  }, true);
  document.addEventListener('pointermove', e=>{
    if(!g) return;
    if(Math.abs(e.clientX-g.x) > 10 || Math.abs(e.clientY-g.y) > 14) g.moved = true;
  }, true);
  document.addEventListener('click', e=>{
    if(!g) return;
    const sc = e.target && e.target.closest ? e.target.closest('.mh-acc-scroll') : null;
    const wasDrag = g.moved || (sc && Math.abs(sc.scrollLeft - g.sl) > 8);
    g = null;
    if(sc && wasDrag){
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
  }, true);
})();
