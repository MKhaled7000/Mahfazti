/* financial-engine.js */

/* ---- Original app.js lines 1459-1576 ---- */
/* Accounting Core */
function isCardPurchaseTx(t){
  return t.type==='card_purchase' || String(t.source||'').startsWith('card-purchase:');
}
function monthTx(m){return state.transactions.filter(t=>!t.deletedAt&&monthKey(t.date)===m)}
function isCardRefundTx(t){return !!t&&!t.deletedAt&&t.source==='card-refund';}
/* 2.0.75: net label follows the displayed period */
function setNetPeriodLabel(id, mode){
  const el=document.getElementById(id); if(!el) return;
  const en=(typeof state!=='undefined' && state.prefs?.lang==='en');
  el.textContent = mode==='yearly' ? (en?'Year net':'صافي السنة')
    : mode==='period' ? (en?'Period net':'صافي الفترة')
    : (en?'Month net':'صافي الشهر');
}
/* 2.0.71: a card refund reduces expenses, never counts as income */
function expenseSignedAmount(t){const a=amountForBaseCurrency(t);return isCardRefundTx(t)?-a:(isActualExpenseTx(t)?a:0);}
function isActualExpenseTx(t){
  if(!t || t.deletedAt) return false;
  /* Option B: a credit-card purchase counts as spending when it happens (Money Manager parity).
     The later card payment stays a transfer and is never counted again, so nothing is double counted. */
  if(isCardPurchaseTx(t)) return true; /* theme changes display only, never whether a card purchase counts as spending. */
  if(t.type !== 'expense') return false;
  if(t.source === 'card-payment') return false;
  return true;
}
function amountForBaseCurrency(transaction){
  if(typeof transactionBaseAmount==='function')return transactionBaseAmount(transaction);
  return Number(transaction?.amount)||0;
}
function totals(m){
  const a=monthTx(m);
  const inc=round2(a.filter(t=>t.type==='income'&&!isCardRefundTx(t)).reduce((s,t)=>s+amountForBaseCurrency(t),0));
  const exp=round2(a.reduce((s,t)=>s+expenseSignedAmount(t),0));
  return{a,inc,exp,net:round2(inc-exp)};
}
function totalsForYear(year){
  const prefix=String(year);
  const a=(state.transactions||[]).filter(t=>t&&!t.deletedAt&&String(t.date||'').startsWith(prefix));
  const inc=round2(a.filter(t=>t.type==='income'&&!isCardRefundTx(t)).reduce((sum,t)=>sum+amountForBaseCurrency(t),0));
  const exp=round2(a.reduce((sum,t)=>sum+expenseSignedAmount(t),0));
  return {a,inc,exp,net:round2(inc-exp)};
}
function amountInAccountCurrency(amount,sourceCurrency,targetCurrency,date,lockedSourceRate){
  if(typeof convertCurrencyAmount==='function')return convertCurrencyAmount(Number(amount)||0,sourceCurrency,targetCurrency,date,lockedSourceRate);
  return Number(amount)||0;
}
function accountBalance(a,wallet=state,asOf=today()){
  if(!a)return 0;
  const currency=String(a.currency||'EGP').toUpperCase();
  let n=Number(a.opening)||0;
  for(const t of wallet.transactions||[]){
    if(t.deletedAt||String(t.accountId)!==String(a.id)||(asOf&&t.date&&String(t.date).slice(0,10)>asOf))continue;
    const amount=amountInAccountCurrency(t.amount,t.currency||currency,currency,t.date||(typeof today==='function'?today():new Date().toISOString().slice(0,10)),t.exchangeRateAtCreation??t.currencyRate);
    if(t.type==='income'||t.type==='fund')n+=amount;
    else if(t.type==='expense'||t.type==='credit_payment')n-=amount;
  }
  for(const l of wallet.ledger||[]){
    if(l.deletedAt||(asOf&&l.date&&String(l.date).slice(0,10)>asOf))continue;
    if(l.type==='adjust'){
      if(String(l.from)===String(a.id))n+=amountInAccountCurrency(l.delta??l.amount,l.currency||currency,currency,l.date||(typeof today==='function'?today():new Date().toISOString().slice(0,10)),l.exchangeRateAtCreation);
      continue;
    }
    if(String(l.from)===String(a.id)){
      const fromAmount=l.fromAmount??l.amount;
      const hasLinkedFee=(wallet.transactions||[]).some(t=>!t.deletedAt&&(String(t.id)===String(l.feeTransactionId||'')||String(t.linkedTransferLedgerId||'')===String(l.id)));
      const fee=hasLinkedFee?0:(Number(l.fee)||0);
      n-=amountInAccountCurrency(fromAmount,l.fromCurrency||l.currency||currency,currency,l.date||(typeof today==='function'?today():new Date().toISOString().slice(0,10)),l.fromExchangeRateAtCreation??l.exchangeRateAtCreation);
      if(fee)n-=amountInAccountCurrency(fee,l.feeCurrency||l.fromCurrency||l.currency||currency,currency,l.date||(typeof today==='function'?today():new Date().toISOString().slice(0,10)),l.feeExchangeRateAtCreation);
    }
    if(String(l.to)===String(a.id)){
      const toAmount=l.toAmount??l.amount;
      n+=amountInAccountCurrency(toAmount,l.toCurrency||l.currency||currency,currency,l.date||(typeof today==='function'?today():new Date().toISOString().slice(0,10)),l.toExchangeRateAtCreation??l.exchangeRateAtCreation);
    }
  }
  return round2(n);
}

/* Projected balances include recorded future-dated movements; current balances do not. */
function accountProjectedBalance(a,wallet=state){return accountBalance(a,wallet,null);}
function dateForMonthDay(ym,day){
  const [y,m]=String(ym||'').split('-').map(Number);
  if(!Number.isInteger(y)||!Number.isInteger(m)||m<1||m>12)throw new Error('شهر غير صالح');
  const max=new Date(y,m,0).getDate();
  const d=Math.min(max,Math.max(1,Math.trunc(Number(day)||1)));
  return String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
}
function percentToRate(value){
  const pct=Number(value);
  if(!Number.isFinite(pct)||pct<0||pct>100)throw new Error('أدخل نسبة صحيحة بين 0 و100');
  return pct/100; // 1.5% is 0.015; never round a rate as a currency amount.
}
function cardPurchaseRows(opId,wallet=state){return (wallet.transactions||[]).filter(t=>String(t.source||'')==='card-purchase:'+String(opId));}
function isSplitInstallmentRow(t){return !!(t&&(Number(t.installmentIndex)>0||t.installmentFee===true));}
/* Regenerate a split installment group as one atomic set. Preserve IDs and classification by
   installment number wherever possible; older single-purchase entries are left intact. */
function syncInstallmentTransactionRows(op,card,template,wallet=state){
  if(!op||op.type!=='installment'||!Array.isArray(op.schedules))return [];
  const prior=cardPurchaseRows(op.id,wallet);
  const base=template||prior.find(t=>!t.installmentFee)||prior[0];
  if(!base||(!template&&!prior.some(isSplitInstallmentRow)))return prior;
  const key='card-purchase-'+op.id, source='card-purchase:'+op.id;
  const day=String(op.date||'').slice(8,10)||'01';
  const cur=String(op.currency||card?.currency||'EGP').toUpperCase();
  const ts=Number(base.createdAt)||Date.now();
  const rowFor=(amount,date,index,fee)=>{
    const existing=prior.find(t=>fee?t.installmentFee===true:Number(t.installmentIndex)===index);
    const row={...base,...existing,id:existing?.id||(fee?key+'-fee':index===1?key:key+'-m'+index),source,
      type:'card_purchase',title:fee?'رسوم تقسيط - '+(op.title||''):'شراء بالبطاقة - '+(op.title||''),
      date,amount:round2(amount),currency:cur,accountId:null,accountLabel:card?.name||base.accountLabel||'',
      installmentTotal:op.schedules.length,createdAt:existing?.createdAt??(ts+index)};
    /* 2.0.75: rows follow the operation's current FX snapshot (updated
       when the purchase month changes), never the prior row's old rate. */
    const snapRate=Number(template?.exchangeRateAtCreation??op.exchangeRateAtCreation??op.currencyRate);
    if(Number.isFinite(snapRate)&&snapRate>0){row.exchangeRateAtCreation=snapRate;row.currencyRate=snapRate;}
    const rate=Number(row.exchangeRateAtCreation)||1;
    row.baseAmount=round2(row.amount*(cur==='EGP'?1:rate));
    if(fee){row.installmentFee=true;delete row.installmentIndex;}else{row.installmentIndex=index;delete row.installmentFee;}
    delete row.deletedAt;delete row.deletedReason;return row;
  };
  const rows=op.schedules.map((sc,i)=>rowFor(Number(sc.amount)||0,dateForMonthDay(sc.month,day),i+1,false));
  if(Number(op.feeDue)>0)rows.push(rowFor(op.feeDue,dateForMonthDay(op.feeMonth||op.schedules[0]?.month,day),0,true));
  wallet.transactions=(wallet.transactions||[]).filter(t=>String(t.source||'')!==source).concat(rows);
  return rows;
}
function repairKnownLegacyFinance(wallet){
  let amounts=0,dates=0,orphans=0;
  const activeOps=new Set((wallet.cardOps||[]).filter(o=>!o.deletedAt).map(o=>String(o.id)));
  const archivedByOp=new Map();
  wallet.cancelledTransactions=Array.isArray(wallet.cancelledTransactions)?wallet.cancelledTransactions:[];
  for(const archived of wallet.cancelledTransactions){
    const op=archived.related?.cardPurchaseOp;
    if(archived.archiveType==='card_purchase'&&op?.id)archivedByOp.set(String(op.id),archived);
  }
  const retained=[];
  for(const tx of wallet.transactions||[]){
    const split=isSplitInstallmentRow(tx);
    const opId=String(tx.source||'').startsWith('card-purchase:')?String(tx.source).slice('card-purchase:'.length):'';
    if(split&&opId&&!activeOps.has(opId)&&archivedByOp.has(opId)){
      // The historical delete archive proves this group was already deleted.
      // Preserve every remaining slice in the cancellation archive, not the live report.
      if(!wallet.cancelledTransactions.some(a=>String(a.transaction?.id)===String(tx.id))){
        wallet.cancelledTransactions.push({transaction:JSON.parse(JSON.stringify(tx)),related:{cardPurchaseOp:JSON.parse(JSON.stringify(archivedByOp.get(opId).related.cardPurchaseOp))},archiveType:'card_purchase',cancelledAt:new Date().toISOString(),reason:'1.12.0-orphan-repair'});
      }
      orphans++;continue;
    }
    if(split&&opId&&activeOps.has(opId)&&String(tx.currency||'EGP').toUpperCase()==='EGP'&&Number.isFinite(Number(tx.amount))&&Number(tx.baseAmount)!==Number(tx.amount)){
      tx.baseAmount=round2(tx.amount);tx.exchangeRateAtCreation=1;amounts++;
    }
    if((split||Number(tx.repeatIndex)>1)&&/^\d{4}-\d{2}-\d{2}$/.test(String(tx.date||''))){
      try{const fixed=dateForMonthDay(tx.date.slice(0,7),tx.date.slice(8));if(fixed!==tx.date){tx.date=fixed;dates++;}}catch(_){}
    }
    retained.push(tx);
  }
  wallet.transactions=retained;
  return {amounts,dates,orphans,total:amounts+dates+orphans};
}
function opOutstanding(op){
  return op.type==='installment'
    ? (op.schedules||[]).reduce((s,x)=>s+Math.max(0,(Number(x.amount)||0)-(Number(x.paid)||0)),0)+Math.max(0,(Number(op.feeDue)||0)-(Number(op.feePaid)||0))
    : Math.max(0,(Number(op.amount)||0)-(Number(op.paid)||0));
}
function cardOpsOutstandingFor(cardId,wallet=state){
  return (wallet.cardOps||[]).filter(o=>!o.deletedAt&&String(o.cardId)===String(cardId)).reduce((s,o)=>s+opOutstanding(o),0);
}
function cardTotalOutstanding(card,wallet=state){
  // المستحق ممكن يكون سالب = رصيد ليه على البطاقة (دفع/استرداد أكبر من المستحق)
  return round2((Number(card.balance)||0) + cardOpsOutstandingFor(card.id,wallet));
}
/* حركة على البطاقة بنفس منطق التطبيق
   - مستحق يزيد (سحب/كاش أوت) = عملية بطاقة من نوع swipe زي شراء البطاقة في Expense
   - مستحق يقل (سداد أو استرداد) = نفس اللي بيعمله السداد: الرصيد المسجل على البطاقة الأول، وبعدين العمليات المفتوحة الأقدم أولاً */
function addCardDebtOp(cardId, amount, date, title, wallet=state){
  const card=(wallet.cards||[]).find(c=>String(c.id)===String(cardId));
  const amt=round2(Number(amount)||0);
  if(!card || amt<=0) return null;
  const op={
    id:uid('op'), cardId:card.id, type:'swipe', title:title||'سحب من البطاقة',
    amount:amt, date, currency:String(card.currency||'EGP').toUpperCase(),
    paid:0, dueDate:(typeof dueDateFor==='function'?dueDateFor(card,date):''),
    source:'card-transfer', createdAt:Date.now()
  };
  wallet.cardOps=wallet.cardOps||[];
  wallet.cardOps.push(op);
  return op;
}
function applyCardCredit(cardId, amount, wallet=state){
  const card=(wallet.cards||[]).find(c=>String(c.id)===String(cardId));
  const total=round2(Number(amount)||0);
  if(!card || total<=0) return {applied:0, remaining:total, parts:[]};
  let left=total; const parts=[];
  const bal=round2(Number(card.balance)||0);
  if(bal>0){
    const take=round2(Math.min(bal,left));
    card.balance=round2(bal-take); left=round2(left-take);
    parts.push({kind:'balance', cardId:card.id, amount:take});
  }
  const ops=(wallet.cardOps||[])
    .filter(o=>!o.deletedAt&&String(o.cardId)===String(cardId))
    .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
  for(const op of ops){
    if(left<=0) break;
    if(op.type==='installment'){
      const feeRem=round2(Math.max(0,(Number(op.feeDue)||0)-(Number(op.feePaid)||0)));
      if(feeRem>0){
        const take=round2(Math.min(feeRem,left));
        op.feePaid=round2((Number(op.feePaid)||0)+take); left=round2(left-take);
        parts.push({kind:'card_fee', cardId:card.id, opId:op.id, amount:take});
      }
      for(const sc of (op.schedules||[])){
        if(left<=0) break;
        const rem=round2(Math.max(0,(Number(sc.amount)||0)-(Number(sc.paid)||0)));
        if(rem<=0) continue;
        const take=round2(Math.min(rem,left));
        sc.paid=round2((Number(sc.paid)||0)+take); left=round2(left-take);
        parts.push({kind:'card_inst', cardId:card.id, opId:op.id, month:sc.month, amount:take});
      }
    } else {
      const rem=round2(Math.max(0,(Number(op.amount)||0)-(Number(op.paid)||0)));
      if(rem<=0) continue;
      const take=round2(Math.min(rem,left));
      op.paid=round2((Number(op.paid)||0)+take); left=round2(left-take);
      parts.push({kind:'card_swipe', cardId:card.id, opId:op.id, amount:take});
    }
  }
  if(left>0){
    // الباقي بعد كل المستحق = رصيد ليه على البطاقة (المستحق يبقى سالب)
    card.balance=round2((Number(card.balance)||0)-left);
    parts.push({kind:'balance', cardId:card.id, amount:left});
    left=0;
  }
  return {applied:round2(total-left), remaining:left, parts};
}
function revertCardCredit(parts, wallet=state){
  if(!Array.isArray(parts)) return;
  const card=(id)=>(wallet.cards||[]).find(c=>String(c.id)===String(id));
  parts.forEach(pt=>{
    const amt=round2(Number(pt.amount)||0);
    if(!(amt>0)) return;
    if(pt.kind==='balance'){
      // الرصيد المسجل مش مربوط ببطاقة واحدة في السجل، فبنرجعه على البطاقة صاحبة الحركة
      if(pt.cardId){ const c=card(pt.cardId); if(c) c.balance=round2((Number(c.balance)||0)+amt); }
      return;
    }
    const op=(wallet.cardOps||[]).find(o=>String(o.id)===String(pt.opId));
    if(!op) return;
    if(pt.kind==='card_fee') op.feePaid=round2(Math.max(0,(Number(op.feePaid)||0)-amt));
    else if(pt.kind==='card_inst'){
      const sc=(op.schedules||[]).find(x=>String(x.month)===String(pt.month));
      if(sc) sc.paid=round2(Math.max(0,(Number(sc.paid)||0)-amt));
    } else op.paid=round2(Math.max(0,(Number(op.paid)||0)-amt));
  });
}
function reapplyCardCredit(parts, wallet=state){
  if(!Array.isArray(parts)) return;
  parts.forEach(pt=>{
    const amt=round2(Number(pt.amount)||0);
    if(!(amt>0)) return;
    if(pt.kind==='balance'){
      const c=(wallet.cards||[]).find(x=>String(x.id)===String(pt.cardId));
      if(c) c.balance=round2((Number(c.balance)||0)-amt);
      return;
    }
    const op=(wallet.cardOps||[]).find(o=>String(o.id)===String(pt.opId));
    if(!op) return;
    if(pt.kind==='card_fee') op.feePaid=round2((Number(op.feePaid)||0)+amt);
    else if(pt.kind==='card_inst'){
      const sc=(op.schedules||[]).find(x=>String(x.month)===String(pt.month));
      if(sc) sc.paid=round2((Number(sc.paid)||0)+amt);
    } else op.paid=round2((Number(op.paid)||0)+amt);
  });
}
function revertCardMovement(record, wallet=state){
  if(!record) return;
  if(Array.isArray(record.cardOpsAdded) && record.cardOpsAdded.length){
    wallet.cardOps=(wallet.cardOps||[]).filter(o=>!record.cardOpsAdded.some(id=>String(id)===String(o.id)));
  }
  if(Array.isArray(record.cardCredits)){
    record.cardCredits.forEach(c=>revertCardCredit(c.parts, wallet));
  }
}
function cardCurrentAvailable(card){
  const lim=Number(card.limit)||0;
  if(lim<=0) return 0;
  return round2(Math.max(0, lim - cardTotalOutstanding(card)));
}


/* 2.0.75: one limit guard for new, copied and edited card purchases.
   extraNeed = amount that would be ADDED to outstanding. */
function cardPurchaseExceedsLimit(card, extraNeed){
  if(!card || (Number(card.limit)||0)<=0) return false;
  return round2(extraNeed) > round2(cardCurrentAvailable(card));
}
/* 2.0.78: an existing installment op keeps its own original rates.
   Editing its amount from the log must not silently reprice it with
   the card's current terms. Rates stored on the op win; older ops
   derive them from their stored interest/admin fee. */
function cardOpOriginalRates(op){
  if(!op||op.type!=='installment')return null;
  const amount=Number(op.amount)||0, months=Number(op.months)||12;
  const monthlyRate=Number.isFinite(op.monthlyRate)?Number(op.monthlyRate):(amount&&months?round2(((Number(op.interest)||0)/(amount*months))*100)/100:undefined);
  const adminRate=Number.isFinite(op.adminRate)?Number(op.adminRate):(amount?round2(((Number(op.adminFee)||0)/amount)*100)/100:undefined);
  return {monthlyRate,adminRate};
}
function cardPurchaseNeed(card, amount, opType, months, rates){
  if(opType==='installment') return computeCardInstallmentNumbers(card, amount, months||12, rates?rates.monthlyRate:undefined, rates?rates.adminRate:undefined).total;
  return amount;
}
function isSuezCanalBankCard(card){
  const nm = String(card?.name||'').toLowerCase();
  return nm.includes('قناة السويس') || nm.includes('قناه السويس') || nm.includes('suez');
}
function computeCardInstallmentNumbers(card, amount, months, customIrDec, customFeeDec){
  const isSuez = isSuezCanalBankCard(card);
  const t = (card?.terms || {})[months] || {monthlyRate:0, adminRate:0};
  const mRate = (customIrDec !== undefined && customIrDec !== null) ? customIrDec : (Number(t.monthlyRate)||0);
  const aRate = (customFeeDec !== undefined && customFeeDec !== null) ? customFeeDec : (Number(t.adminRate)||0);
  if(isSuez){
    // Suez Canal Bank: Installment is strictly (amount / months) e.g. 6000 / 6 = 1000! Admin fee is paid in month 1.
    const effAdminRate = aRate > 0 ? aRate : (mRate * months);
    const fee = round2(amount * effAdminRate);
    const base = round2(amount / months);
    return { isSuez: true, monthlyRate:mRate, adminRate:aRate, interest: 0, fee, base, principalAndInterest:round2(amount), total: round2(amount + fee) };
  }
  const interest = round2(amount * mRate * months);
  const fee = round2(amount * aRate);
  const base = round2((amount + interest) / months);
  return { isSuez: false, monthlyRate:mRate, adminRate:aRate, interest, fee, base, principalAndInterest:round2(amount + interest), total: round2(amount + interest + fee) };
}

function buildInstallmentSchedulesForCard(card, purchaseDate, months, baseInstallment, fee, principalAndInterestTotal, opts){
  const isSuez = isSuezCanalBankCard(card);
  const count=Math.max(1,Math.floor(Number(months)||1));
  const base=round2(Number(baseInstallment)||0);
  const target=Number.isFinite(Number(principalAndInterestTotal))?round2(Number(principalAndInterestTotal)):round2(base*count);
  /* 2.0.66 (Mohamed): a NEW installment plan follows the statement
     closing day, exactly like dueDateFor: the first installment lands
     in the due month of the statement the purchase falls in. Suez
     keeps its shape (admin fee in the due month, first installment
     the month after). Existing stored plans are never moved: callers
     rebuilding an old plan pass opts.preserveFirstYM/preserveFeeYM. */
  const purchaseYM=String(purchaseDate||'').slice(0,7);
  let feeYM, firstYM;
  if(opts&&opts.preserveFirstYM){
    firstYM=String(opts.preserveFirstYM).slice(0,7);
    feeYM=String(opts.preserveFeeYM||addMonthsYM(firstYM,isSuez?-1:0)).slice(0,7);
  }else if(/\d{4}-\d{2}-\d{2}/.test(String(purchaseDate||''))&&typeof dueDateFor==='function'){
    const dueYM=dueDateFor(card,String(purchaseDate).slice(0,10)).slice(0,7);
    feeYM=dueYM;
    firstYM=isSuez?addMonthsYM(dueYM,1):dueYM;
  }else{
    feeYM=addMonthsYM(purchaseYM,1);
    firstYM=addMonthsYM(purchaseYM,isSuez?2:1);
  }
  let [py, pm] = firstYM.split('-').map(Number);
  const schedules = Array.from({length: count}, (_, i) => {
    const dt = new Date(py, (pm - 1) + i, 1);
    const mk = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
    const cents=Math.max(0,Math.round(target*100));
    const q=Math.floor(cents/count), remainder=cents-q*count;
    const installmentAmount=(q+(i>=count-remainder?1:0))/100;
    return { month: mk, amount: installmentAmount, principalAndInterest: installmentAmount, fee: 0, paid: 0 };
  });
  return { feeYM, firstInstYM: schedules[0]?.month || feeYM, schedules };
}

/* 2.0.71: stored Suez plans are never rewritten on load */

