
let walletToolbarMode = '';
function toggleWalletToolsMenu(e){
  if(e) e.stopPropagation();
  /* 2.0.1 note 8: CSS shows the menu for .wt-overflow-wrap.open —
     toggling 'open' on the menu itself left the 3-dots dead. */
  const wrap = document.getElementById('wtOverflowWrap');
  const open = wrap ? wrap.classList.toggle('open') : false;
  document.getElementById('wtOverflowMenu')?.classList.toggle('open', open);
  document.getElementById('wtBtnOverflow')?.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function closeWalletToolsMenu(){
  document.getElementById('wtOverflowWrap')?.classList.remove('open');
  document.getElementById('wtOverflowMenu')?.classList.remove('open');
  document.getElementById('wtBtnOverflow')?.setAttribute('aria-expanded', 'false');
}
function walletMenuAction(action){
  closeWalletToolsMenu();
  if(action === 'add'){ openWalletAddChoiceModal(); return; }
  toggleWalletToolbarMode(action);
}
document.addEventListener('click', function(e){
  const wrap = document.getElementById('wtOverflowWrap');
  if(wrap && !wrap.contains(e.target)) closeWalletToolsMenu();
});
function toggleWalletToolbarMode(mode){
  walletToolbarMode = (walletToolbarMode === mode) ? '' : mode;
  const wEl = document.getElementById('wallet');
  if(wEl){
    wEl.classList.toggle('wallet-mode-edit', walletToolbarMode === 'edit');
    wEl.classList.toggle('wallet-mode-reorder', walletToolbarMode === 'reorder');
    wEl.classList.toggle('wallet-mode-hide', walletToolbarMode === 'hide');
    wEl.classList.toggle('wallet-mode-delete', walletToolbarMode === 'delete');
  }
  document.getElementById('wtBtnEdit')?.classList.toggle('active', walletToolbarMode === 'edit');
  document.getElementById('wtBtnReorder')?.classList.toggle('active', walletToolbarMode === 'reorder');
  document.getElementById('wtBtnHide')?.classList.toggle('active', walletToolbarMode === 'hide');
  document.getElementById('wtBtnDelete')?.classList.toggle('active', walletToolbarMode === 'delete');
  document.getElementById('wtBtnOverflow')?.classList.toggle('active', !!walletToolbarMode);
  renderAccountsAndCards();
}
function toggleWalletSectionCollapse(cardId){
  document.getElementById(cardId)?.classList.toggle('collapsed');
}
/* back button exits the wallet toolbar mode (edit/hide/reorder/delete) first */
function exitWalletToolbarMode(){
  if(!walletToolbarMode) return false;
  toggleWalletToolbarMode(walletToolbarMode);
  return true;
}
function openWalletAddChoiceModal(){
  const html = `<div class="u-fxd-column u-gap-8px" style="display:flex">
    <button type="button" class="primary mh-wallet-add-btn" onclick="closeAppDialog();openAddAccountFullModal()">🏦 إضافة حساب جديد</button>
    <button type="button" class="secondary mh-wallet-add-btn u-bdc-var-mint u-c-var-mint" onclick="closeAppDialog();openAddCardFullModal()">💳 إضافة بطاقة ائتمان</button>
  </div>`;
  showAppCustomForm('إضافة إلى المحفظة', html, null, true);
}
function toggleWalletItemHidden(kind, id){
  const list = kind === 'card' ? (state.cards||[]) : (state.accounts||[]);
  const obj = list.find(x=>String(x.id)===String(id));
  if(!obj) return;
  obj.hidden = !obj.hidden;
  persist();
  toast(obj.hidden ? 'تم إخفاء البند من المحفظة' : 'تم إظهار البند ✓');
}

/* cards.js */

/* ---- Original app.js lines 2983-3291 ---- */
function reorderWalletItems(entityType,orderedIds){
  const key=entityType==='account'?'accounts':'cards';
  const current=Array.isArray(state[key])?state[key]:[];
  const byId=new Map(current.map(x=>[String(x.id),x]));
  const selectedIds=new Set((orderedIds||[]).map(String));
  const reordered=[];const seen=new Set();
  (orderedIds||[]).forEach(id=>{const item=byId.get(String(id));if(item&&!seen.has(String(id))){reordered.push(item);seen.add(String(id));}});
  let cursor=0;
  state[key]=current.map(item=>selectedIds.has(String(item.id))&&cursor<reordered.length?reordered[cursor++]:item);
  persist();toast(entityType==='account'?'تم حفظ ترتيب الحسابات ✓':'تم حفظ ترتيب البطاقات ✓');
}
/* ---- Mizan Wallet: month scope (spent this month | left at month end) ---- */
window.__xwWalletYM = window.__xwWalletYM || '';
function xwWalletYM(){ if(!window.__xwWalletYM) window.__xwWalletYM = (typeof today==='function'?today():new Date().toISOString().slice(0,10)).slice(0,7); return window.__xwWalletYM; }
function walletShiftMonth(d){
  const [y,m]=xwWalletYM().split('-').map(Number); const dt=new Date(y,m-1+d,1);
  window.__xwWalletYM = dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0');
  renderAccountsAndCards();
}
function xwYMKey(date){ return String(date||'').slice(0,7); }
function xwAccountMonthSpent(a, ym){
  const cur=String(a.currency||'EGP').toUpperCase(); let n=0;
  for(const t of state.transactions||[]){
    if(t.deletedAt||String(t.accountId)!==String(a.id)||xwYMKey(t.date)!==ym||!isActualExpenseTx(t)) continue;
    n+=amountInAccountCurrency(t.amount,t.currency||cur,cur,t.date,t.exchangeRateAtCreation??t.currencyRate);
  }
  return round2(n);
}
function xwAccountMonthIncome(a, ym){
  const cur=String(a.currency||'EGP').toUpperCase(); let n=0;
  for(const t of state.transactions||[]){
    if(t.deletedAt||String(t.accountId)!==String(a.id)||xwYMKey(t.date)!==ym||t.type!=='income') continue;
    n+=amountInAccountCurrency(t.amount,t.currency||cur,cur,t.date,t.exchangeRateAtCreation??t.currencyRate);
  }
  return round2(n);
}
function xwAccountBalanceAt(a, ym){
  const end=dateForMonthDay(ym,31);
  return accountBalance(a,state,ym===today().slice(0,7)?today():end);
}
function xwIsCardTx(t,c){
  if(isCardPurchaseTx(t)) return !t.accountId && String(t.accountLabel||'')===String(c.name);
  return false;
}
function xwCardMonthSpent(c, ym){
  let n=0;
  const opIds=(state.cardOps||[]).filter(o=>String(o.cardId)===String(c.id)).map(o=>String(o.id));
  for(const t of state.transactions||[]){
    if(t.deletedAt||xwYMKey(t.date)!==ym||!xwIsCardTx(t,c)) continue;
    // نفس الحركة محسوبة من cardOps تحت، فمش بنعدها مرتين
    const src=String(t.source||'');
    if(src.startsWith('card-purchase:')){
      const ref=src.slice('card-purchase:'.length);
      if(opIds.some(id=>ref===id||ref.startsWith(id))) continue;
    }
    n+=Number(t.amount)||0;
  }
  for(const o of state.cardOps||[]){
    if(o.deletedAt||String(o.cardId)!==String(c.id)) continue;
    if(o.type==='installment'){ for(const sc of o.schedules||[]){ if(xwYMKey(sc.month)===ym) n+=Number(sc.amount)||0; } }
    else if(xwYMKey(o.date)===ym) n+=Number(o.amount)||0;
  }
  return round2(n);
}
function xwCardOwedAt(c, ym){
  let owed=cardTotalOutstanding(c); const end=ym+'-31';
  for(const t of state.transactions||[]){
    if(t.deletedAt||!t.date||String(t.date)<=end) continue;
    if(xwIsCardTx(t,c)) owed-=Number(t.amount)||0;
    else if(t.type==='credit_payment'){
      const op=(state.cardOps||[]).find(o=>String(o.id)===String(t.linkedCardOpId));
      if((op&&String(op.cardId)===String(c.id))||(!op&&String(t.accountLabel||'')===String(c.name))) owed+=Number(t.amount)||0;
    }
  }
  return round2(owed);
}
function renderAccountsAndCards(){
  const showHidden = (walletToolbarMode === 'hide');
  const allAccounts = (state.accounts || []);
  const allCards = (state.cards || []);
  const visibleAccounts = showHidden ? allAccounts : allAccounts.filter(a => !a.hidden);
  const visibleCards = showHidden ? allCards : allCards.filter(c => !c.hidden);

  // 1.14.0 note 2: the assets/debts/net top strip is deleted;
  // only the accounts section total is still computed here.
  let accountsNet = 0;
  for(const a of allAccounts){
    if(a.hidden || a.includeInTotals === false) continue;
    accountsNet = round2(accountsNet + accountBalance(a));
  }
  /* 2.0.26: card totals are shown in the home cards header
     (home.js mhHomeCardTotals) and in the wallet green card
     below; the old cardAvailTotal/cardDebtTotal/cardDueModeLabel
     elements no longer exist in the page, so their dead writes
     (and the sums only they used) are removed. */
  const accountsTotalEl = document.getElementById('accountsTotal');
  if(accountsTotalEl){
    accountsTotalEl.textContent = maskable(fmtSum(accountsNet));
    accountsTotalEl.className = 'wth-right-total ' + signCls(accountsNet);
  }
  const xwMz = document.documentElement.dataset.theme==='mizan';
  const xwYM = xwWalletYM();
  const xwBar = document.getElementById('walletMonthBar');
  { const lb=document.getElementById('walletPeriodLabel'); if(lb) lb.textContent = formatYMArabic(xwYM); }
  /* كل الثيمات بعمودين (المصروفات/الباقي) وإجمالي القسم تحت كل عمود */
  const sumAccounts = visibleAccounts.filter(a=>a.includeInTotals!==false);
  const sumCards = visibleCards.filter(c=>c.includeInTotals!==false);
  const accSpentSum = round2(sumAccounts.reduce((s,a)=>s+xwAccountMonthSpent(a,xwYM),0));
  const accLeftSum  = round2(sumAccounts.reduce((s,a)=>s+xwAccountBalanceAt(a,xwYM),0));
  const cardSpentSum=round2(sumCards.reduce((s,c)=>s+cardTotalOutstanding(c),0));
  const cardLeftSum=round2(sumCards.reduce((s,c)=>s+cardCurrentAvailable(c),0));
  const xwTrHead = (typeof xwTrIfEn === 'function') ? xwTrIfEn : (x=>x);
  const curYM=today().slice(0,7);
  const balanceLabel=xwYM>curYM?(state.prefs?.lang==='en'?'Projected balance':'الرصيد المتوقع'):xwYM<curYM?(state.prefs?.lang==='en'?'Month-end balance':'رصيد نهاية الشهر'):(state.prefs?.lang==='en'?'Available':'المتاح');
  /* 1.9.0 note 5: header columns in the SAME order and widths as
     the item columns below (السحب then الرصيد/المتاح), short labels,
     x-aligned with the rows (see .wth-col-box in styles.css). */
  /* 2.0.6 note 4: بسيط compact — section headers carry the
     section totals labelled إجمالي السحب / إجمالي المتاح. */
  const mhWTotalLbl = lbl => xwTrHead(lbl);
  const xwHeadCols = (idS,idL,vS,vL,lblL)=>`<div class="wth-col-box"><small>${mhWTotalLbl('السحب')}</small><b class="wth-right-total ${amtCls(vS,'red')}" dir="ltr" id="${idS}">${maskable(fmtNum(vS))}</b></div><div class="wth-col-box wth-col-box--end"><small>${mhWTotalLbl(lblL)}</small><b class="wth-right-total ${signCls(vL)}" dir="ltr" id="${idL}">${maskable(fmtNum(vL))}</b></div>`;
  const ah=document.getElementById('accountsHeadBox'); if(ah) ah.innerHTML=xwHeadCols('accountsSpentTotal','accountsLeftTotal',accSpentSum,accLeftSum,balanceLabel);
  /* 2.0.10: المحفظة بشكل واحد بس — القائمة الواحدة. */
  const mhWAccItems = visibleAccounts.map(a => ({
    id:a.id, name:a.name, kind:a.type, isCard:false, hidden:!!a.hidden,
    currency:a.currency, spent:xwAccountMonthSpent(a,xwYM),
    avail:xwAccountBalanceAt(a,xwYM), availLabel:balanceLabel
  }));
  const mhWCardItems = visibleCards.map(c => ({
    id:c.id, name:c.name, kind:'card', isCard:true, hidden:!!c.hidden,
    currency:c.currency, spent:cardTotalOutstanding(c),
    avail:cardCurrentAvailable(c), availLabel:xwTrHead('المتاح')
  }));
  /* 2.0.37: many rows (e.g. 7 accounts + 6 cards) compact so the
     wallet still fits one page; 11 or fewer keep the usual size */
  document.getElementById('wallet')?.classList.toggle(
    'mh-wallet-many', (mhWAccItems.length + mhWCardItems.length) > 11);

  /* 2.0.15: ترتيب الكارت الأخضر السحب الأول وبعده المتاح
     (نفس ترتيب صفوف القائمة) في الاتجاهين. */
  const mhWGreen = (title, availVal, spentVal) => `
      <section class="mh-wsum mh-wsum-onelist mh-wsum-split mh-wsum-oneline">
        <div class="mh-wsum-ol-row">
          <div class="mh-wsum-title-frame">${title}</div>
          <div class="mh-wsum-ol-box mh-wsum-inner"><small>${xwTrHead('السحب')}</small><b class="mh-wsum-red" dir="ltr">${maskable(fmtNum(spentVal))}</b></div>
          <div class="mh-wsum-ol-box mh-wsum-inner"><small>${mhT('المتاح','Available')}</small><b class="mh-wsum-blue" dir="ltr">${maskable(fmtNum(availVal))}</b></div>
        </div>
      </section>`;
  const mhWTop = document.getElementById('walletStyleTop');
  if(mhWTop){
    mhWTop.innerHTML = mhWGreen(mhT('الحسابات','Accounts'),
      accLeftSum, accSpentSum);
  }
  const mhWOpen = it => walletToolbarMode === 'edit'
    ? (it.isCard ? `openEditCardModal('${escJs(it.id)}')` : `openEditAccountModal('${escJs(it.id)}')`)
    : (it.isCard ? `openCardStatement('${escJs(it.id)}')` : `openAccountStatement('${escJs(it.id)}')`);
  const mhWBtns = it => `
        <button type="button" class="cat-drag-handle wallet-order-handle wallet-left-drag" onclick="event.stopPropagation()" title="اسحب لإعادة الترتيب" aria-label="اسحب لإعادة الترتيب">☰</button>
        <button type="button" class="wallet-row-mode-btn wallet-row-hide-btn" onclick="event.stopPropagation();toggleWalletItemHidden('${it.isCard?'card':'account'}','${escJs(it.id)}')" title="${it.hidden?'إظهار':'إخفاء'}" aria-label="${it.hidden?'إظهار':'إخفاء'}">${it.hidden?'🙈':'👁'}</button>
        <button type="button" class="wallet-row-mode-btn wallet-row-del-btn" onclick="event.stopPropagation();${it.isCard?'deleteCard':'deleteAccount'}('${escJs(it.id)}')" title="حذف" aria-label="حذف">🗑</button>`;
  const mhWCur = it => esc(it.currency || 'EGP') === 'EGP' ? ''
    : `<small class="mh-wcur">${esc(it.currency)}</small>`;

  const mhWRenderItem = it => {
    const base = `listitem wallet-order-row ${it.isCard?'wallet-card-two-col ':''}${it.hidden?'is-hidden-item':''}`;
    /* 2.0.31 note 7: no kind word/badge/lamp on wallet rows */
      return `<div class="${base} mh-wone-row" data-cat-name="${esc(it.id)}" onclick="${mhWOpen(it)}">
        <span class="mh-wone-who"><span class="mh-wone-logo mh-brand-ico" aria-hidden="true">${mhLogoWrap(it.name,it.kind,it.isCard,'',true)}</span>
        <span class="mh-wone-main"><span class="mh-wone-name-line"><b data-xw-raw>${esc(it.name)}</b></span>${mhWCur(it)}</span></span>
        <span class="mh-wone-nums">
          <span class="mh-wone-col" aria-label="${xwTrHead('السحب')}"><b class="red" dir="ltr">${maskable(fmtNum(it.spent))}</b></span>
          <span class="mh-wone-col" aria-label="${it.availLabel}"><b class="${signCls(it.avail) || 'blue'}" dir="ltr">${maskable(fmtNum(it.avail))}</b></span>
        </span>
        ${mhWBtns(it)}
      </div>`;
  };

  const accList = document.getElementById('accountsList');
  if(accList){
    accList.innerHTML = mhWAccItems.length
      ? `<div id="accountsNativeReorder">${mhWAccItems.map(mhWRenderItem).join('')}</div>`
      : (allAccounts.length
        ? '<div class="empty xw-empty-state"><p>كل الحسابات مخفية حالياً. لإظهارها افتح قائمة المحفظة واختار «إخفاء / إظهار».</p><button type="button" class="primary xw-empty-add-btn mh-empty-add-acc" onclick="openAddAccountFullModal()" aria-label="إضافة حساب">+ إضافة حساب</button></div>'
        : '<div class="empty xw-empty-state"><p>لا توجد حسابات مسجلة بعد.</p><button type="button" class="primary xw-empty-add-btn mh-empty-add-acc" onclick="openAddAccountFullModal()" aria-label="إضافة حساب">+ إضافة حساب</button></div>');
    if(typeof initDragReorderContainer === 'function' && mhWAccItems.length){
      initDragReorderContainer(document.getElementById('accountsNativeReorder'), '.wallet-order-row', '.wallet-order-handle', ids => reorderWalletItems('account', ids));
    }
  }
  const cardsBlock = document.getElementById('walletCardsBlock');
  if(cardsBlock){
    cardsBlock.innerHTML =
      mhWGreen(mhT('البطاقات','Cards'),
        cardLeftSum, cardSpentSum) +
      `<div class="wallet-section-card mh-wcards-card"><div class="wallet-section-body">` +
      (mhWCardItems.length
        ? `<div id="cardsNativeReorder">${mhWCardItems.map(mhWRenderItem).join('')}</div>`
        : '<div class="empty xw-empty-state"><p>لا توجد بطاقات مسجلة بعد.</p><button type="button" class="primary xw-empty-add-btn mh-empty-add-card" onclick="openAddCardFullModal()" aria-label="إضافة بطاقة">+ إضافة بطاقة</button></div>') +
      `</div></div>`;
    if(typeof initDragReorderContainer === 'function' && mhWCardItems.length){
      initDragReorderContainer(document.getElementById('cardsNativeReorder'), '.wallet-order-row', '.wallet-order-handle', ids => reorderWalletItems('card', ids));
    }
  }
}

function cardOperationHasPayments(op){
  if(!op)return false;
  const fieldsPaid=Number(op.paid||0)>0 || Number(op.feePaid||0)>0 || (op.schedules||[]).some(sc=>Number(sc.paid||0)>0);
  const linkedPayment=(state.transactions||[]).some(t=>!t.deletedAt&&String(t.linkedCardOpId||'')===String(op.id)&&Number(t.settledAmount??t.amount)>0);
  const linkedPaymentRecord=(state.cardPayments||[]).some(p=>String(p.cardOpId||'')===String(op.id)&&Number(p.amount)>0);
  return fieldsPaid||linkedPayment||linkedPaymentRecord;
}
function cardOperationFinancialTermsChanged(op,nextAmount,nextDate){
  if(!op)return false;
  const amountChanged=Math.abs((Number(op.amount)||0)-(Number(nextAmount)||0))>0.000001;
  const dateChanged=String(op.date||'').slice(0,10)!==String(nextDate||'').slice(0,10);
  return amountChanged||dateChanged;
}
function canEditCardOperationFinancials(op,nextAmount,nextDate){
  return !cardOperationHasPayments(op)||!cardOperationFinancialTermsChanged(op,nextAmount,nextDate);
}
function canEditCardOperationTerms(op,next={}){
  if(!cardOperationHasPayments(op))return true;
  if(cardOperationFinancialTermsChanged(op,next.amount,next.date))return false;
  if(op.type==='installment'){
    if(next.months!==undefined&&Number(next.months)!==Number(op.months||12))return false;
    if(next.monthlyRate!==undefined&&Math.abs(Number(next.monthlyRate)-Number(next.currentMonthlyRate))>0.000001)return false;
    if(next.adminRate!==undefined&&Math.abs(Number(next.adminRate)-Number(next.currentAdminRate))>0.000001)return false;
  }
  return true;
}

function recalculateInstallmentOpWithTerms(op, card, monthlyRateDecimal, adminRateDecimal){
  if(op.type !== 'installment') return;
  const amount = Number(op.amount)||0;
  const months = Number(op.months)||12;
  const nums = computeCardInstallmentNumbers(card, amount, months, monthlyRateDecimal, adminRateDecimal);
  const { interest, fee, base } = nums;
  const purchaseYM = op.purchaseMonth || String(op.date||today()).slice(0,7);
  const oldPaidByMonth = {};
  (op.schedules||[]).forEach(sc=>{ oldPaidByMonth[sc.month] = Number(sc.paid)||0; });
  const built = buildInstallmentSchedulesForCard(card, purchaseYM, months, base, fee, nums.principalAndInterest);
  op.purchaseMonth = purchaseYM;
  op.monthlyRate=nums.monthlyRate;op.adminRate=nums.adminRate;
  op.interest = interest;
  op.adminFee = fee;
  op.installment = base;
  op.total = round2(amount + interest + fee);
  op.feeMonth = built.feeYM;
  op.feeDue = fee;
  op.schedules = built.schedules.map(sc=>({
    ...sc,
    paid: Math.min(sc.amount, oldPaidByMonth[sc.month]||0)
  }));
}

function openEditCardModal(cardId){ if(typeof openEditCardFullModal==='function'){ openEditCardFullModal(cardId); return; }
  const card = state.cards.find(c=>c.id===cardId);
  if(!card) return;
  const curAvail = cardCurrentAvailable(card);
  const terms = card.terms || {};
  const termMonths = [3,6,9,12,15,18,24,36];
  const termsRowsHtml = termMonths.map(m=>{
    const t = terms[m] || {monthlyRate:0, adminRate:0};
    const irPct = round2((Number(t.monthlyRate)||0) * 100);
    const feePct = round2((Number(t.adminRate)||0) * 100);
    return `<div class="c-row u-minh-38px u-p-4px-8px">
      <label>${m} شهر</label>
      <div class="u-gap-6px u-w-62" style="display:flex">
        <input class="u-w-50" id="edIr${m}" type="number" step="0.01" value="${irPct}" placeholder="فائدة %">
        <input class="u-w-50" id="edFee${m}" type="number" step="0.01" value="${feePct}" placeholder="رسوم %">
      </div>
    </div>`;
  }).join('');

  const formHtml = `
    <div class="c-list">
      <div class="c-row"><label>اسم البطاقة</label><input id="edCardName" value="${esc(card.name)}"></div>
      <input type="hidden" id="edCardCurrency" value="EGP">
      <div class="c-row"><label>الحد الائتماني (EGP)</label><input id="edCardLimit" type="number" step="0.01" value="${Number(card.limit)||0}"></div>
      <div class="c-row"><label>الرصيد المتاح (EGP)</label><input id="edCardAvail" type="number" step="0.01" value="${curAvail}"></div>
      <div class="c-row"><label>يوم السداد</label><input id="edCardPayDay" type="number" min="1" max="28" value="${card.payDay||3}"></div>
    </div>
    <div class="u-mt-8px"><button type="button" class="smallbtn u-w-100 u-h-34px u-bdc-var-blue u-c-var-blue" onclick="openConvertCardToAccountModal('${escJs(card.id)}')">🏦 تحويل هذه البطاقة إلى حساب عادي</button></div>
    <details class="fold u-mt-8px" open>
      <summary><span class="ic-txt"><i>%</i><span>تعديل نظام التقسيط للبطاقة</span></span><span>▼</span></summary>
      <div class="fold-body">
        <div class="u-gtc-38-31-31 u-p-4px-8px-8px u-fs-var-fs-micro u-c-var-mint u-bdb-1px-solid-var-line u-mb-6px" style="display:grid">
          <span>المدة</span>
          <span class="u-ta-center">الفائدة الشهرية %</span>
          <span class="u-ta-center">الرسوم الإدارية %</span>
        </div>
        <div class="c-list">${termsRowsHtml}</div>
      </div>
    </details>
  `;

  showAppCustomForm('تعديل البطاقة — ' + card.name, formHtml, ()=>{
    const nm = val('edCardName').trim();
    const lim = num('edCardLimit');
    const av = num('edCardAvail');
    if(!nm || lim <= 0){ toast('أكمل اسم البطاقة والحد الائتماني'); return false; }
    const requestedCurrency='EGP';

    const newTerms = {...(card.terms||{})};
    let termsChanged = false;
    termMonths.forEach(m=>{
      const oldT = (card.terms||{})[m] || {monthlyRate:0, adminRate:0};
      const newIr = percentToRate(num('edIr'+m));
      const newFee = percentToRate(num('edFee'+m));
      if(Math.abs(newIr - (oldT.monthlyRate||0)) > 0.00001 || Math.abs(newFee - (oldT.adminRate||0)) > 0.00001){
        termsChanged = true;
      }
      newTerms[m] = { monthlyRate: newIr, adminRate: newFee };
    });

    const hasExistingInstOps = state.cardOps.some(o=>o.cardId===card.id && o.type==='installment');
    card.name = nm;
    card.currency = requestedCurrency;
    const _limWasUnknown = !!card.limitUnknown;
    card.limit = lim;
    card.payDay = num('edCardPayDay') || 3;
    const opsOut = cardOpsOutstandingFor(card.id);
    if(_limWasUnknown){ if(lim>0) delete card.limitUnknown; }
    else card.balance = round2(Math.max(0, lim - av - opsOut));
    card.terms = newTerms;

    if(termsChanged && hasExistingInstOps){
      setTimeout(()=>{
        const askHtml = `
          <p class="hint u-m-0-0-12px u-fs-var-fs-caption u-c-var-text">تم تغيير نظام التقسيط للبطاقة. هل تريد تطبيق التعديل على:</p>
          <div class="u-fxd-column u-gap-8px" style="display:flex">
            <button type="button" class="primary" onclick="applyCardTermsScope('${escJs(card.id)}', 'new_only')">المعاملات الجديدة فقط</button>
            <button type="button" class="secondary u-bdc-var-mint u-c-var-mint" onclick="applyCardTermsScope('${escJs(card.id)}', 'all')">الجديدة والحالية غير المسددة فقط</button>
            <small class="hint">لن يعاد احتساب أي عملية عليها سداد سابق؛ حفاظاً على سجل المبالغ المسددة.</small>
          </div>
        `;
        showAppCustomForm('نطاق تطبيق نظام التقسيط', askHtml, null, true);
      }, 80);
      return true;
    }

    syncCardInstallmentsToCommitments();
    persist();
    toast('تم تعديل البطاقة ✓');
    return true;
  });
}

function applyCardTermsScope(cardId, scope){
  const card = state.cards.find(c=>String(c.id)===String(cardId));
  let recalculated=0,skippedPaid=0;
  if(card && scope === 'all'){
    state.cardOps.filter(o=>String(o.cardId)===String(cardId) && o.type==='installment').forEach(op=>{
      if(cardOperationHasPayments(op)){skippedPaid++;return;}
      const m = Number(op.months)||12;
      const trm = (card.terms||{})[m] || {monthlyRate:0, adminRate:0};
      recalculateInstallmentOpWithTerms(op, card, trm.monthlyRate||0, trm.adminRate||0);
      syncInstallmentTransactionRows(op,card);
      recalculated++;
    });
  }
  syncCardInstallmentsToCommitments();
  closeAppDialog();
  persist();
  if(scope==='all')toast(`تم تحديث ${recalculated} عملية غير مسددة وتجاهل ${skippedPaid} عملية لها سداد سابق ✓`);
  else toast('تم حفظ النظام للمعاملات الجديدة فقط ✓');
}

function cardDeletionReferences(cardId){
  const id=String(cardId);
  const opIds=new Set((state.cardOps||[]).filter(o=>String(o.cardId)===id).map(o=>String(o.id)));
  const payments=(state.cardPayments||[]).filter(x=>String(x.cardId)===id||opIds.has(String(x.cardOpId||x.opId||'')));
  const payIds=new Set(payments.map(x=>String(x.id)));
  const commitmentIds=new Set((state.commitments||[]).filter(x=>opIds.has(String(x.cardOpId||''))).map(x=>String(x.id)));
  const commitmentPayIds=new Set((state.commitmentPayments||[]).filter(x=>commitmentIds.has(String(x.commitmentId||''))).map(x=>String(x.id)));
  const matches=t=>String(t.cardId||'')===id||opIds.has(String(t.linkedCardOpId||''))||payIds.has(String(t.linkedCardPaymentRecordId||''))||commitmentPayIds.has(String(t.linkedCommitmentPaymentId||''))||(String(t.source||'').startsWith('card-purchase:')&&opIds.has(String(t.source).slice('card-purchase:'.length)));
  return {opIds,payIds,commitmentIds,commitmentPayIds,matches};
}
function deleteCard(cardId){
  const card=(state.cards||[]).find(c=>String(c.id)===String(cardId));if(!card)return;
  showAppConfirm('حذف البطاقة','هل تريد متابعة حذف البطاقة؟ سيتم حفظ نسخة استعادة قبل أي حذف.',()=>{
    const refs=cardDeletionReferences(cardId);
    const hasData=refs.opIds.size||refs.payIds.size||(state.transactions||[]).some(refs.matches)||Math.abs(Number(card.balance)||0)>0.000001;
    const perform=async()=>{
      const success=await runCriticalWalletAction('قبل حذف البطاقة وسجلاتها',()=>{
        const current=cardDeletionReferences(cardId);
        const exists=state.cards.some(c=>String(c.id)===String(cardId));if(!exists)throw new Error('البطاقة غير موجودة');
        // Retain ambiguous old records rather than guessing their owner from a title.
        state.cardPayments=(state.cardPayments||[]).filter(x=>!current.payIds.has(String(x.id)));
        state.transactions=(state.transactions||[]).filter(t=>!current.matches(t));
        state.commitmentPayments=(state.commitmentPayments||[]).filter(x=>!current.commitmentPayIds.has(String(x.id)));
        state.commitments=(state.commitments||[]).filter(x=>!current.commitmentIds.has(String(x.id)));
        state.cardOps=(state.cardOps||[]).filter(o=>!current.opIds.has(String(o.id)));
        state.cards=state.cards.filter(c=>String(c.id)!==String(cardId));
        if(typeof auditRecord==='function')auditRecord('حذف','بطاقة',cardId,card,null);
        if(typeof syncCardInstallmentsToCommitments==='function')syncCardInstallmentsToCommitments();
      });
      if(success)toast('تم حذف البطاقة وسجلاتها المحددة بالمعرفات مع نسخة استعادة ✓');
    };
    if(hasData)setTimeout(()=>showAppConfirm('تأكيد حذف البطاقة وسجلاتها',`حذف «${card.name}» سيحذف عملياتها وسداداتها المرتبطة بالمعرفات ويغيّر الأرصدة التاريخية للحسابات. لن تُحذف سجلات اعتماداً على تشابه الاسم. يمكن استعادة النسخة الكاملة من النسخ المحلية. هل تريد المتابعة؟`,perform,true),60);
    else perform();
  },true);
}

function openEditCardOpModal(opId){
  const op = state.cardOps.find(o=>o.id===opId);
  if(!op) return;
  const card = state.cards.find(c=>c.id===op.cardId);
  const isInst = op.type === 'installment';
  const curMonths = Number(op.months)||12;
  const curTerm = (card?.terms||{})[curMonths] || {monthlyRate:0, adminRate:0};
  const curIrPct = Number.isFinite(op.monthlyRate)?op.monthlyRate*100:op.amount && curMonths ? round2(((Number(op.interest)||0) / (Number(op.amount) * curMonths)) * 100) : round2((curTerm.monthlyRate||0)*100);
  const curFeePct = Number.isFinite(op.adminRate)?op.adminRate*100:op.amount ? round2(((Number(op.adminFee)||0) / Number(op.amount)) * 100) : round2((curTerm.adminRate||0)*100);

  const formHtml = `
    <div class="c-list">
      <div class="c-row"><label>وصف العملية</label><input id="edOpTitle" value="${esc(op.title)}"></div>
      <div class="c-row"><label>المبلغ الأصلي</label><input id="edOpAmount" type="number" step="0.01" value="${Number(op.amount)||0}"></div>
      <div class="c-row"><label>شهر الشراء</label><input id="edOpPurchaseYM" type="month" value="${esc(op.purchaseMonth || monthKey(op.date) || selected())}"></div>
      ${isInst ? `
        <div class="c-row"><label>مدة التقسيط</label>
          <select id="edOpMonths">
            ${[3,6,9,12,15,18,24,36].map(m=>`<option value="${m}" ${curMonths===m?'selected':''}>${m} شهر</option>`).join('')}
          </select>
        </div>
        <div class="c-row"><label>الفائدة الشهرية %</label><input id="edOpIrPct" type="number" step="0.01" value="${curIrPct}"></div>
        <div class="c-row"><label>الرسوم الإدارية %</label><input id="edOpFeePct" type="number" step="0.01" value="${curFeePct}"></div>
      ` : ''}
    </div>
    <p class="hint">التعديل هنا يقتصر على هذه المعاملة فقط.</p>
  `;
  showAppCustomForm('تعديل معاملة البطاقة', formHtml, ()=>{
    const title = val('edOpTitle').trim();
    const amount = num('edOpAmount');
    const pYM = val('edOpPurchaseYM') || op.purchaseMonth || selected();
    if(!title || amount <= 0){ toast('أدخل الوصف والمبلغ بشكل صحيح'); return false; }
    const nextDate = dateForMonthDay(pYM,String(op.date||'01').slice(8,10)||'01');
    const nextTerms = {amount,date:nextDate};
    if(isInst&&(['edOpIrPct','edOpFeePct'].some(key=>num(key)<0||num(key)>100))){toast('أدخل نسبة صحيحة بين 0 و100');return false;}
    if(isInst){
      nextTerms.months=num('edOpMonths')||12;
      nextTerms.monthlyRate=percentToRate(num('edOpIrPct'));
      nextTerms.adminRate=percentToRate(num('edOpFeePct'));
      nextTerms.currentMonthlyRate=curIrPct/100;
      nextTerms.currentAdminRate=curFeePct/100;
    }
    if(!canEditCardOperationTerms(op,nextTerms)){
      toast('لا يمكن تغيير مبلغ أو تاريخ أو شروط التقسيط بعد تسجيل سداد؛ ألغِ سجلات السداد أولاً');
      return false;
    }
    let operationCurrencySnapshot;
    try{
      const currency=String(op.currency||card?.currency||'EGP').toUpperCase();
      operationCurrencySnapshot=transactionCurrencySnapshot(amount,currency,nextDate);
    }catch(error){toast(error?.message||'تعذر تثبيت سعر صرف عملية البطاقة');return false;}

    const changed=cardOperationFinancialTermsChanged(op,amount,nextDate)||(isInst&&(Number(op.months)!==Number(nextTerms.months)||Math.abs(nextTerms.monthlyRate-nextTerms.currentMonthlyRate)>1e-9||Math.abs(nextTerms.adminRate-nextTerms.currentAdminRate)>1e-9));
    op.title = title;
    op.amount = amount;
    op.purchaseMonth = pYM;
    op.date = nextDate;
    Object.assign(op,operationCurrencySnapshot);
    op.dueDate = card ? dueDateFor(card, op.date) : op.dueDate;

    if(isInst&&changed){
      const months = num('edOpMonths') || 12;
      const irDec = percentToRate(num('edOpIrPct'));
      const feeDec = percentToRate(num('edOpFeePct'));
      op.months = months;
      recalculateInstallmentOpWithTerms(op, card, irDec, feeDec);
    }

    const linkedTx = state.transactions.find(tx=>tx.source==='card-purchase:'+op.id);
    if(isInst&&cardPurchaseRows(op.id).some(isSplitInstallmentRow)){syncInstallmentTransactionRows(op,card);}
    else if(linkedTx){
      linkedTx.title = 'شراء بالبطاقة - ' + title;
      linkedTx.amount = amount;
      linkedTx.date = op.date;
      Object.assign(linkedTx,operationCurrencySnapshot);
    }
    syncCardInstallmentsToCommitments();
    persist();
    refreshSecondaryFeeds();
    toast('تم تعديل المعاملة ✓');
    return true;
  });
}

function deleteCardOp(opId){
  showAppConfirm('حذف عملية البطاقة','سيتم حفظ نسخة استعادة قبل حذف العملية وأقساطها. هل تريد المتابعة؟',async()=>{
    const success=await withUndoableDeletion('قبل حذف عملية البطاقة',()=>deleteCardPurchaseGroup(opId),'تم حذف العملية وجميع أقساطها ✓');
    if(success)refreshSecondaryFeeds();
  },true);
}
/* 2.0.26: the statement closing day (يوم إغلاق الكشف) decides which
   statement a purchase lands in. A purchase on/before the closing
   day is in that month's statement; after it, the next month's.
   The due date is the first payment day strictly after the
   statement closes (same month when payDay is after the closing
   day, otherwise the following month). Closing/payment days are
   clamped to the month's last day, so 31 in February means the
   28th/29th. Before this, closing day was ignored and every
   purchase was due the next month. */
function dueDateFor(card,date){
  const d=new Date(String(date).slice(0,10)+'T12:00:00');
  if(isNaN(d))return String(date||'').slice(0,10);
  const closeDay=Math.min(31,Math.max(1,Math.trunc(Number(card?.statementDay)||1)));
  const payDay=Math.min(31,Math.max(1,Math.trunc(Number(card?.payDay)||3)));
  const ymOf=(y,m)=>{const t=new Date(y,m-1,1);
    return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0');};
  let sy=d.getFullYear(), sm=d.getMonth()+1;
  const closingThisMonth=dateForMonthDay(ymOf(sy,sm),closeDay);
  if(String(date).slice(0,10)>closingThisMonth){sm++;if(sm>12){sm=1;sy++;}}
  const closing=dateForMonthDay(ymOf(sy,sm),closeDay);
  for(let off=0;off<3;off++){
    const due=dateForMonthDay(ymOf(sy,sm+off),payDay);
    if(due>closing)return due;
  }
  return dateForMonthDay(ymOf(sy,sm+1),payDay);
}

/* 2.0.27: purchases recorded before 2.0.26 stored a dueDate that
   ignored the statement closing day. Recompute it for purchases
   that still owe money, so their due month matches the statement
   they actually land in. Fully paid purchases keep their stored
   dueDate as the historical record, and installment schedules are
   plan terms (their months are not touched). Idempotent: a second
   run changes nothing. Returns how many due dates moved. */
function migrateOldCardPurchaseDueDates(wallet,force){
  if(!wallet||!Array.isArray(wallet.cardOps)||!Array.isArray(wallet.cards))return 0;
  /* 2.0.28: one-time marker. Without it every boot recomputed unpaid
     due dates, silently overwriting any due date the user had set by
     hand after the migration. Explicit events (card terms edit, mmbak
     import) pass force so new/changed terms still recompute. */
  if(!force&&Number(wallet.cardDueDateMigrationV1)>=1)return 0;
  let changed=0;
  for(const op of wallet.cardOps){
    if(!op||op.type!=='swipe'||op.deletedAt)continue;
    if(!((Number(op.amount)||0)-(Number(op.paid)||0)>0.005))continue;
    const date=String(op.date||'').slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
    /* 2.0.29: validate the calendar day directly. dateForMonthDay throws
       on a month outside 1-12, so one corrupt unpaid purchase (e.g.
       2026-13-05) in the saved wallet blocked boot on every open.
       Skip the bad record instead; its stored dueDate is left as-is. */
    const yy=+date.slice(0,4),mm=+date.slice(5,7),dd=+date.slice(8,10);
    if(mm<1||mm>12||dd<1||dd>new Date(yy,mm,0).getDate())continue;
    const card=wallet.cards.find(c=>String(c.id)===String(op.cardId));
    if(!card)continue;
    const due=dueDateFor(card,date);
    if(due&&due!==String(op.dueDate||'').slice(0,10)){op.dueDate=due;changed++;}
  }
  wallet.cardDueDateMigrationV1=1;
  return changed;
}

/* =========================================================
   #6: COMMITMENTS PAGE (الالتزامات)
   - 6.1 & 6.2 جميع المستحقات: Add Amount column (المبلغ) & change "التزامات شهرية" to "شهري"
   ========================================================= */
function refreshCommitmentCurrencyPickers(){
  const preferred=String(state.prefs?.defaultCurrency||'EGP').toUpperCase();
  for(const id of ['defCurrency','monCurrency']){
    const el=document.getElementById(id);if(!el||typeof managementCurrencyOptions!=='function')continue;
    const current=String(el.value||preferred).toUpperCase();
    el.innerHTML=managementCurrencyOptions(current);
    if(!Array.from(el.options||[]).some(o=>String(o.value).toUpperCase()===current))el.value=preferred;
  }
}

function recalcMonthlyCommitmentEnd(){
  const startYM = val('comStartVal') || selected();
  const dur = Math.max(1, Math.round(num('monDuration') || 12));
  const endYM = addMonthsYM(startYM, dur - 1);
  setv('comEndVal', endYM);
  setv('comEndAutoLabel', formatYMArabic(endYM));
}

/* ---- Original app.js lines 3376-3429 ---- */

/* ---- Original app.js lines 3453-3768 ---- */
function getUnifiedMonthlyDues(m){
  syncCardInstallmentsToCommitments();
  const items = [];
  let totalDue = 0;
  const conversionErrors = [];
  const addDueItem = (item, amount, currency, date) => {
    const code=String(currency||'EGP').toUpperCase();
    const dueDate=String(date||`${m}-01`).slice(0,10);
    const currentDate=typeof today==='function'?String(today()).slice(0,10):new Date().toISOString().slice(0,10);
    // Current/future obligations use the latest available quote; historical months use the due-date quote.
    const conversionDate=String(m)>=currentDate.slice(0,7)?currentDate:dueDate;
    const normalized={...item,currency:code,fxRateDate:conversionDate};
    items.push(normalized);
    try{
      const base=typeof amountToBase==='function'?amountToBase(amount,code,undefined,conversionDate):Number(amount)||0;
      totalDue=round2(totalDue+base);
      normalized.baseAmount=base;
    }catch(error){
      conversionErrors.push({currency:code,date:conversionDate,message:error?.message||'سعر الصرف غير متاح'});
      normalized.baseAmount=null;
    }
  };

  const deferredList = (state.commitments||[]).filter(c => c.freq === 'once' && ((c.dueDate && String(c.dueDate).slice(0,7) === m) || (!c.dueDate && c.start === m)));
  for(const c of deferredList){
    const amt = round2(Number(c.amount)||0);
    const paid = round2((state.commitmentPayments||[]).filter(p=>p.commitmentId===c.id).reduce((s,p)=>s+(Number(p.amount)||0),0));
    const rem = round2(Math.max(0, amt - paid));
    addDueItem({
      uid: c.id, kind: 'commitment', categoryType: 'مستحق', title: c.title,
      sub: c.dueDate ? `استحقاق: ${formatYMArabic(String(c.dueDate).slice(0,7))}` : 'مرة واحدة',
      amount: amt, paid, remaining: rem
    },amt,c.currency||'EGP',c.dueDate||`${m}-01`);
  }

  const monthlyList = (state.commitments||[]).filter(c => (c.freq||'monthly') === 'monthly' && !c.cardOpId && c.txType !== 'income' && commitmentDue(c, m));
  for(const c of monthlyList){
    const amt = round2(Number(c.amount)||0);
    const paid = round2((state.commitmentPayments||[]).filter(p=>p.commitmentId===c.id && p.month===m).reduce((s,p)=>s+(Number(p.amount)||0),0));
    const rem = round2(Math.max(0, amt - paid));
    addDueItem({
      uid: c.id, kind: 'commitment', categoryType: 'شهري', title: c.title,
      sub: `${formatYMArabic(c.start)} ← ${formatYMArabic(c.end)}`,
      amount: amt, paid, remaining: rem
    },amt,c.currency||'EGP',`${m}-01`);
  }

  for(const op of (state.cardOps||[])){
    const card = state.cards.find(x=>x.id===op.cardId);
    const cName = card?.name || 'بطاقة';
    const currency=String(op.currency||card?.currency||'EGP').toUpperCase();
    if(op.type === 'swipe'){
      const dueYM = op.dueDate ? op.dueDate.slice(0,7) : addMonthsYM(op.purchaseMonth || monthKey(op.date), 1);
      if(dueYM === m){
        const amt = round2(Number(op.amount)||0);
        const paid = round2(Number(op.paid)||0);
        const rem = round2(Math.max(0, amt - paid));
        addDueItem({uid:op.id,kind:'card_swipe',opId:op.id,categoryType:cName,title:op.title,sub:'شراء كامل',amount:amt,paid,remaining:rem},amt,currency,`${m}-01`);
      }
    } else if(op.type === 'installment'){
      if(op.feeMonth === m && (Number(op.feeDue)||0) > 0){
        const amt = round2(Number(op.feeDue)||0);
        const paid = round2(Number(op.feePaid)||0);
        const rem = round2(Math.max(0, amt - paid));
        addDueItem({uid:op.id+':fee',kind:'card_fee',opId:op.id,categoryType:xwPick('رسوم '+cName,'Fee · '+cName),title:`رسوم: ${op.title}`,sub:`تقسيط ${op.months} شهر`,amount:amt,paid,remaining:rem},amt,currency,`${m}-01`);
      }
      (op.schedules||[]).forEach((sc,idx)=>{
        if(sc.month === m){
          const amt = round2(Number(sc.amount)||0);
          const paid = round2(Number(sc.paid)||0);
          const rem = round2(Math.max(0, amt - paid));
          addDueItem({uid:`${op.id}:inst:${m}`,kind:'card_inst',opId:op.id,month:m,categoryType:xwPick('قسط '+cName,'Installment · '+cName),title:op.title,sub:`قسط ${idx+1} من ${op.months}`,amount:amt,paid,remaining:rem},amt,currency,`${m}-01`);
        }
      });
    }
  }

  return {items,totalDue:conversionErrors.length?null:round2(totalDue),conversionErrors};
}

function duePaymentTargetCurrency(kind,uid,opId){
  if(kind==='commitment')return String((state.commitments||[]).find(x=>String(x.id)===String(uid))?.currency||'EGP').toUpperCase();
  return String((state.cards||[]).find(c=>String(c.id)===String((state.cardOps||[]).find(o=>String(o.id)===String(opId))?.cardId))?.currency||'EGP').toUpperCase();
}
function duePaymentRemaining(kind,entityId,opId,month){
  if(kind==='commitment'){
    const commitment=(state.commitments||[]).find(x=>String(x.id)===String(entityId));
    if(!commitment)return 0;
    const paid=(state.commitmentPayments||[]).filter(p=>String(p.commitmentId)===String(entityId)&&((commitment.freq==='once')||String(p.month||'')===String(month||''))).reduce((sum,p)=>sum+(Number(p.amount)||0),0);
    return round2(Math.max(0,(Number(commitment.amount)||0)-paid));
  }
  const op=(state.cardOps||[]).find(x=>String(x.id)===String(opId));
  if(!op)return 0;
  if(kind==='card_swipe')return round2(Math.max(0,(Number(op.amount)||0)-(Number(op.paid)||0)));
  if(kind==='card_fee')return round2(Math.max(0,(Number(op.feeDue)||0)-(Number(op.feePaid)||0)));
  if(kind==='card_inst'){
    const schedule=(op.schedules||[]).find(x=>String(x.month)===String(month));
    return schedule?round2(Math.max(0,(Number(schedule.amount)||0)-(Number(schedule.paid)||0))):0;
  }
  return 0;
}
function updateDuePaymentFxPreview(kind,uid,opId){
  const preview=document.getElementById('payDueFxPreview');if(!preview)return;
  const sourceId=val('payDueAccSel');
  const source=state.accounts.find(a=>String(a.id)===String(sourceId));
  if(!source){preview.style.display='none';return;}
  const sourceCurrency=String(source.currency||'EGP').toUpperCase();
  const targetCurrency=duePaymentTargetCurrency(kind,uid,opId);
  if(sourceCurrency===targetCurrency){preview.style.display='none';return;}
  const amount=num('payDueAmtInp');
  const payDate=val('payDueDateInp')||today();
  try{
    const debit=convertCurrencyAmount(amount,targetCurrency,sourceCurrency,payDate);
    preview.textContent=amount>0?`سيُخصم من الحساب: ${fmt(debit)} ${sourceCurrency} مقابل ${fmt(amount)} ${targetCurrency}`:`سيتم التحويل من ${targetCurrency} إلى ${sourceCurrency} بسعر الصرف المسجل`;
    preview.style.color='var(--muted)';
  }catch(err){preview.textContent=err.message;preview.style.color='var(--red)';}
  preview.style.display='block';
}
function openPayDueDialog(kind, entityId, opId, month, defaultAmt, itemTitle){
  const m = month || selected();
  defaultAmt=duePaymentRemaining(kind,entityId,opId,m);
  if(defaultAmt <= 0){
    toast('مسدد بالكامل ✓ (احذف معاملة السداد من المعاملات اليومية لإلغاء السداد)');
    return;
  }
  const targetCurrency='EGP';
  const defAcc = state.prefs?.defaultAccount || state.accounts[0]?.id || '';
  const accOpts = state.accounts.map(a=>`<option value="${a.id}" ${a.id===defAcc?'selected':''}>${esc(a.name)} (${fmt(accountBalance(a))} ${esc(a.currency||'EGP')})</option>`).join('') || '<option value="">كاش</option>';

  const formHtml = `
    <div class="c-list">
      <div class="c-row"><label>البند</label><input class="u-c-var-mint" value="${esc(itemTitle)}" readonly></div>
      <div class="c-row"><label>السداد من حساب</label><select id="payDueAccSel">${accOpts}</select></div>
      <div class="c-row" onclick="openNativeInputPicker('payDueDateInp')"><label>تاريخ السداد</label><div class="picker-trigger"><b id="payDueDateDisp" dir="ltr">${formatDateDMY(today())}</b><input id="payDueDateInp" type="hidden" value="${today()}" onchange="document.getElementById('payDueDateDisp').textContent=formatDateDMY(this.value)"></div></div>
      <div class="c-row"><label>المبلغ المسدد (${esc(targetCurrency)})</label><input id="payDueAmtInp" type="number" step="0.01" value="${defaultAmt}"></div>
    </div>
    <p class="hint">كل مبالغ المحفظة بالجنيه المصري؛ المبلغ المدخل هو نفسه الذي سيُخصم من الحساب.</p>
  `;

  showAppCustomForm('تسجيل سداد مستحق', formHtml, ()=>{
    const accId = val('payDueAccSel') || null;
    const payDate = val('payDueDateInp') || today();
    const payAmt = round2(num('payDueAmtInp'));
    if(payAmt <= 0){ toast('أدخل مبلغ السداد بشكل صحيح'); return false; }
    const remainingNow=duePaymentRemaining(kind,entityId,opId,m);
    if(payAmt>remainingNow+0.000001){toast(`المبلغ أكبر من المتبقي المستحق (${fmt(remainingNow)} ${targetCurrency})`);return false;}
    const sourceAccount=state.accounts.find(a=>String(a.id)===String(accId));
    if(!sourceAccount){toast('اختر حساب السداد');return false;}
    const sourceCurrency='EGP';
    let sourceAmount,paymentSnapshot;
    try{
      sourceAmount=convertCurrencyAmount(payAmt,targetCurrency,sourceCurrency,payDate);
      paymentSnapshot={...transactionCurrencySnapshot(sourceAmount,sourceCurrency,payDate),baseAmount:amountToBase(payAmt,targetCurrency,payDate)};
    }catch(err){toast(err.message);return false;}
    const nowTs = Date.now();

    if(kind === 'commitment'){
      const c = state.commitments.find(x=>x.id===entityId);
      if(!c) return false;
      const payRecId = uid('cmp');
      state.commitmentPayments.push({
        id: payRecId,
        commitmentId: c.id,
        month: m,
        amount: payAmt,
        currency:targetCurrency,
        accountAmount:sourceAmount,
        accountCurrency:sourceCurrency,
        date: payDate,
        accountId: accId
      });
      state.transactions.push({
        id: uid('com-pay'),
        type: 'expense',
        title: 'سداد ' + c.title,
        category: c.type || 'التزامات',
        amount: sourceAmount,
        date: payDate,
        currency:sourceCurrency,
        ...paymentSnapshot,
        settledAmount:payAmt,
        settledCurrency:targetCurrency,
        accountId: accId,
        source: 'commitment-payment',
        linkedCommitmentPaymentId: payRecId,
        createdAt: nowTs
      });
      persist();
      toast('تم تسجيل السداد وخصمه من الحساب ✓');
      return true;
    }

    const op = state.cardOps.find(o=>o.id===opId);
    if(!op) return false;
    const card = state.cards.find(c=>c.id===op.cardId);
    const cName = card?.name || 'بطاقة';
    let payTitle = '';
    if(kind === 'card_swipe'){
      op.paid = round2((Number(op.paid)||0) + payAmt);
      payTitle = cName;
    } else if(kind === 'card_fee'){
      op.feePaid = round2((Number(op.feePaid)||0) + payAmt);
      payTitle = `سداد رسوم بطاقة (${cName}) - ${op.title}`;
    } else if(kind === 'card_inst'){
      const sc = (op.schedules||[]).find(s=>s.month===m);
      if(sc) sc.paid = round2((Number(sc.paid)||0) + payAmt);
      payTitle = cName;
    }
    const cardPayRecId = uid('cp');
    state.cardPayments.push({id:cardPayRecId, cardId:op.cardId, cardOpId:op.id, paymentKind:kind, paymentMonth:m, amount:payAmt, currency:targetCurrency, accountAmount:sourceAmount, accountCurrency:sourceCurrency, date:payDate, accountId:accId});
    state.transactions.push({
      id: uid('cardpay'),
      type: 'credit_payment',
      title: payTitle,
      category: 'سداد بطاقة',
      amount: sourceAmount,
      date: payDate,
      currency:sourceCurrency,
      ...paymentSnapshot,
      settledAmount:payAmt,
      settledCurrency:targetCurrency,
      accountId: accId,
      source: 'card-payment',
      linkedCardOpId: op.id,
      linkedCardPayKind: kind,
      linkedCardPayMonth: m,
      linkedCardPaymentRecordId: cardPayRecId,
      createdAt: nowTs
    });
    persist();
    toast('تم تسجيل سداد البطاقة ✓');
    return true;
  });
  updateDuePaymentFxPreview(kind,entityId,opId);
}

function openEditCommitmentModal(id){
  const c = state.commitments.find(x=>x.id===id);
  if(!c) return;
  if(c.cardOpId){
    openEditCardOpModal(c.cardOpId);
    return;
  }
  const isOnce = c.freq === 'once';
  const curDueYM = c.start || (c.dueDate ? String(c.dueDate).slice(0,7) : selected());
  const currentCurrency='EGP';
  const formHtml = `
    <div class="c-list">
      <div class="c-row"><label>اسم العملية</label><input id="edComTitle" value="${esc(c.title)}"></div>
      <div class="c-row"><label>المبلغ</label><input id="edComAmount" type="number" step="0.01" value="${Number(c.amount)||0}"></div>
      ${isOnce
        ? `<div class="c-row"><label>شهر الاستحقاق</label><button type="button" class="picker-trigger" onclick="openCompactYMPicker('edComDue', false)"><b id="edComDueLabel">${esc(formatYMArabic(curDueYM))}</b></button><input type="hidden" id="edComDueVal" value="${esc(curDueYM)}"></div>`
        : `<div class="c-row"><label>تاريخ البدء</label><input id="edComStartYM" type="month" value="${esc(c.start||selected())}"></div>
           <div class="c-row"><label>الفترة بالأشهر</label><input id="edComDur" type="number" min="1" max="360" value="${Number(c.durationMonths)||12}"></div>`
      }
      <div class="c-row"><label>ملاحظة</label><input id="edComNote" value="${esc(c.note||'')}"></div>
    </div>
  `;
  showAppCustomForm('تعديل — ' + c.title, formHtml, ()=>{
    const title = val('edComTitle').trim();
    const amount = num('edComAmount');
    const nextCurrency='EGP';
    if(!title || amount <= 0){ toast('أدخل الاسم والمبلغ بشكل صحيح'); return false; }
    c.title = title;
    c.amount = amount;
    c.currency=nextCurrency;
    if(isOnce){
      const ddYM = val('edComDueVal') || curDueYM || selected();
      c.dueDate = ddYM + '-01';
      c.start = ddYM;
      c.end = ddYM;
    } else {
      const st = val('edComStartYM') || c.start || selected();
      const dur = Math.max(1, Math.round(num('edComDur')||12));
      c.start = st;
      c.durationMonths = dur;
      c.end = addMonthsYM(st, dur - 1);
    }
    c.note = val('edComNote').trim();
    persist();
    toast('تم تعديل الالتزام ✓');
    return true;
  });
}
function deleteCommitment(id){
  const commitment=(state.commitments||[]).find(x=>String(x.id)===String(id));
  if(!commitment)return;
  showAppConfirm('حذف الالتزام', 'يمكن حذف الالتزام فقط إذا لم تكن له سجلات سداد أو ارتباط بعملية بطاقة. هل تريد المتابعة؟', ()=>{
    const hasPayments=(state.commitmentPayments||[]).some(p=>String(p.commitmentId)===String(id));
    const hasLinkedTx=(state.transactions||[]).some(t=>String(t.linkedCommitmentPaymentId||'')!==''&&(state.commitmentPayments||[]).some(p=>String(p.id)===String(t.linkedCommitmentPaymentId)&&String(p.commitmentId)===String(id)));
    const hasArchivedPayments=(state.cancelledTransactions||[]).some(x=>String(x.related?.commitmentPayment?.commitmentId||'')===String(id)) || (state.auditLog||[]).some(e=>e.action==='حذف'&&e.entity==='سداد التزام'&&String(e.before?.commitmentId||'')===String(id));
    if(commitment.cardOpId||hasPayments||hasLinkedTx||hasArchivedPayments){
      toast('لا يمكن حذف التزام مرتبط بعملية بطاقة أو له سجلات سداد. ألغِ السداد المرتبط أو عالج عملية البطاقة أولاً.');
      return;
    }
    if(typeof auditRecord==='function')auditRecord('حذف','التزام',commitment.id,commitment,null);
    state.commitments = state.commitments.filter(x=>String(x.id)!==String(id));
    persist(); toast('تم حذف الالتزام ✓');
  }, true);
}

function openMonthlyDueActionsModal(kind, uidStr, opId, month, leftAmt, titleStr){
  const isCardItem = kind !== 'commitment';
  const html = `
    <div class="u-fxd-column u-gap-8px" style="display:flex">
      <button type="button" class="primary" onclick="closeAppDialog();openPayDueDialog('${escJs(kind)}','${escJs(uidStr)}','${escJs(opId)}','${escJs(month)}',${leftAmt},'${escJs(titleStr)}')">${leftAmt > 0 ? '💳 تسجيل سداد المستحق' : '✓ مسدد بالكامل'}</button>
      <button type="button" class="secondary u-bdc-var-blue u-c-var-blue" onclick="closeAppDialog();${isCardItem ? `openEditCardOpModal('${escJs(opId)}')` : `openEditCommitmentModal('${escJs(uidStr)}')`}">✎ تعديل البيانات</button>
      <button type="button" class="smallbtn danger u-p-10px u-br-var-r" onclick="closeAppDialog();${isCardItem ? `deleteCardOp('${escJs(opId)}')` : `deleteCommitment('${escJs(uidStr)}')`}">🗑 حذف</button>
    </div>
  `;
  showAppCustomForm(titleStr, html, null, true);
}

function renderPlanScreen(){
  refreshCommitmentCurrencyPickers();
  const m = selected();
  const { items, totalDue, conversionErrors=[] } = getUnifiedMonthlyDues(m);
  const heroMonthEl = document.getElementById('comHeroMonthLabel');
  if(heroMonthEl) heroMonthEl.textContent = formatYMArabic(m);
  const missingCurrencies=[...new Set(conversionErrors.map(x=>x.currency))];
  const dueText = totalDue===null ? `تعذر احتساب الإجمالي بالجنيه؛ راجع أسعار: ${missingCurrencies.join('، ')}` : maskable(egpSmart(totalDue));
  const heroTotalEl = document.getElementById('comHeroTotal');
  if(heroTotalEl) heroTotalEl.textContent = dueText;
  const sumTotalEl = document.getElementById('comSummaryTotal');
  if(sumTotalEl) sumTotalEl.textContent = dueText;
  const comMonthEl = document.getElementById('comMonthLabel');
  if(comMonthEl) comMonthEl.textContent = formatYMArabic(m);
  const comArrows = document.querySelectorAll('#comNavStepper .step-arrow');
  if(comArrows[0]) comArrows[0].setAttribute('aria-label', homePeriodMode === 'yearly' ? 'السنة السابقة' : 'الشهر السابق');
  if(comArrows[1]) comArrows[1].setAttribute('aria-label', homePeriodMode === 'yearly' ? 'السنة التالية' : 'الشهر التالي');

  const comQ = (document.getElementById('comSearch')?.value || '').trim().toLowerCase();
  const clrComBtn = document.getElementById('btnClearComSearch');
  if(clrComBtn) clrComBtn.style.display = comQ ? 'block' : 'none';
  const filteredItems = comQ ? items.filter(it => [it.title, it.categoryType, it.sub, String(it.amount||'')].some(s => String(s||'').toLowerCase().includes(comQ))) : items;
  const listEl = document.getElementById('commitmentsList');
  if(!filteredItems.length){
    listEl.innerHTML = comQ ? '<div class="empty">لا توجد التزامات مطابقة للبحث.</div>' : '<div class="empty">لا توجد مبالغ مستحقة في هذا الشهر.</div>';
  } else {
    listEl.innerHTML = '<div class="commitment-list">'+filteredItems.map(it=>{
      const left=it.remaining;
      const remainingClass=dispVal(left)>0?(['card_swipe','card_fee','card_inst'].includes(it.kind)?'red':'orange'):(dispVal(left)<0?'mint':'');
      const actCall=`openMonthlyDueActionsModal('${escJs(it.kind)}','${escJs(it.uid)}','${escJs(it.opId||'')}','${m}',${left},'${escJs(it.title)}')`;
      const amount=value=>`${maskable(fmtNum(value))} ${esc(it.currency||'EGP')}`;
      return `<details class="commitment-entry">
        <summary class="commitment-compact-summary"><span class="mh-row-ico" aria-hidden="true">◷</span><span class="commitment-compact-info"><b data-xw-raw>${esc(xwAppTitleLabel(it.title))}</b><small>${esc(it.sub)}</small></span><span class="commitment-compact-due ${remainingClass}"><small>${dispVal(left)>0?'المتبقي':'مسدد'}</small><b dir="ltr">${amount(left)}</b><span class="commitment-expand-mark" aria-hidden="true">⌄</span></span></summary>
        <div class="commitment-expanded"><span class="commitment-description">${esc(it.categoryType)}</span>
        <span class="commitment-amounts" dir="ltr"><span><small>المبلغ</small><b>${amount(it.amount)}</b></span><span class="${amtCls(it.paid,'mint')}"><small>المسدد</small><b>${amount(it.paid)}</b></span><span class="${remainingClass}"><small>المتبقي</small><b>${amount(left)}</b></span></span>
        <button type="button" class="smallbtn commitment-open-actions" onclick="${actCall}">السداد والإجراءات</button></div>
      </details>`;
    }).join('')+'</div>';

  }

}

function openConvertCardToAccountModal(cardId){
  const card = (state.cards||[]).find(c=>String(c.id)===String(cardId));
  if(!card) return;
  closeAppDialog();
  const outBal = cardTotalOutstanding(card);
  const html = `
    <div class="c-list">
      <div class="c-row"><label>اسم الحساب</label><input id="convAccName" value="${esc(card.name)}"></div>
      <div class="c-row"><label>نوع الحساب</label>
        <select id="convAccType">
          <option value="bank">حساب بنكي</option>
          <option value="cash">كاش</option>
          <option value="wallet">محفظة إلكترونية</option>
          <option value="prepaid">بطاقة مسبقة الدفع</option>
        </select>
      </div>
      <div class="c-row"><label>الرصيد الافتتاحي (EGP)</label><input id="convAccOpening" type="number" step="0.01" value="${round2(-outBal)}"></div>
    </div>
    <p class="hint">سيتم تحويل البطاقة إلى حساب عادي مع الحفاظ على سجل معاملاتها السابقة.</p>
  `;
  showAppCustomForm('تحويل البطاقة إلى حساب', html, ()=>{
    const name = val('convAccName').trim();
    const type = val('convAccType') || 'bank';
    const opening = num('convAccOpening');
    if(!name){ toast('أدخل اسم الحساب'); return false; }
    const newAcc = { id: uid('acc'), name, type, currency: 'EGP', opening };
    state.accounts = state.accounts || [];
    state.accounts.push(newAcc);
    state.cards = (state.cards || []).filter(c => String(c.id) !== String(card.id));
    if(state.walletPlacement?.cards) delete state.walletPlacement.cards[String(card.id)];
    persist();
    toast('تم تحويل البطاقة إلى حساب ✓');
    return true;
  });
}
