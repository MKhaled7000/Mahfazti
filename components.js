/* components.js */

/* ---- Original app.js lines 193-430 ---- */
let _appDialogState = null;
let _appDialogSubmitted = false;
function closeAppDialog(){
  const m = document.getElementById('appDialogModal');
  if(m) m.classList.remove('show');
  const actBar = document.getElementById('appDialogActionsBar');
  if(actBar) actBar.style.display = 'flex';
  const secretInput = document.getElementById('appDialogInput');
  if(secretInput?.type === 'password') secretInput.value = '';
  _appDialogState = null;
  /* 1.14.0 note 4: closing the transaction info dialog (or
     cancelling its delete confirm) returns to the same scroll
     position; a submitted delete restores after it finishes. */
  if(typeof _txReturnExpectDialog !== 'undefined' && _txReturnExpectDialog){
    _txReturnExpectDialog = false; /* handing over to the delete confirm */
  } else if(typeof _txReturnScroll !== 'undefined' && _txReturnScroll
     && (!_txReturnKeep || !_appDialogSubmitted)
     && !document.getElementById('quickModal')?.classList.contains('show')){
    mhRestoreTxReturnScroll();
  }
  _appDialogSubmitted = false;
}
function showAppConfirm(title, msg, onConfirm, isDanger){
  _appDialogSubmitted = false;
  _appDialogState = { mode:'confirm', onConfirm };
  document.getElementById('appDialogTitle').textContent = title || 'تأكيد';
  const msgEl = document.getElementById('appDialogMsg');
  msgEl.textContent = msg || '';
  msgEl.style.display = 'block';
  document.getElementById('appDialogInputWrap').style.display = 'none';
  document.getElementById('appDialogCustomBody').style.display = 'none';
  document.getElementById('appDialogActionsBar').style.display = 'flex';
  const okBtn = document.getElementById('appDialogOkBtn');
  okBtn.textContent = 'تأكيد';
  okBtn.style.background = isDanger ? 'var(--red)' : 'var(--mint)';
  okBtn.style.color = isDanger ? '#fff' : '#06221e';
  document.getElementById('appDialogModal').classList.add('show'); if(typeof syncCustomSelectTriggers==='function') setTimeout(syncCustomSelectTriggers, 10);
}
function showAppPrompt(title, placeholder, initialValue, onSubmit, multiline, inputType){
  _appDialogSubmitted = false;
  _appDialogState = { mode: multiline ? 'textarea' : 'prompt', onSubmit };
  document.getElementById('appDialogTitle').textContent = title || 'إدخال';
  document.getElementById('appDialogMsg').style.display = 'none';
  document.getElementById('appDialogCustomBody').style.display = 'none';
  document.getElementById('appDialogActionsBar').style.display = 'flex';
  const wrap = document.getElementById('appDialogInputWrap');
  wrap.style.display = 'block';
  const inp = document.getElementById('appDialogInput');
  const txt = document.getElementById('appDialogTextarea');
  if(multiline){
    inp.style.display = 'none';
    txt.style.display = 'block';
    txt.placeholder = placeholder || '';
    txt.value = initialValue || '';
    setTimeout(()=>txt.focus(), 60);
  } else {
    txt.style.display = 'none';
    inp.style.display = 'block';
    inp.type = inputType || 'text';
    inp.placeholder = placeholder || '';
    inp.value = initialValue || '';
    setTimeout(()=>inp.focus(), 60);
  }
  const okBtn = document.getElementById('appDialogOkBtn');
  okBtn.textContent = 'تأكيد';
  okBtn.style.background = 'var(--mint)';
  okBtn.style.color = '#06221e';
  document.getElementById('appDialogModal').classList.add('show'); if(typeof syncCustomSelectTriggers==='function') setTimeout(syncCustomSelectTriggers, 10);
}
/* 2.0.31 note 10: app-style option rows — check in a green
   circle when selected, never a browser radio dot. */
function mhOptCheck(sel){
  return `<span class="mh-opt-check${sel ? ' on' : ''}" aria-hidden="true">${sel ? '✓' : ''}</span>`;
}
function mhTypeOptIcon(id){
  const map = { income:['↓','is-inc'], expense:['↑','is-exp'], transfer:['⇄','is-trn'] };
  const m = map[id] || ['•',''];
  return `<span class="mh-opt-ico ${m[1]}" aria-hidden="true">${m[0]}</span>`;
}
function showAppCustomForm(title, bodyHtml, onSubmit, hideDefaultActions){
  _appDialogSubmitted = false;
  _appDialogState = { mode:'custom', onSubmit };
  document.getElementById('appDialogTitle').textContent = title || 'تعديل';
  document.getElementById('appDialogMsg').style.display = 'none';
  document.getElementById('appDialogInputWrap').style.display = 'none';
  const cb = document.getElementById('appDialogCustomBody');
  cb.innerHTML = bodyHtml;
  cb.style.display = 'block';
  document.getElementById('appDialogActionsBar').style.display = hideDefaultActions ? 'none' : 'flex';
  const okBtn = document.getElementById('appDialogOkBtn');
  okBtn.textContent = 'حفظ';
  okBtn.style.background = 'var(--mint)';
  okBtn.style.color = '#06221e';
  document.getElementById('appDialogModal').classList.add('show'); if(typeof syncCustomSelectTriggers==='function') setTimeout(syncCustomSelectTriggers, 10);
  syncCustomSelectTriggers();
}
function submitAppDialog(){
  if(!_appDialogState) return;
  _appDialogSubmitted = true;
  const st = _appDialogState;
  if(st.mode === 'confirm'){
    closeAppDialog();
    if(st.onConfirm) st.onConfirm();
  } else if(st.mode === 'prompt'){
    const v = document.getElementById('appDialogInput')?.value || '';
    closeAppDialog();
    if(st.onSubmit) st.onSubmit(v);
  } else if(st.mode === 'textarea'){
    const v = document.getElementById('appDialogTextarea')?.value || '';
    closeAppDialog();
    if(st.onSubmit) st.onSubmit(v);
  } else if(st.mode === 'custom'){
    if(st.onSubmit && st.onSubmit() !== false){
      closeAppDialog();
    }
  }
}

/* Back-Button Handling */
let _allowExit = false;
function armBackGuard(){
  try{
    history.replaceState({xwGuard:1}, '');
    history.pushState({xwGuard:2}, '');
  }catch(_){}
}
function cancelExitApp(){
  const m = document.getElementById('exitConfirmModal');
  if(m) m.classList.remove('show');
  try{ history.pushState({xwGuard:2}, ''); }catch(_){}
}
function confirmExitApp(){
  _allowExit = true;
  const m = document.getElementById('exitConfirmModal');
  if(m) m.classList.remove('show');
  try{ window.close(); }catch(_){}
  try{ history.go(-2); }catch(_){}
}
armBackGuard();
document.addEventListener('pointerdown', function _onceArm(){
  armBackGuard();
  document.removeEventListener('pointerdown', _onceArm);
}, {passive:true});
window.addEventListener('popstate', function(){
  if(_allowExit) return;
  const ym = document.getElementById('ymModal');
  if(ym && ym.classList.contains('show')){ ym.classList.remove('show'); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const cs = document.getElementById('customSelectModal');
  if(cs && cs.classList.contains('show')){ closeCustomSelectModal(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const dp = document.getElementById('appDatePickerModal');
  if(dp && dp.classList.contains('show')){ closeAppDatePicker(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const ad = document.getElementById('appDialogModal');
  if(ad && ad.classList.contains('show')){ closeAppDialog(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const pim = document.getElementById('planItemsModal');
  if(pim && pim.classList.contains('show')){ closePlanItems(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const plm = document.getElementById('planModal');
  if(plm && plm.classList.contains('show')){ closePlanModal(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  /* child tools are checked before the financial-tools list so back closes the child first */
  const salm = document.getElementById('salaryModal');
  if(salm && salm.classList.contains('show')){ closeSalaryModal(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const ft = document.getElementById('financialToolsModal');
  if(ft && ft.classList.contains('show')){ backFinancialTools(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const am = document.getElementById('accountModal');
  if(am && am.classList.contains('show')){ closeAccountModal(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const qm = document.getElementById('quickModal');
  if(qm && qm.classList.contains('show')){ closeQuickModal(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const ab = document.getElementById('aboutAppModal');
  if(ab && ab.classList.contains('show')){ ab.classList.remove('show'); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const ssm = document.getElementById('settingsSubModal');
  if(ssm && ssm.classList.contains('show')){ closeSettingsSubPage(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const cm = document.getElementById('catsManagerModal');
  if(cm && cm.classList.contains('show')){ closeCategoriesManagerModal(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  const sm = document.getElementById('statementFullModal');
  if(sm && sm.classList.contains('show')){ closeFullStatementModal(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }
  if(activeCatDrillState){ closeCatDetailModal(); try{history.pushState({xwGuard:2},'');}catch(_){} return; }

  /* back exits the wallet toolbar edit/hide/reorder/delete mode first (after any open modal) */
  if(typeof exitWalletToolbarMode === 'function' && exitWalletToolbarMode()){ try{history.pushState({xwGuard:2},'');}catch(_){} return; }

  const speedWrap = document.getElementById('fabSpeedWrap');
  if(speedWrap && speedWrap.classList.contains('open')){
    speedWrap.classList.remove('open');
    try{history.pushState({xwGuard:2},'');}catch(_){}
    return;
  }
  /* 2.0.50 (Mohamed): back cancels the home search first —
     query, results and focus all cleared, no page jump. */
  if(typeof mhClearHomeSearch === 'function' && mhClearHomeSearch()){
    toast('تم إلغاء البحث');
    try{history.pushState({xwGuard:2},'');}catch(_){}
    return;
  }
  const searchRow = document.getElementById('transSearchRow');
  const searchBox = document.getElementById('mmSearchBox');
  const searchInp = document.getElementById('actSearch');
  const comSearchWrap = document.getElementById('comSearchBarWrap');
  const comSearchInp = document.getElementById('comSearch');
  const isSearchRowOpen = !!(searchRow && searchRow.style.display !== 'none');
  const isFilterBoxOpen = !!(searchBox && searchBox.style.display !== 'none');
  const isComSearchOpen = !!(comSearchWrap && comSearchWrap.style.display !== 'none');
  if(_transSearchActive || isSearchRowOpen || isFilterBoxOpen || (searchInp && searchInp.value) || hasAnyTransAdvFilter()){
    _transSearchActive = false;
    if(searchRow) searchRow.style.display = 'none';
    if(searchBox) searchBox.style.display = 'none';
    if(searchInp) searchInp.blur();
    document.querySelectorAll('#trans .mh-top-search input,#hdrTransControls .mh-top-search input').forEach(i=>{ i.value=''; i.blur(); });
    document.getElementById('btnToggleTransSearchHdr')?.classList.remove('active');
    document.getElementById('btnToggleFilterHdr')?.classList.remove('active');
    clearTransactionsSearch();
    updateFabVisibility();
    toast('تم إلغاء البحث');
    try{history.pushState({xwGuard:2},'');}catch(_){}
    return;
  }
  if(isComSearchOpen || (comSearchInp && comSearchInp.value)){
    if(comSearchWrap) comSearchWrap.style.display = 'none';
    if(comSearchInp){ comSearchInp.value = ''; comSearchInp.blur(); }
    document.getElementById('btnToggleComSearchHdr')?.classList.remove('active');
    if(typeof renderPlanScreen === 'function') renderPlanScreen();
    try{history.pushState({xwGuard:2},'');}catch(_){}
    return;
  }
  const anaRow = document.getElementById('anaSearchRow');
  const anaInp = document.getElementById('anaSearchInp');
  if((anaRow && anaRow.style.display !== 'none') || (anaInp && anaInp.value)){
    if(anaRow) anaRow.style.display = 'none';
    if(anaInp){ anaInp.value = ''; anaInp.blur(); }
    document.querySelectorAll('#analytics .mh-top-search input,#hdrAnaControls .mh-top-search input').forEach(i=>{ i.value=''; i.blur(); });
    document.getElementById('btnToggleAnaSearchHdr')?.classList.remove('active');
    if(typeof renderReportsScreen === 'function') renderReportsScreen();
    try{history.pushState({xwGuard:2},'');}catch(_){}
    return;
  }

  const activePage = document.querySelector('.screen.active')?.id;
  if(activePage === 'trans' && activeTransSubTab === 'monthly'){
    homePeriodMode = 'monthly';
    switchTransSubTab('daily');
    renderTransactionsScreen();
    try{history.pushState({xwGuard:2},'');}catch(_){}
    return;
  }
  if(activePage && activePage !== 'trans'){
    go('trans', document.querySelector('.nav[data-page="trans"]'));
    try{history.pushState({xwGuard:2},'');}catch(_){}
    return;
  }
  const em = document.getElementById('exitConfirmModal');
  if(em){
    em.classList.add('show');
  }
  try{ history.pushState({xwGuard:2}, ''); }catch(_){}
});

/* Auto-Collapse Accordions */
document.addEventListener('toggle', function(e){
  const target = e.target;
  if(target && target.tagName === 'DETAILS' && target.classList.contains('fold') && target.open){
    const scope = target.closest('.screen') || document;
    scope.querySelectorAll('details.fold[open]').forEach(other=>{
      if(other !== target && !other.contains(target) && !target.contains(other)){
        other.removeAttribute('open');
      }
    });
  }
}, true);

/* Context-Aware Floating + Button (.fab) */
function handleFabClick(){
  const activePage = document.querySelector('.screen.active')?.id || 'trans';
  if(activePage === 'trans' || activePage === 'reports'){
    openQuickAddModal(activePage === 'reports' && activeReportTab === 'inc' ? 'income' : 'expense');
    return;
  }
  if(activePage === 'wallet'){
    const isCardTab = document.getElementById('tabBtnCard')?.classList.contains('active');
    const foldId = isCardTab ? 'addCardFold' : 'addAccountFold';
    const inputId = isCardTab ? 'cardName' : 'accName';
    const fold = document.getElementById(foldId);
    if(fold){
      fold.open = !fold.open;
      if(fold.open){
        fold.scrollIntoView({behavior:'smooth', block:'start'});
        setTimeout(()=>document.getElementById(inputId)?.focus(), 120);
      }
    }
    return;
  }
  if(activePage === 'plan'){
    const foldId = 'addCommitmentFold';
    const fold = document.getElementById(foldId);
    if(fold){
      fold.open = !fold.open;
      if(fold.open){
        fold.scrollIntoView({behavior:'smooth', block:'start'});
      }
    }
    return;
  }
  if(activePage === 'settings'){
    const catsFold = document.getElementById('settingsCatsFold');
    if(catsFold && catsFold.open){
      addMainCategoryInSettings();
      return;
    }
    openQuickAddModal('expense');
  }
}

/* 8.2 10 Theme Colors (5 Top + 5 Bottom) + 4 Background Modes */

/* ---- Original app.js lines 4357-4493 ---- */
/* Compact Month/Year Picker Dialog */
let ymPickerState = {year:activeYear, month:activeMonth, allowClear:false, onSelect:null};
function openHomePeriodPicker(){
  openCompactYMPicker(
    null,
    false,
    (chosenYM)=>{
      const [y,m] = chosenYM.split('-').map(Number);
      homePeriodMode = 'monthly';
      activeYear = y; activeMonth = m;
      renderAll();
    },
    (chosenYear)=>{
      homePeriodMode = 'yearly';
      activeYear = chosenYear;
      activeTransSubTab = 'monthly';
      renderAll();
    }
  );
}
function openCompactYMPicker(prefix, allowClear, customCb, onYearPick){
  let cur = prefix ? (val(prefix+'Val')||selected()) : selected();
  let [y,m] = cur.includes('-') ? cur.split('-').map(Number) : [activeYear, activeMonth];
  ymPickerState = {
    year: y, month: m, allowClear: !!allowClear,
    onYearPick: onYearPick || null,
    onSelect: (chosen)=>{
      if(prefix){
        setv(prefix+'Val', chosen);
        const lbl = document.getElementById(prefix+'Label');
        if(lbl) lbl.textContent = chosen ? formatYMArabic(chosen) : 'مفتوح';
      }
      if(customCb) customCb(chosen);
    }
  };
  renderCompactYMPicker();
}
function selectYMYearOnly(){
  document.getElementById('ymModal')?.classList.remove('show');
  if(ymPickerState.onYearPick){
    ymPickerState.onYearPick(ymPickerState.year);
  }
}
function renderCompactYMPicker(){
  let d = document.getElementById('ymModal');
  if(!d){
    d = document.createElement('div'); d.id='ymModal'; d.className='modal center-modal';
    d.onclick = e=>{ if(e.target===d) d.classList.remove('show'); };
    d.innerHTML = '<div class="sheet"><h3>اختر الشهر والسنة</h3><div id="ymModalBody"></div></div>';
    document.body.appendChild(d);
  }
  const _ymNames = (state?.prefs?.lang === 'en') ? monthNamesEn : monthNamesAr;
  const grid = _ymNames.map((n,i)=>`<button type="button" class="ym-cell ${(i+1)===ymPickerState.month?'active':''}" onclick="selectYMCell(${i+1})">${n}</button>`).join('');
  const yearCenterHtml = ymPickerState.onYearPick
    ? `<button class="ym-year-btn" type="button" onclick="selectYMYearOnly()" title="اضغط لعرض السنة بالكامل">${ymPickerState.year}</button>`
    : `<b>${ymPickerState.year}</b>`;
  document.getElementById('ymModalBody').innerHTML = `
    <div class="ym-year-bar">
      <button type="button" onclick="ymPickerState.year--;renderCompactYMPicker()" aria-label="السنة السابقة">‹</button>
      ${yearCenterHtml}
      <button type="button" onclick="ymPickerState.year++;renderCompactYMPicker()" aria-label="السنة التالية">›</button>
    </div>
    <div class="ym-grid">${grid}</div>
    ${ymPickerState.allowClear?'<button type="button" class="secondary u-w-100 u-mt-8px" onclick="clearYMCell()">مفتوح (بدون نهاية)</button>':''}
  `;
  d.classList.add('show');
}
function selectYMCell(m){
  document.getElementById('ymModal').classList.remove('show');
  const res = String(ymPickerState.year)+'-'+String(m).padStart(2,'0');
  if(ymPickerState.onSelect) ymPickerState.onSelect(res);
}
function clearYMCell(){
  document.getElementById('ymModal').classList.remove('show');
  if(ymPickerState.onSelect) ymPickerState.onSelect('');
}

/* Custom Centered Select Modal (Always opens on top of any open modal!) */
let _activeNativeSelect = null;
function closeCustomSelectModal(){
  const m = document.getElementById('customSelectModal');
  if(m) m.classList.remove('show');
  _activeNativeSelect = null;
}
function openCustomSelectFor(sel){
  if(!sel) return;
  _activeNativeSelect = sel;
  let rowLbl = sel.closest('.c-row')?.querySelector('label,.c-lbl')?.textContent?.replace(':','').trim();
  if(!rowLbl){
    if(sel.id === 'repPeriodMode') rowLbl = 'تحديد فترة التقرير';
    else rowLbl = 'اختر';
  }
  document.getElementById('csModalTitle').textContent = rowLbl;
  const opts = [...sel.options];
  document.getElementById('csModalOptions').innerHTML = opts.map((o, idx)=>`
    <button type="button" class="cs-opt-btn ${o.selected?'selected':''}" onclick="pickCustomSelectOption(${idx})">
      <span class="mh-opt-name">${esc(o.textContent)}</span>
      ${mhOptCheck(o.selected)}
    </button>
  `).join('');
  document.getElementById('customSelectModal').classList.add('show');
}
function pickCustomSelectOption(idx){
  if(_activeNativeSelect && _activeNativeSelect.options[idx]){
    _activeNativeSelect.selectedIndex = idx;
    _activeNativeSelect.dispatchEvent(new Event('change', {bubbles:true}));
    syncCustomSelectTriggers();
  }
  closeCustomSelectModal();
}
function syncCustomSelectTriggers(){
  document.querySelectorAll('select').forEach(sel=>{
    if(sel.getAttribute('data-no-custom')==='1') return;
    let trig = sel.nextElementSibling;
    if(!trig || !trig.classList.contains('custom-sel-trigger')){
      sel.style.display = 'none';
      trig = document.createElement('div');
      trig.className = 'custom-sel-trigger';
      if(sel.id === 'repPeriodMode'){
        trig.style.width = '100%';
        trig.style.maxWidth = '100%';
        trig.style.height = '34px';
      }
      trig.innerHTML = '<span class="cs-val"></span><span class="cs-arr">▼</span>';
      trig.onclick = () => openCustomSelectFor(sel);
      sel.parentNode.insertBefore(trig, sel.nextSibling);
    }
    const curOpt = sel.options[sel.selectedIndex];
    const optTxt = curOpt ? curOpt.textContent : '';
    if(sel.id === 'repPeriodMode'){
      trig.querySelector('.cs-val').innerHTML = `<span class="u-c-var-mint u-fs-var-fs-caption">📅</span><span>${esc(optTxt)}</span>`;
    } else {
      trig.querySelector('.cs-val').textContent = optTxt;
    }
  });
}


/* ---- Original app.js lines 4624-4748 ---- */
/* Bilingual Translation Engine */
const UI_TEXT_PAIRS = [
  ['المعاملات', 'Transactions'],
  ['تحليل المعاملات', 'Analytics'],
  ['الحسابات', 'Accounts'],
  ['البطاقات', 'Cards'],
  ['الالتزامات', 'Commitments'],
  ['المزيد', 'More'],
  ['المعاملات اليومية', 'Daily Transactions'],
  ['الملخص الشهري', 'Monthly Summary'],
  ['الدخل', 'Income'],
  ['المصروفات', 'Expenses'],
  ['الصافي', 'Net'],
  ['إجمالي أرصدة الحسابات', 'Total Accounts Balance'],
  ['إضافة حساب', 'Add Account'],
  ['الحسابات المسجلة', 'Registered Accounts'],
  ['إجمالي أرصدة البطاقات', 'Total Cards Balance'],
  ['إضافة بطاقة', 'Add Card'],
  ['البطاقات المسجلة', 'Registered Cards'],
  ['إضافة معاملة', 'Add Transaction'],
  ['مدفوعات مستحقة', 'Due Payments'],
  ['التزامات شهرية', 'Monthly Commitments'],
  ['معاملات بالبطاقة', 'Card Operations'],
  ['مستحقات الشهر', 'Monthly Dues'],
  ['جميع المستحقات', 'All Commitments'],
  ['إعدادات عامة', 'General Settings'],
  ['الخصوصية والأمان', 'Privacy & Security'],
  ['حاسبة المرتب', 'Salary Calculator'],
  ['تخصيص الأقسام', 'Customize Categories'],
  ['النسخ الاحتياطي', 'Backup & Restore'],
  ['التحديثات', 'Updates'],
  ['مسح البيانات', 'Wipe Data'],
  ['تسجيل حركة جديدة', 'New Transaction'],
  ['مصروف', 'Expense'],
  ['دخل', 'Income'],
  ['تحويل', 'Transfer'],
  ['التاريخ', 'Date'],
  ['الحساب', 'Account'],
  ['من حساب', 'From Account'],
  ['إلى حساب', 'To Account'],
  ['القسم', 'Category'],
  ['المبلغ', 'Amount'],
  ['السجل', 'Records'],
  ['المعاملات', 'Transactions'],
  ['المحفظة', 'Wallet'],
  ['المزيد', 'More'],
  ['الحسابات', 'Accounts'],
  ['البطاقات', 'Cards'],
  ['الالتزامات', 'Commitments'],
  ['إضافة معاملة', 'Add Transaction'],
  ['تعديل معاملة', 'Edit Transaction'],
  ['إعدادات عامة', 'General Settings'],
  ['إعدادات المظهر', 'Appearance Settings'],
  ['الخصوصية والأمان', 'Privacy & Security'],
  ['زر الاختصارات العائم', 'Floating Shortcuts'],
  ['حاسبة المرتب', 'Salary Calculator'],
  ['مدخلات الشهر', 'Monthly Inputs'],
  ['إعدادات مرتب السنة', 'Annual Salary Settings'],
  ['تخصيص الأقسام', 'Categories Manager'],
  ['النسخ الاحتياطي والمزامنة', 'Backup & Sync'],
  ['التحديثات', 'Updates'],
  ['مسح البيانات', 'Wipe Data'],
  ['العملة الافتراضية', 'Default Currency'],
  ['بداية الشهر المالي', 'Month Start Day'],
  ['وضع الخلفية', 'Background Mode'],
  ['لون الثيم', 'Theme Color'],
  ['اختيار اللون', 'Choose Color'],
  ['نوع الخط', 'Font Family'],
  ['إخفاء الأرقام (العين)', 'Hide Numbers (Eye)'],
  ['الكسور العشرية', 'Decimals (.00)'],
  ['رمز المرور', 'Passcode (PIN)'],
  ['بصمة الجهاز', 'Biometric Lock'],
  ['قفل فتح التطبيق', 'Lock on Startup'],
  ['قفل إظهار الأرقام', 'Lock Unmasking'],
  ['تجميع الأزرار العائمة', 'Group Floating Buttons'],
  ['عرض أيقونات فقط', 'Icons Only'],
  ['النسخ الاحتياطي', 'Local Backup'],
  ['النسخ السحابي', 'Cloud Backup'],
  ['المزامنة', 'Cloud Sync'],
  ['المزامنة الآن', 'Sync Now'],
  ['إعداد الربط', 'Sync Setup'],
  ['النسخ التلقائي', 'Auto Backup'],
  ['نسخ تلقائية محلية', 'Local Snapshots'],
  ['عرض النسخ', 'View Snapshots'],
  ['تصدير', 'Export'],
  ['استيراد', 'Import'],
  ['حفظ الإعدادات', 'Save Settings'],
  ['حفظ المظهر', 'Save Appearance'],
  ['حفظ الأمان', 'Save Security'],
  ['تصفير المعاملات والأقسام', 'Clear Transactions & Categories'],
  ['حذف كل بيانات التطبيق', 'Reset All Data'],
  ['تصفير', 'Clear'],
  ['مسح الكل', 'Reset All'],
  ['تثبيت التطبيق', 'Install App'],
  ['📲 تثبيت التطبيق', '📲 Install App'],
  ['الإصدار الحالي', 'Current Version'],
  ['فحص التحديثات', 'Check Updates'],
  ['مديرك المالي الذكي', 'Your Smart Finance Manager'],
  ['الحساب والأدوات', 'Account & tools'],
  ['البيانات', 'Data'],
  ['الأمان والتحديث', 'Security & updates'],
  ['جنيه', 'EGP'],
  ['رسوم', 'Fee'],
  ['ملاحظات', 'Notes'],
  ['الوصف', 'Description'],
  ['حفظ', 'Save'],
  ['إلغاء', 'Cancel'],
  ['إغلاق', 'Close']
];

/* the version shown on the Updates screen follows APP_VERSION instead of a hardcoded string */
/* the About modal badge follows APP_VERSION too (it was stuck on an old version) */
function syncAppVersionBadges(){
  const v = (typeof APP_VERSION !== 'undefined' && APP_VERSION) ? String(APP_VERSION) : '';
  if(!v) return;
  const t = document.getElementById('devCardVerBadge');
  if(t) t.textContent = 'V' + v;
  const a = document.getElementById('appVersionTag');
  if(a) a.textContent = 'V' + v;
  const b = document.getElementById('aboutVerBadge');
  if(b) b.textContent = 'V' + v;
}
document.addEventListener('DOMContentLoaded', function(){ try{ syncAppVersionBadges(); }catch(_){} });
function applyLanguageTranslations(lang){
  const isEn = (lang === 'en');
  updateTopTabTitle();
  const map = new Map(UI_TEXT_PAIRS.map(([ar, en]) => isEn ? [ar, en] : [en, ar]));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
  let node;
  while((node = walker.nextNode())){
    const raw = node.nodeValue.trim();
    if(!raw) continue;
    /* user-entered text (category / account / card / plan names) is never translated */
    if(node.parentElement && node.parentElement.closest('[data-xw-raw]')) continue;
    if(map.has(raw)){
      node.nodeValue = node.nodeValue.replace(raw, map.get(raw));
    }
  }
  const searchInp = document.getElementById('actSearch');
  if(searchInp) searchInp.placeholder = isEn ? 'Search' : 'ابحث';
  /* 2.0.41: every search placeholder follows the language */
  const ph = [['anaSearchInp','Search categories...','ابحث في البنود...'],
    ['comSearch','Search commitments...','ابحث في الالتزامات'],
    ['stmtSearchInp','Search','ابحث']];
  for(const [id,en,ar] of ph){
    const el = document.getElementById(id);
    if(el) el.placeholder = isEn ? en : ar;
  }
  syncCustomSelectTriggers();
}



/* =========================================================
   INTERNAL APP CALENDAR DATE PICKER (Replaces Native Date Picker)
   ========================================================= */
let _adpState = { targetEl: null, year: 2026, month: 11, selectedYMD: '' };

function openAppDatePickerForInput(el){
  if(!el) return;
  const cur = /^\d{4}-\d{2}-\d{2}$/.test(String(el.value||'')) ? String(el.value) : today();
  const [y, m] = cur.split('-').map(Number);
  _adpState = { targetEl: el, year: y || new Date().getFullYear(), month: m || (new Date().getMonth()+1), selectedYMD: cur };
  syncAppDatePickerDir();
  renderAppDatePicker();
  document.getElementById('appDatePickerModal')?.classList.add('show');
  try{ history.pushState({xwGuard:2, xwDp:1}, ''); }catch(_){}
}
/* the calendar follows the app language (Arabic RTL, English LTR) */
function syncAppDatePickerDir(){
  const sheet = document.querySelector('#appDatePickerModal .sheet');
  if(!sheet) return;
  const en = (document.documentElement.lang === 'en') || ((state.prefs||{}).lang === 'en');
  sheet.setAttribute('dir', en ? 'ltr' : 'rtl');
}
function shiftAppDatePickerYear(delta){
  _adpState.year += delta;
  renderAppDatePicker();
}
/* tap the month-year label to jump with the existing month+year grid */
function openAppDatePickerYM(){
  if(typeof openCompactYMPicker !== 'function') return;
  openCompactYMPicker(null, false, (chosenYM)=>{
    const [y,m] = String(chosenYM||'').split('-').map(Number);
    if(y) _adpState.year = y;
    if(m) _adpState.month = m;
    renderAppDatePicker();
    document.getElementById('appDatePickerModal')?.classList.add('show');
    try{ history.pushState({xwGuard:2, xwDp:1}, ''); }catch(_){}
  });
}
function closeAppDatePicker(){
  document.getElementById('appDatePickerModal')?.classList.remove('show');
}
function shiftAppDatePickerMonth(delta){
  _adpState.month += delta;
  if(_adpState.month < 1){ _adpState.month = 12; _adpState.year -= 1; }
  else if(_adpState.month > 12){ _adpState.month = 1; _adpState.year += 1; }
  renderAppDatePicker();
}
function selectAppDateYMD(ymd){
  if(_adpState.targetEl){
    _adpState.targetEl.value = ymd;
    _adpState.targetEl.dispatchEvent(new Event('change', { bubbles: true }));
    if(typeof _adpState.targetEl.onchange === 'function'){
      try{ _adpState.targetEl.onchange.call(_adpState.targetEl); }catch(_){}
    }
  }
  closeAppDatePicker();
}
function pickAppDateToday(){
  selectAppDateYMD(today());
}
function renderAppDatePicker(){
  const { year, month, selectedYMD } = _adpState;
  const ymStr = `${year}-${String(month).padStart(2,'0')}`;
  const lbl = document.getElementById('adpMonthYearLbl');
  if(lbl) lbl.textContent = (typeof formatYMArabic === 'function') ? formatYMArabic(ymStr) : ymStr;
  const grid = document.getElementById('adpDaysGrid');
  if(!grid) return;
  const firstDow = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const td = today();
  let html = '';
  for(let i = 0; i < firstDow; i++) html += '<span class="adp-empty"></span>';
  for(let d = 1; d <= daysInMonth; d++){
    const ymd = `${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isSel = (ymd === selectedYMD);
    const isTd = (ymd === td);
    html += `<button type="button" class="adp-day ${isSel?'selected':''} ${isTd?'today':''}" onclick="selectAppDateYMD('${ymd}')">${d}</button>`;
  }
  /* always 42 cells (6 week rows) so the sheet height never changes */
  const used = firstDow + daysInMonth;
  for(let i = used; i < 42; i++) html += '<span class="adp-empty"></span>';
  grid.innerHTML = html;
}

/*  (channel 1883, owner edits): the keyboard-dismiss
   auto-close of the search rows was removed. Opening the filter
   inside a search box pulls focus and dismisses the keyboard, and
   this handler then closed the search row and cleared its text on
   all three searches (actSearch, anaSearchInp, comSearch). Search
   now stays open until the user closes it himself. */

/* ---- category icon by content (1.3.0; broadened 1.6.0 note 10):
   keyword -> inline SVG for EVERY main category, expenses and
   income, including categories the user adds later. Matching is on
   a normalised name (Arabic diacritics/tatweel stripped, إأآ->ا,
   ة->ه, ى->ي) against Arabic + English keywords; anything unknown
   gets a sensible generic tag icon — NEVER a letter. ---- */
const MH_CAT_ICONS = [
  [/طعام|اكل|مطعم|قهوه|كافيه|مقهي|بقاله|سوبر|مخبز|حلويات|خضار|فاكهه|لحوم|food|restaurant|cafe|coffee|grocer|dining|bakery|sweets/i,'<path d="M7 3v8M4 3v4a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 0-3 3-3 6 0 2 1 3 3 3v9M17 3v9"/>'],
  [/مواصلات|نقل|سياره|بنزين|وقود|تاكسي|مترو|اتوبيس|اوبر|كريم|transport|car|fuel|taxi|bus|uber|metro/i,'<path d="M5 16 6.5 9h11L19 16M5 16h14M5 16v3M19 16v3M7.5 13h.01M16.5 13h.01M3 16h2M19 16h2"/>'],
  [/صحه|طبي|دواء|صيدليه|مستشفي|دكتور|علاج|تحاليل|اسنان|عيون|health|medical|pharmacy|doctor|dental|clinic/i,'<path d="M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/><path d="M12 8v6M9 11h6"/>'],
  [/فواتير|فاتوره|كهرباء|مياه|غاز|انترنت|هاتف|موبايل|شحن|اتصالات|bills|utilities|electric|internet|phone|telecom/i,'<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>'],
  [/اسره|عائله|اهل|اولاد|اطفال|ابناء|بنات|مصروف البيت|family|kids|children/i,'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 15.2c2.3.2 4 1.9 4.5 4.8"/>'],
  [/اقساط|قسط|installment/i,'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 15h4"/>'],
  [/قرض|ديون|دين|سداد|loan|debt/i,'<path d="M3 10h18M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 19h18M12 3 3 8h18z"/>'],
  [/رسوم|عموله|ضريبه|ضرائب|fees|tax|commission/i,'<path d="M19 5 5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>'],
  [/مناسبات|هدايا|هديه|عيد|فرح|زفاف|خطوبه|occasion|gift|celebrat|wedding/i,'<rect x="4" y="10" width="16" height="10"/><path d="M12 10v10M4 14h16M12 10a3 3 0 1 1 3-3c0 2-3 3-3 3zM12 10a3 3 0 1 0-3-3c0 2 3 3 3 3z"/>'],
  [/صدقه|زكاه|تبرع|خير|charity|donat|zakat/i,'<path d="M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/><path d="M8.5 12.5h7"/>'],
  [/ملابس|حذاء|احذيه|clothes|shoes|fashion/i,'<path d="M8 4 3 8l3 3 2-1v10h8V10l2 1 3-3-5-4a4 4 0 0 1-8 0z"/>'],
  [/تسوق|شراء|متجر|متاجر|محل|shopping|store/i,'<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'],
  [/سكن|ايجار|منزل|بيت|شقه|اثاث|صيانه|سباكه|نجاره|دهان|housing|rent|home|furniture|repair/i,'<path d="M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5h4v5"/>'],
  [/راتب|مرتب|اجور|salary|wage|payroll/i,'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'],
  [/مكافاه|حوافز|bonus|reward/i,'<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 21l5-2.6L17 21l-1.5-7M12 6.5l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1L9 8.7l2.1-.3z"/>'],
  [/استثمار|اسهم|بورصه|ذهب|عملات|كريبتو|ارباح|فوائد|عائد|invest|stock|gold|crypto|profit|interest/i,'<path d="M4 19V5M4 19h16"/><path d="M7 15l4-5 3 3 5-7"/><path d="M15 6h4v4"/>'],
  [/عمل|وظيفه|شركه|مكتب|اعمال حره|مشروع|تجاره|بيع|work|job|business|freelance|project|sales/i,'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'],
  [/تعليم|دراسه|كورس|مدرسه|جامعه|كتب|دروس|education|study|course|school|book/i,'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>'],
  [/ترفيه|سينما|العاب|لعب|اشتراك|نتفليكس|موسيقي|entertainment|movie|game|subscription|music/i,'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M7 5v14M17 5v14"/>'],
  [/سفر|رحله|طيران|فندق|مصيف|travel|trip|flight|hotel/i,'<path d="M3 11 21 4l-5 16-4-6z"/><path d="M12 14 21 4"/>'],
  [/رياضه|جيم|نادي|كوره|sport|gym|fitness/i,'<circle cx="12" cy="12" r="9"/><path d="M12 7l3 2.2-1.1 3.6h-3.8L9 9.2zM12 3v4M20.5 9.5 15 9.2M17.5 18.5 13.9 12.8M6.5 18.5 10.1 12.8M3.5 9.5 9 9.2"/>'],
  [/جمال|حلاقه|عنايه|مكياج|عطور|beauty|salon|perfume/i,'<path d="M6 3h12l-1 7H7z"/><path d="M7 10v11h10V10M10 14h4"/>'],
  [/حيوان|قطه|كلب|طيور|pet|cat|dog/i,'<circle cx="7" cy="8" r="2.2"/><circle cx="12" cy="5.5" r="2.2"/><circle cx="17" cy="8" r="2.2"/><path d="M12 11c3.4 0 6 2.4 6 5.2 0 2-1.6 3.3-3.6 3.3-1 0-1.5-.4-2.4-.4s-1.4.4-2.4.4C7.6 19.5 6 18.2 6 16.2 6 13.4 8.6 11 12 11z"/>'],
  [/الكترونيات|كمبيوتر|لابتوب|اجهزه|تلفزيون|electronics|computer|laptop/i,'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20M10 20l1-4h2l1 4"/>'],
  [/تامين|insurance/i,'<path d="M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>'],
  [/ادخار|توفير|savings/i,'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M15 9.2c-.7-1-4.3-1.2-4.3.8 0 2.6 5 1.4 5 4 0 2-3.8 1.9-4.7.7"/>'],
  [/بنك|محفظه|حساب|bank|wallet/i,'<path d="M3 10h18M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 19h18M12 3 3 8h18z"/>'],
  [/دخل|ايراد|income|revenue/i,'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M15 9.2c-.7-1-4.3-1.2-4.3.8 0 2.6 5 1.4 5 4 0 2-3.8 1.9-4.7.7"/>'],
  [/تحويل|transfer/i,'<path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/>'],
  [/بطاقه|كارت|card/i,'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>'],
  [/مصاريف|مصروفات|expenses/i,'<path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21z"/><path d="M9 8h6M9 12h6"/>'],
  [/اخري|other/i,'<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8.5" cy="8.5" r="1.4"/>']
];
const MH_CAT_ICON_GENERIC = '<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8.5" cy="8.5" r="1.4"/>';
function mhCatNorm(name){
  return String(name || '')
    .replace(/[ً-ٰٟـ]/g,'')
    .replace(/[إأآا]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
    .trim().toLowerCase();
}
const MH_CAT_COLORS = ['#0f7a5f','#c2410c','#2563eb','#9333ea','#db2777','#0891b2','#65a30d','#d97706','#dc2626','#4f46e5','#0d9488','#b45309'];
function mhCatColor(name){
  const n = mhCatNorm(name);
  for(let i=0;i<MH_CAT_ICONS.length;i++){
    if(MH_CAT_ICONS[i][0].test(n)) return MH_CAT_COLORS[i % MH_CAT_COLORS.length];
  }
  let h = 0; for(const ch of n) h = (h*31 + ch.charCodeAt(0)) >>> 0;
  return MH_CAT_COLORS[h % MH_CAT_COLORS.length];
}
function mhCatIcon(name){
  const n = mhCatNorm(name);
  let paths = MH_CAT_ICON_GENERIC;
  for(const [re, p] of MH_CAT_ICONS){
    if(re.test(n)){ paths = p; break; }
  }
  return `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="${mhCatColor(name)}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/* ============================================================
   Mahfazti 1.18.0: account/card brand logos (1.17.1 note 1).
   ACTUAL brand logos from the internet (official favicons /
   logo files, Wikimedia, image search — see brand-logos.js
   for sources), embedded as base64 PNG data URIs in
   brand-logos.js, matched by account NAME in Arabic or
   English. No network fetch at runtime; the simplified
   1.16.0 SVG marks below remain only as the fallback if a
   logo is missing, and Cash / unknown names keep the
   generic glyph.
   Unknown names fall back to a generic bank / wallet / cash /
   card glyph in the app's mint/gold family. Used in the wallet
   rows and the home account cards (all themes, incl. dakna).
   ============================================================ */
const MH_BRANDS = [
  /* [name pattern (normalised), bg, fg, label, mark, accent] */
  [/wechat|وي ?شات|ويتشات/, '#07c160', '#ffffff', '', 'wechat', 'wechat'],
  [/binance|بينانس|باينانس|بينانص/, '#181a20', '#f0b90b', '', 'binance', 'binance'],
  [/vodafone|فودافون|فودفون/, '#e60000', '#ffffff', '', 'vodafone', 'vodafone'],
  [/fawry|فوري/, '#ffc72c', '#003087', 'fawry', 'text', 'fawry'],
  [/qnb|قطر الوطني|كيو ان بي/, '#8a1538', '#ffffff', 'QNB', 'text', 'qnb'],
  [/suez|canal|قناه السويس|السويس/, '#005b96', '#ffffff', 'SCB', 'wave', 'suez'],
  [/banque du caire|bdc|cairo|بنك القاهره|القاهره/, '#f26522', '#ffffff', 'BDC', 'text', 'bdc'],
  [/contact|كونتكت|كونتاكت|كونتكت/, '#14206e', '#ff7a00', 'contact', 'text', 'contact'],
  [/\bvalu\b|\bvalue\b|فاليو|ڤاليو/, '#ff5a00', '#ffffff', 'valU', 'text', 'valu'],
  [/instapay|انستا ?باي|انستاباي/, '#5b2ee5', '#ffffff', 'InstaPay', 'text', 'instapay'],
  [/orange|اورانج|أورانج/, '#ff7900', '#ffffff', 'orange', 'orange', 'orange'],
  [/etisalat|اتصالات|e&|اي اند/, '#e2001a', '#ffffff', 'e&', 'text', 'etisalat'],
  [/(^|\s)we($|\s)|telecom egypt|المصريه للاتصالات|(^|\s)وي($|\s)/, '#5a2d81', '#ffffff', 'we', 'text', 'we'],
  [/meeza|ميزه|ميزة/, '#0057a8', '#ffffff', 'meeza', 'text', 'meeza'],
  [/telda|تلده|تيلدا/, '#6c3df4', '#ffffff', 'telda', 'text', 'telda'],
  [/khazna|خزنه|خزنة/, '#0b7a52', '#ffffff', 'خزنة', 'text', 'khazna'],
  [/aman|امان|أمان/, '#f26522', '#ffffff', 'أمان', 'text', 'aman'],
  [/masary|مصاري/, '#c8102e', '#ffffff', 'مصاري', 'text', 'masary'],
  [/paymob|باي موب|بايموب/, '#0a2540', '#ffffff', 'Paymob', 'text', 'paymob'],
  [/sympl|سيمبل/, '#111111', '#c8f169', 'sympl', 'text', 'sympl'],
  [/lucky|لاكي/, '#7c3aed', '#ffffff', 'Lucky', 'text', 'lucky'],
  [/klivvr|كليفر/, '#0f172a', '#ffffff', 'Klivvr', 'text', 'klivvr'],
  /* Egyptian banks */
  [/attijari|التجاري وفا|تجاري وفا/, '#c8102e', '#ffffff', 'AWB', 'text', 'attijari'],
  [/\bcib\b|التجاري الدولي|سي اي بي/, '#003da5', '#ffffff', 'CIB', 'text', 'cib'],
  [/national bank|nbe|الاهلي المصري|البنك الاهلي|(^|\s)الاهلي($|\s)/, '#007a3d', '#ffffff', 'NBE', 'text', 'nbe'],
  [/banque misr|بنك مصر|بانك مصر/, '#0b2c5f', '#ffffff', 'BM', 'text', 'banquemisr'],
  [/alexbank|الاسكندريه|اليكس/, '#c8102e', '#ffffff', 'ALEX', 'text', 'alexbank'],
  [/aaib|العربي الافريقي/, '#8a1538', '#ffffff', 'AAIB', 'text', 'aaib'],
  [/hsbc|اتش اس بي سي/, '#db0011', '#ffffff', 'HSBC', 'text', 'hsbc'],
  [/fabmisr|fab|الاول ابوظبي|ابوظبي الاول/, '#003087', '#ffffff', 'FAB', 'text', 'fab'],
  [/adib|ابوظبي الاسلامي/, '#00594f', '#ffffff', 'ADIB', 'text', 'adib'],
  [/emirates nbd|الامارات دبي|nbd/, '#c8102e', '#ffffff', 'ENBD', 'text', 'enbd'],
  [/mashreq|المشرق/, '#f26522', '#ffffff', 'Mashreq', 'text', 'mashreq'],
  [/credit agricole|كريدي اجريكول|اجريكول/, '#006a4e', '#ffffff', 'CA', 'text', 'creditagricole'],
  [/saib|الشركه المصرفيه/, '#005baa', '#ffffff', 'saib', 'text', 'saib'],
  [/egbank|المصري الخليجي|اي جي بنك/, '#6a1b9a', '#ffffff', 'EGB', 'text', 'egbank'],
  [/housing|التعمير والاسكان|hdb/, '#007a3d', '#ffffff', 'HDB', 'text', 'hdb'],
  [/ebank|تنميه الصادرات|الصادرات/, '#0b2c5f', '#ffffff', 'EBank', 'text', 'ebank'],
  [/al ?baraka|البركه|البركة/, '#c8102e', '#ffffff', 'البركة', 'text', 'albaraka'],
  [/faisal|فيصل الاسلامي|بنك فيصل/, '#007a3d', '#ffffff', 'فيصل', 'text', 'faisal'],
  [/midbank|ميدبنك|ميد بنك/, '#5a2d81', '#ffffff', 'MID', 'text', 'midbank'],
  [/aub|المتحد/, '#005baa', '#ffffff', 'AUB', 'text', 'aub'],
  [/blom|بلوم/, '#003087', '#ffffff', 'BLOM', 'text', 'blom'],
  [/piraeus|بيريوس/, '#ffc72c', '#111111', 'Piraeus', 'text', 'piraeus'],
  [/visa|فيزا/, '#1a1f71', '#ffffff', 'VISA', 'text', 'visa'],
  [/mastercard|ماستر ?كارد/, '#111111', '#ffffff', '', 'mastercard', 'mastercard'],
  [/cash|كاش|نقدي|نقديه|نقدية/, '#0f7a5f', '#ffffff', '', 'cash']
];
function mhBrandMatch(name){
  const n = mhCatNorm(name);
  for(const b of MH_BRANDS){ if(b[0].test(n)) return b; }
  return null;
}
function mhBrandIcon(name, kind){
  const b = mhBrandMatch(name);
  const head = '<svg class="mh-brand-svg" viewBox="0 0 40 40" aria-hidden="true" focusable="false">';
  if(!b){
    /* generic fallback: bank / e-wallet / cash / card */
    const glyph = kind === 'card'
      ? '<rect x="7" y="12" width="26" height="17" rx="3" fill="none" stroke="#8a6d1a" stroke-width="2.4"/><path d="M7 17.5h26" stroke="#8a6d1a" stroke-width="2.4"/><path d="M11 24.5h7" stroke="#8a6d1a" stroke-width="2.4" stroke-linecap="round"/>'
      : kind === 'wallet'
      ? '<rect x="8" y="11" width="24" height="19" rx="4" fill="none" stroke="#0b5c47" stroke-width="2.4"/><path d="M8 16h24" stroke="#0b5c47" stroke-width="2.4"/><circle cx="27" cy="24" r="2.2" fill="#0b5c47"/>'
      : kind === 'cash'
      ? '<rect x="11" y="7" width="18" height="7" rx="2.5" fill="#e9c46a"/><rect x="6" y="13" width="28" height="20" rx="4.5" fill="#0a6b4f"/><path d="M34 20.5h-7.5a4 4 0 0 0 0 8H34z" fill="#06402f"/><circle cx="29.5" cy="24.5" r="1.9" fill="#e9c46a"/>'
      : '<path d="M20 7 6 15h28z" fill="#0b5c47"/><path d="M10 18v9M16 18v9M24 18v9M30 18v9" stroke="#0b5c47" stroke-width="2.8" stroke-linecap="round"/><path d="M7 31h26" stroke="#0b5c47" stroke-width="2.8" stroke-linecap="round"/>';
    const bg = kind === 'card' ? '#f7e8c1' : '#d7eee9';
    return head + '<rect width="40" height="40" rx="10" fill="' + bg + '"/>' + glyph + '</svg>';
  }
  const logo = (b[5] && typeof MH_BRAND_LOGOS !== 'undefined') ? MH_BRAND_LOGOS[b[5]] : null;
  if(logo) return '<img class="mh-brand-img" data-brand="' + (b[5]||'') + '" src="' + logo + '" alt="" aria-hidden="true" draggable="false">';
  const bg = b[1], fg = b[2], label = b[3], mark = b[4] || 'text';
  let inner = '<rect width="40" height="40" rx="10" fill="' + bg + '"/>';
  if(mark === 'vodafone'){
    /* simplified speech-mark: white droplet with red core */
    inner += '<path d="M27.5 8.5c-6.8 1.2-12 6.6-12 13.4 0 5.4 4 9.6 9.2 9.6 2.2 0 4.2-.8 5.7-2.1-1.5.4-3 .2-4.3-.7-2-1.4-2.7-4-1.7-6.2 1-2.3 3.5-3.6 6-3.1-1.6-2.2-2-5-.9-7.5.7-1.6 2-2.9 3.7-3.6-1.8-.4-3.7-.3-5.7.2z" fill="#ffffff"/>';
  } else if(mark === 'wechat'){
    inner += '<ellipse cx="17" cy="18" rx="10" ry="8" fill="#ffffff"/><path d="M11 24.5 9.5 30l6-3.4" fill="#ffffff"/><circle cx="13.5" cy="17" r="1.5" fill="#07c160"/><circle cx="20.5" cy="17" r="1.5" fill="#07c160"/><ellipse cx="27" cy="26" rx="7.5" ry="6" fill="#ffffff" opacity=".92"/><path d="M31 30.5l1.2 4-4.4-2.4" fill="#ffffff" opacity=".92"/><circle cx="24.8" cy="25.2" r="1.1" fill="#07c160"/><circle cx="29.4" cy="25.2" r="1.1" fill="#07c160"/>';
  } else if(mark === 'binance'){
    inner += '<g fill="#f0b90b"><rect x="16.6" y="6.6" width="6.8" height="6.8" transform="rotate(45 20 10)"/><rect x="6.6" y="16.6" width="6.8" height="6.8" transform="rotate(45 10 20)"/><rect x="26.6" y="16.6" width="6.8" height="6.8" transform="rotate(45 30 20)"/><rect x="16.6" y="26.6" width="6.8" height="6.8" transform="rotate(45 20 30)"/><rect x="15.4" y="15.4" width="9.2" height="9.2" transform="rotate(45 20 20)"/></g>';
  } else if(mark === 'mastercard'){
    inner += '<circle cx="16" cy="20" r="8.5" fill="#eb001b"/><circle cx="24" cy="20" r="8.5" fill="#f79e1b" fill-opacity=".88"/>';
  } else if(mark === 'cash'){
    /* 2.0.0 note 10: cash icon wallet أ (gold card + green wallet) */
    inner = '<rect width="40" height="40" rx="10" fill="#d7eee9"/>'
      + '<rect x="11" y="7" width="18" height="7" rx="2.5" fill="#e9c46a"/>'
      + '<rect x="6" y="13" width="28" height="20" rx="4.5" fill="#0a6b4f"/>'
      + '<path d="M34 20.5h-7.5a4 4 0 0 0 0 8H34z" fill="#06402f"/>'
      + '<circle cx="29.5" cy="24.5" r="1.9" fill="#e9c46a"/>';
  } else if(mark === 'orange'){
    inner += '<rect x="7" y="7" width="26" height="26" rx="2" fill="#ffffff" opacity=".18"/><text x="20" y="24.5" text-anchor="middle" font-family="Arial,sans-serif" direction="ltr" font-size="8.5" font-weight="800" fill="#ffffff">orange</text>';
  } else {
    const len = label.length;
    const fs = len <= 2 ? 15 : len === 3 ? 12.5 : len === 4 ? 10.5 : len === 5 ? 9 : len === 6 ? 8 : 7;
    if(mark === 'wave'){
      inner += '<path d="M6 29c4-3.4 8-3.4 12 0s8 3.4 12 0" fill="none" stroke="#7fd4ff" stroke-width="2.4" stroke-linecap="round"/>';
    }
    inner += '<text x="20" y="' + (mark === 'wave' ? 21 : 24.5) + '" text-anchor="middle" font-family="Arial,sans-serif" direction="ltr" font-size="' + fs + '" font-weight="800" letter-spacing=".2" fill="' + fg + '">' + esc(label) + '</text>';
  }
  return head + inner + '</svg>';
}
