/* Local state is stored in the regular LocalStorage + IndexedDB stores. Portable backup files
   may still be encrypted independently by backup.js. */
async function persistAutoSnapshotStore(){
  if(typeof saveAutoSnapshotsStore==='function') await saveAutoSnapshotsStore();
  else if(typeof saveAutoSnapshotsSecurely==='function') await saveAutoSnapshotsSecurely(); // Legacy isolated compatibility context only.
  return true;
}
async function persistCurrentStateStore(){
  if(typeof persistStorageOnly!=='function') throw new Error('وحدة التخزين المحلي غير متاحة');
  return persistStorageOnly();
}
function cloneWalletStateForRollback(value){return JSON.parse(JSON.stringify(value||{}));}
function restoreWalletStateAfterCriticalFailure(previousState){
  state=cloneWalletStateForRollback(previousState);
  return true;
}
async function verifyCriticalWalletPersistence(){
  await verifyStoredWallet(state);return true;
}
let _criticalWalletBusy=false;
async function runCriticalWalletAction(label,mutate){
  if(_criticalWalletBusy){toast('انتظر اكتمال الحفظ الحالي');return false;}
  _criticalWalletBusy=true;const wasInert=document.body.inert;document.body.inert=true;
  let previous=null;
  try{
    await flushLiveDatabaseWrites();previous=cloneWalletStateForRollback(state);
    await createPreRestoreSnapshot(label);
    const snapshots=cloneWalletStateForRollback(_autoSnapshotsMemory||[]);
    mutate();await commitCriticalWalletState(previous,snapshots,label);
    try{renderAll();}catch(renderError){console.error('Saved wallet, but UI refresh failed:',renderError);}
    return true;
  }catch(err){
    if(previous){previous.storageRevision=Math.max(Number(previous.storageRevision)||0,Number(state?.storageRevision)||0);state=previous;}
    try{renderAll();}catch(_){}
    toast(err?.message||'تعذر تنفيذ التغيير؛ تم الاحتفاظ بالبيانات السابقة');return false;
  }finally{document.body.inert=wasInert;_criticalWalletBusy=false;}
}
async function withUndoableDeletion(label,mutate,successMessage){
  let before=null;
  const success=await runCriticalWalletAction(label,()=>{before=cloneWalletStateForRollback(state);mutate();});
  if(!success)return false;
  const revision=Number(state.storageRevision)||0;
  const fingerprint=canonicalWalletJSON(state);
  const deadline=Date.now()+12000;
  toast(successMessage||'تم الحذف ✓',{immediate:true,label:state.prefs?.lang==='en'?'Undo':'تراجع',action:async()=>{
    if(Date.now()>deadline||Number(state.storageRevision)!==revision||canonicalWalletJSON(state)!==fingerprint){
      toast('تم تغيير المحفظة بعد الحذف؛ استخدم نقطة الاستعادة بدلاً من التراجع');return;
    }
    const undone=await runCriticalWalletAction('قبل التراجع عن الحذف',()=>{
      if(Number(state.storageRevision)!==revision||canonicalWalletJSON(state)!==fingerprint)throw new Error('تم تغيير المحفظة؛ لم يتم التراجع');
      state=cloneWalletStateForRollback(before);state.storageRevision=revision;
    });
    if(undone){refreshSecondaryFeeds();toast('تم التراجع والتحقق من الحفظ ✓',{immediate:true});}
  }});
  return true;
}
async function commitCriticalWalletState(previousState,rollbackSnapshots,actionLabel='التغيير'){
  if(_idbSaveTimer){clearTimeout(_idbSaveTimer);_idbSaveTimer=null;}
  await _writeQueue.catch(()=>{});
  const previous=cloneWalletStateForRollback(previousState);
  const previousRevision=Number(previous.storageRevision)||0;
  const attemptedRevision=Number(state?.storageRevision)||0;
  state.storageRevision=Math.max(previousRevision,attemptedRevision)+1;
  try{
    await persistStorageOnly(false);
    await verifyCriticalWalletPersistence();
    return true;
  }catch(commitError){
    const failedRevision=Number(state?.storageRevision)||attemptedRevision;
    state=previous;
    state.storageRevision=Math.max(previousRevision,attemptedRevision,failedRevision)+1;
    _autoSnapshotsMemory=Array.isArray(rollbackSnapshots)?cloneWalletStateForRollback(rollbackSnapshots):[];
    try{
      await persistStorageOnly(false);
      await verifyCriticalWalletPersistence();
    }catch(rollbackError){
      throw new Error(`فشل حفظ ${actionLabel} وفشل تأكيد استعادة الحالة السابقة. تجنب إغلاق التطبيق قبل مراجعة النسخة الاحتياطية. سبب الحفظ: ${commitError?.message||commitError}؛ سبب التراجع: ${rollbackError?.message||rollbackError}`);
    }
    throw new Error(`تعذر حفظ ${actionLabel}؛ تمت استعادة البيانات السابقة والتحقق منها. ${commitError?.message||commitError}`);
  }
}

/* =========================================================
   #8.3 GOOGLE DRIVE CLOUD SYNC (Direct Google Drive OAuth and local snapshots)
   ========================================================= */
function updateLocalAutoFreqBtnText(){
  const btn = document.getElementById('btnLocalAutoFreq');
  if(!btn) return;
  const freq = state.prefs?.autoDriveFreq || 'off';
  const map = { off:'🔄 تلقائي', daily:'🔄 تلقائي: يومي', weekly:'🔄 تلقائي: أسبوعي', monthly:'🔄 تلقائي: شهري' };
  btn.textContent = map[freq] || '🔄 تلقائي';
}

function openAutoBackupFreqDialog(){
  const cur = state.prefs?.autoDriveFreq || 'off';
  const opts = [
    ['off', 'معطل (إيقاف النسخ التلقائي)'],
    ['daily', 'يومياً (حفظ نسخة كل يوم)'],
    ['weekly', 'أسبوعياً (حفظ نسخة كل أسبوع)'],
    ['monthly', 'شهرياً (حفظ نسخة كل شهر)']
  ];
  const html = `<div class="cs-opt-list">` + opts.map(([v, lbl])=>`
    <button type="button" class="cs-opt-btn ${cur===v?'selected':''}" onclick="closeAppDialog();saveAutoDriveBackupFreq('${v}')">
      <span class="mh-opt-name">${esc(lbl)}</span>${mhOptCheck(cur===v)}
    </button>
  `).join('') + `</div>`;
  showAppCustomForm('نوع النسخ المحلي التلقائي', html, null, true);
}

async function saveAutoDriveBackupFreq(freq){
  state.prefs = state.prefs || {};
  state.prefs.autoDriveFreq = freq || 'off';
  if(freq !== 'off'){
    try{ await createAutomaticLocalSnapshot('تفعيل النسخ التلقائي'); }
    catch(_){ toast('تعذر إنشاء النسخة المحلية؛ تحقق من تشغيل التطبيق عبر اتصال آمن HTTPS'); return; }
  }
  persist();
  updateLocalAutoFreqBtnText();
  renderAutoSnapshotsList();
  toast(freq === 'off' ? 'تم إيقاف النسخ التلقائي' : 'تم تفعيل النسخ التلقائي وحفظ نسخة فورية ✓');
}

/* 2.0.59: every automatic backup is its own entry with its time
   and its source/reason. Several can exist on the same day and a
   new one never overwrites an earlier same-day backup (it used to
   replace the day's entry, so only the last backup of the day
   survived and none of them showed a time or a reason). The list
   keeps the newest 10 entries in total, same cap as restore
   points, so creating one kind no longer prunes the other to 5. */
const MH_AUTO_SNAP_KEEP = 10;
function mhSnapshotWhen(s){
  /* Entries saved before 2.0.59 have no time/source; recover the
     time from the backup document's own createdAt when possible. */
  let at = s && (s.createdAt || '');
  if(!at && s && typeof s.payload === 'string'){
    const m = s.payload.match(/"createdAt"\s*:\s*"([^"]+)"/);
    if(m) at = m[1];
  }
  const dt = at ? new Date(at) : null;
  const time = (s && s.time) || (dt && !isNaN(dt)
    ? dt.toLocaleTimeString(state.prefs?.lang === 'en' ? 'en-GB' : 'ar-EG',
        { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '');
  return { date: (s && s.date) || '', time,
           source: String((s && s.source) || 'نسخ تلقائي') };
}
async function createAutomaticLocalSnapshot(source){
  _autoSnapshotsMemory = Array.isArray(_autoSnapshotsMemory) ? _autoSnapshotsMemory : [];
  const previousSnapshots=cloneWalletStateForRollback(_autoSnapshotsMemory);
  const previousBackupDate=state.prefs?.lastLocalBackup;const previousBackupAt=state.prefs?.lastLocalBackupAt;
  const dStr = today();
  // Never fall back to an unverified plaintext snapshot when hashing or backup creation fails.
  const backupDocument = await createBackupDocument(state);
  const now = new Date();
  const entry = {
    id: uid('snap'),
    date: dStr,
    time: now.toLocaleTimeString('ar-EG'),
    createdAt: now.toISOString(),
    source: String(source || 'نسخ تلقائي مجدول'),
    txCount: (state.transactions||[]).length,
    payload: backupDocument
  };
  _autoSnapshotsMemory.unshift(entry);
  _autoSnapshotsMemory = _autoSnapshotsMemory.slice(0, MH_AUTO_SNAP_KEEP);
  /* 2.0.66 (Mohamed): a local automatic snapshot is not a Drive backup;
     it gets its own date and never silences the external-backup alert. */
  state.prefs.lastLocalBackup = dStr;state.prefs.lastLocalBackupAt = now.toISOString();
  try{ localStorage.setItem('mh_last_auto_snap', dStr); }catch(_){}
  try{await persistAutoSnapshotStore();}
  catch(err){_autoSnapshotsMemory=previousSnapshots;if(previousBackupDate===undefined)delete state.prefs.lastLocalBackup;else state.prefs.lastLocalBackup=previousBackupDate;if(previousBackupAt===undefined)delete state.prefs.lastLocalBackupAt;else state.prefs.lastLocalBackupAt=previousBackupAt;throw err;}
}

function renderAutoSnapshotsList(){
  const cntEl = document.getElementById('autoSnapsCountLbl');
  const snaps = _autoSnapshotsMemory || [];
  if(cntEl) cntEl.textContent = String(snaps.length);
  const syncBtn = document.getElementById('btnCloudSyncSetup');
  if(syncBtn){
    const hasCloud = typeof xwEffectiveGoogleClientId==='function' ? !!xwEffectiveGoogleClientId() : !!state.prefs?.driveClientId;
    syncBtn.textContent = hasCloud ? '☁ إعداد Google جاهز' : '⚙ إعداد Google';
  }
}

function openAutoSnapshotsDialog(){
  const snaps = _autoSnapshotsMemory || [];
  if(!snaps.length){
    toast('لا توجد نسخ تلقائية محفوظة بعد. فعّل النسخ التلقائي أولاً.');
    return;
  }
  const localAt=state.prefs?.lastLocalBackupAt;const html = `<p class="hint">نسخة على الجهاز: ${localAt?esc(new Date(localAt).toLocaleString(state.prefs?.lang==='en'?'en-GB':'ar-EG',{dateStyle:'medium',timeStyle:'short'})):esc(formatDateDMY(state.prefs?.lastLocalBackup||snaps[0]?.date||''))}</p><div class="cs-opt-list">` + snaps.map((s, idx)=>{
    const w = mhSnapshotWhen(s);
    return `
    <div class="mh-snap-row">
      <span class="mh-snap-meta bidi-ar">
        <span class="mh-snap-when">📅 <bdi>${esc(formatDateDMY(w.date))}</bdi>${w.time ? ` · <bdi>${esc(w.time)}</bdi>` : ''}</span>
        <span class="mh-snap-source" title="${esc(w.source)}">${esc(w.source)} · <bdi>${s.txCount||0}</bdi> معاملة</span>
      </span>
      <button type="button" class="smallbtn u-bdc-var-mint u-c-var-mint" onclick="closeAppDialog();restoreFromAutoSnapshot(${idx})">استعادة</button>
    </div>`;
  }).join('') + `</div>`;
  showAppCustomForm('النسخ التلقائية المحفوظة', html, null, true);
}

async function createPreRestoreSnapshot(source){
  // A restore-point must never overwrite the scheduled same-day snapshot.
  _autoSnapshotsMemory = Array.isArray(_autoSnapshotsMemory) ? _autoSnapshotsMemory : [];
  const payload = await createBackupDocument(state);
  const now = new Date();
  const entry = {
    id: uid('pre-restore'),
    date: today(),
    time: now.toLocaleTimeString('ar-EG'),
    createdAt: now.toISOString(),
    source: String(source || 'استعادة'),
    txCount: (state.transactions || []).length,
    payload
  };
  const previousSnapshots=_autoSnapshotsMemory.filter(x=>String(x.id)!==String(entry.id));
  _autoSnapshotsMemory.unshift(entry);
  _autoSnapshotsMemory = _autoSnapshotsMemory.slice(0, MH_AUTO_SNAP_KEEP);
  try{await persistAutoSnapshotStore();}
  catch(err){_autoSnapshotsMemory=previousSnapshots;throw err;}
  return entry;
}

function validateRestoredState(parsedDoc){
  const source=parsedDoc?.state;
  if(!source || typeof source!=='object' || Array.isArray(source)) throw new Error('بنية النسخة الاحتياطية غير صالحة');
  let restored;
  try{restored=JSON.parse(JSON.stringify(source));}catch(_){throw new Error('تعذر قراءة بيانات النسخة الاحتياطية');}
  if(!Array.isArray(restored.transactions)) throw new Error('قائمة المعاملات غير موجودة أو غير صالحة');
  const arrayKeys=['accounts','cards','cardOps','cardPayments','commitments','commitmentPayments','ledger','categories','incomeCategories','budgets','goals','goalMovements','recurringRules','currencies','currencyRates','auditLog','restoreLog','alertRules','duplicateReviews','importBatches','cancelledTransactions','savedTransactionFilters'];
  for(const key of arrayKeys){
    if(restored[key]!==undefined && !Array.isArray(restored[key])) throw new Error(`البيانات داخل النسخة غير صالحة: ${key}`);
    if(restored[key]===undefined) restored[key]=[];
  }
  delete restored.annualPlanItems; /* annual report removed */
  restored.prefs=restored.prefs&&typeof restored.prefs==='object'&&!Array.isArray(restored.prefs)?restored.prefs:{};
  restored.salaryConfig=restored.salaryConfig&&typeof restored.salaryConfig==='object'&&!Array.isArray(restored.salaryConfig)?restored.salaryConfig:{};
  restored.salaryMonths=restored.salaryMonths&&typeof restored.salaryMonths==='object'&&!Array.isArray(restored.salaryMonths)?restored.salaryMonths:{};
  restored.planMonths=restored.planMonths&&typeof restored.planMonths==='object'&&!Array.isArray(restored.planMonths)?restored.planMonths:{};
  restored.planGrid=(restored.planGrid&&typeof restored.planGrid==='object'&&Array.isArray(restored.planGrid.cols)&&Array.isArray(restored.planGrid.rows))?restored.planGrid:null;
  restored.planConfig=restored.planConfig&&typeof restored.planConfig==='object'&&!Array.isArray(restored.planConfig)?restored.planConfig:{};
  restored.categoryTree=restored.categoryTree&&typeof restored.categoryTree==='object'&&!Array.isArray(restored.categoryTree)?restored.categoryTree:{expense:{},income:{}};
  for(const kind of ['expense','income']) if(!restored.categoryTree[kind]||typeof restored.categoryTree[kind]!=='object'||Array.isArray(restored.categoryTree[kind])) restored.categoryTree[kind]={};
  const maxTransactions=500000;
  if(restored.transactions.length>maxTransactions) throw new Error('عدد المعاملات في النسخة يتجاوز الحد الآمن للاستيراد');
  const idCollections=['transactions','accounts','cards','cardOps','cardPayments','commitments','commitmentPayments','ledger','budgets','goals','goalMovements','recurringRules','auditLog','restoreLog','duplicateReviews','importBatches','cancelledTransactions','savedTransactionFilters'];
  for(const key of idCollections){
    const seen=new Set();
    for(let i=0;i<restored[key].length;i++){
      const item=restored[key][i];
      if(!item||typeof item!=='object'||Array.isArray(item)) throw new Error(`عنصر غير صالح داخل ${key} (${i+1})`);
      if(item.id!==undefined&&item.id!==null&&String(item.id)!==''){
        const id=String(item.id);
        if(seen.has(id)) throw new Error(`معرّف مكرر داخل ${key}: ${id}`);
        seen.add(id);
      }
    }
  }
  for(let i=0;i<restored.transactions.length;i++){
    const tx=restored.transactions[i];
    if(tx.amount!==undefined && !Number.isFinite(Number(tx.amount))) throw new Error(`مبلغ غير صالح في المعاملة ${i+1}`);
  }
  /* 2.0.28: a date that merely looks like YYYY-MM-DD is not enough —
     2026-02-31 and 2026-13-01 used to restore fine and then break
     month maths downstream. Reject any non-calendar date in the dated
     collections before the backup can replace live state. Empty or
     missing dates stay allowed, as before. */
  const isCalendarDate=v=>{
    const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
    if(!m)return false;
    const y=+m[1],mo=+m[2],d=+m[3];
    return mo>=1&&mo<=12&&d>=1&&d<=new Date(y,mo,0).getDate();
  };
  const datedFields={transactions:['date'],ledger:['date'],cardOps:['date','dueDate'],cardPayments:['date'],commitments:['dueDate']};
  for(const [key,fields] of Object.entries(datedFields)){
    for(let i=0;i<restored[key].length;i++){
      for(const field of fields){
        const v=restored[key][i][field];
        if(v!==undefined&&v!==null&&v!==''&&!isCalendarDate(v))throw new Error(`تاريخ غير صالح داخل ${key} (${i+1}): ${String(v).slice(0,10)}`);
      }
    }
  }
  // Backups from pre-EGP-only releases are normalized before they can replace
  // the live state. Missing historical FX fails the restore without mutation.
  if(typeof buildSingleCurrencyState==='function' && !(Number(restored.singleCurrencySchemaVersion)>=1)){
    restored=buildSingleCurrencyState(restored);
  }else if(Number(restored.singleCurrencySchemaVersion)>=1){
    restored.prefs.defaultCurrency='EGP';
    restored.currencies=[{code:'EGP',name:'جنيه مصري',rate:1}];
    restored.currencyRates=[];
  }
  return stripRetiredAttachments(restored);
}

function preserveDeviceSecurityAndDrivePrefs(oldPrefs, newState){
  newState.prefs = newState.prefs || {};
  const op = oldPrefs || {};
  // Never import device-bound secrets or cloud credentials from a backup file.
  // Keep them only from the currently active device after cleaning imported data.
  const localOnlyKeys = [
    'secPin', 'secPinHash', 'secPinSalt', 'bioEnabled', 'bioCredentialId',
    'appLockOnStart', 'bioOnPrivacy',
    'driveEmail', 'driveWebhookUrl', 'driveAccessToken', 'driveClientId', 'driveSharedSecret',
    'ghToken', 'ghGistId', 'syncProvider', 'driveFolderId', 'lastDriveBackupAt',
    'autoDriveFreq', 'lastDriveBackup', 'lastBackupDate'
  ];
  for(const k of localOnlyKeys) delete newState.prefs[k];
  for(const k of localOnlyKeys){
    if(['driveEmail','driveWebhookUrl','driveAccessToken','driveSharedSecret','ghToken','ghGistId','syncProvider'].includes(k))continue;
    if(op[k] !== undefined && op[k] !== '') newState.prefs[k] = op[k];
  }
  return newState;
}

function restoreFromAutoSnapshot(idx){
  const snapshot=(_autoSnapshotsMemory||[])[idx];
  if(!snapshot || !snapshot.payload) return;
  const _w = mhSnapshotWhen(snapshot);
  showAppConfirm('استعادة نسخة تلقائية',`هل تريد استعادة النسخة المحفوظة بتاريخ ${formatDateDMY(_w.date)}${_w.time ? ' الساعة ' + _w.time : ''} (${_w.source})؟`,async()=>{
    let previousState=null;
    try{
      if(typeof flushLiveDatabaseWrites==='function') await flushLiveDatabaseWrites();
      previousState=cloneWalletStateForRollback(state);
      const parsedDoc=await parseBackupDocument(snapshot.payload);
      const restored=validateRestoredState(parsedDoc);
      repairKnownLegacyFinance(restored);
      /* 2.0.29: a restore must bring back the saved due dates exactly.
         Migrating here recomputed them, so the pre-edit snapshot never
         actually restored the old dates. Setting the marker (without
         touching any date) also stops boot from recomputing them on
         the next open; a card-terms edit or .mmbak import still can. */
      restored.cardDueDateMigrationV1=1;
      await createPreRestoreSnapshot('قبل استعادة نسخة محلية');
      const rollbackSnapshots=cloneWalletStateForRollback(_autoSnapshotsMemory||[]);
      const oldPrefs=JSON.parse(JSON.stringify(state.prefs||{}));
      const localRestoreHistory=Array.isArray(state.restoreLog)?state.restoreLog.slice(0,100):[];
      delete restored.autoSnapshots;
      state=preserveDeviceSecurityAndDrivePrefs(oldPrefs,restored);
      state.restoreLog=localRestoreHistory;
      state.restoreLog.unshift({id:uid('restore'),at:new Date().toISOString(),source:'نسخة محلية',integrity:parsedDoc.integrity,result:'success'});
      state.restoreLog=state.restoreLog.slice(0,100);
      syncCategoryTrees();
      if(typeof auditRecord==='function') auditRecord('استعادة','نسخة احتياطية',snapshot.id,null,{source:'نسخة محلية',integrity:parsedDoc.integrity});
      await commitCriticalWalletState(previousState,rollbackSnapshots,'استعادة النسخة المحلية');
      applyPreferences();renderAll();if(typeof renderManagementHub==='function')renderManagementHub();
      toast(parsedDoc.integrity==='verified'?'تم التحقق من النسخة واستعادتها وحفظها محلياً ✓':'تمت استعادة نسخة قديمة غير مزودة ببصمة تحقق وحفظها محلياً');
    }catch(err){
      if(previousState&&restoreWalletStateAfterCriticalFailure(previousState)){try{applyPreferences();renderAll();}catch(_){}}
      toast(err?.message||'تعذر استعادة النسخة؛ لم يتم اعتماد التغيير');
    }
  },false);
}

async function quickShareBackupToDrive(){
  const p = state.prefs || {};
  let bytes, fileName;
  try{
    ({bytes, fileName} = await mmbakBackupBytes());
  }catch(err){
    toast('تعذر تجهيز ملف النسخة الاحتياطية');
    return;
  }
  // كل مسارات التصدير بقت بتطلع نفس ملف .mmbak المفتوح، مفيش JSON ولا تشفير.
  if(navigator.share){
    try{
      const shareFile = new File([bytes], fileName, {type:'application/octet-stream'});
      if(!navigator.canShare || navigator.canShare({files: [shareFile]})){
        await navigator.share({
          title: fileName,
          text: xwTrIfEn('نسخة محفظتي .mmbak — اختر Google Drive للحفظ'),
          files: [shareFile]
        });
        state.prefs.lastBackupDate = today();
        persist();
        toast('تمت مشاركة ملف .mmbak؛ احتفظ به في مكان آمن');
        return;
      }
    }catch(err){
      if(err && err.name === 'AbortError') return;
    }
  }
  if(p.driveClientId){
    await exportBackupToGoogleDrive(false);
    return;
  }
  await triggerEasyDriveSave(bytes, fileName);
}

async function triggerEasyDriveSave(bytes, fileName){
  const blob = new Blob([bytes], {type: 'application/octet-stream'});
  if(window.showSaveFilePicker){
    try{
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: 'Mahfazti backup', accept: {'application/octet-stream': ['.mmbak']} }]
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      toast('تم حفظ النسخة بنجاح ✓');
      return;
    }catch(err){
      if(err && err.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  toast('تم تنزيل ملف النسخة الاحتياطية .mmbak ✓');
}

async function checkScheduledDriveBackupOnBoot(){
  renderAutoSnapshotsList();
  const freq = state.prefs?.autoDriveFreq || 'off';
  if(freq === 'off') return;
  const last = localStorage.getItem('mh_last_auto_snap') || state.prefs?.lastLocalBackup || '';
  const todayStr = today();
  if(last === todayStr) return;
  const nowDate = new Date();
  let due = false;
  if(!last){
    due = true;
  } else {
    const lastDt = new Date(last + 'T00:00:00');
    const diffDays = Math.floor((nowDate - lastDt) / (1000 * 60 * 60 * 24));
    if(freq === 'daily' && diffDays >= 1) due = true;
    else if(freq === 'weekly' && diffDays >= 7) due = true;
    else if(freq === 'monthly' && diffDays >= 30) due = true;
  }
  if(due && (state.transactions?.length || state.accounts?.length)){
    await createAutomaticLocalSnapshot('نسخ تلقائي مجدول');
    try{ localStorage.setItem('mh_last_auto_snap', todayStr); }catch(_){}
    await persistCurrentStateStore();
    renderAutoSnapshotsList();
  }
}

function openFilePicker(id){ const e=document.getElementById(id); if(e){ e.value=''; e.click(); } }
/* The app's own backup file is an .mmbak: a plain Money Manager database written
   by mmbak.js, so Money Manager can open it too. The password-encrypted JSON
   document (backup.js) still backs the cloud backup, which carries everything. */
function requestEncryptedBackup(destination='local'){
  const en=state.prefs?.lang==='en';
  const t=(ar,eng)=>en?eng:ar;
  showAppCustomForm(t('نسخة احتياطية مشفرة','Encrypted backup'),'<p class="hint">'+t('احفظ كلمة المرور في مكان آمن؛ لا يمكن استرداد النسخة بدونها. هذه النسخة لا تعمل مباشرة داخل Money Manager.','Keep the password safe; it cannot be recovered. This format is not directly compatible with Money Manager.')+'</p><div class="c-list"><div class="c-row"><label for="mhBackupPass">'+t('كلمة المرور','Password')+'</label><input id="mhBackupPass" type="password" autocomplete="new-password"></div><div class="c-row"><label for="mhBackupConfirm">'+t('تأكيد كلمة المرور','Confirm password')+'</label><input id="mhBackupConfirm" type="password" autocomplete="new-password"></div></div>',()=>{
    const p=document.getElementById('mhBackupPass'),c=document.getElementById('mhBackupConfirm');
    const pass=p?.value||'';
    if(pass.length<8||pass!==c?.value){toast(t('كلمة المرور لا تقل عن 8 أحرف ويجب تطابقها','Use at least 8 characters and matching passwords'));return false;}
    p.value='';c.value='';if(destination==='cloud')exportEncryptedCloudBackup(pass);else exportEncryptedLocalBackup(pass);return true;
  });
}
async function exportEncryptedLocalBackup(passphrase){
  try{
    await flushLiveDatabaseWrites();
    const documentText=await createEncryptedBackupDocument(state,passphrase);
    const blob=new Blob([documentText],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Mahfazti-Encrypted-'+today()+'.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    toast('تم تجهيز النسخة المشفرة والتحقق منها ✓',{immediate:true});
  }catch(err){toast(err.message||'تعذر إنشاء النسخة المشفرة',{immediate:true});}
  finally{passphrase='';}
}
async function backup(){
  try{
    await exportMmbakBackup();
  }catch(err){
    toast(err?.message || 'تعذر إنشاء ملف النسخة الاحتياطية');
  }
}

async function applyImportedBackupState(parsedDoc,source,encrypted){
  if(typeof flushLiveDatabaseWrites==='function') await flushLiveDatabaseWrites();
  const previousState=cloneWalletStateForRollback(state);
  const restored=validateRestoredState(parsedDoc);
  repairKnownLegacyFinance(restored);
  /* 2.0.29: same exact-restore rule as the local snapshot path above —
     keep the backup's due dates as saved and mark the migration done
     so boot does not recompute them afterwards. */
  restored.cardDueDateMigrationV1=1;
  await createPreRestoreSnapshot('قبل الاستيراد من '+source);
  const rollbackSnapshots=cloneWalletStateForRollback(_autoSnapshotsMemory||[]);
  try{
    delete restored.autoSnapshots;
    const oldPrefs=JSON.parse(JSON.stringify(state.prefs||{}));
    const restoreHistory=Array.isArray(state.restoreLog)?state.restoreLog.slice(0,100):[];
    state=preserveDeviceSecurityAndDrivePrefs(oldPrefs,restored);
    state.restoreLog=restoreHistory;
    state.restoreLog.unshift({id:uid('restore'),at:new Date().toISOString(),source:String(source),integrity:parsedDoc.integrity,result:'success'});
    state.restoreLog=state.restoreLog.slice(0,100);
    syncCategoryTrees();
    if(typeof auditRecord==='function') auditRecord('استعادة','نسخة احتياطية',source,null,{integrity:parsedDoc.integrity,encrypted:!!encrypted});
    await commitCriticalWalletState(previousState,rollbackSnapshots,'استيراد النسخة الاحتياطية');
  }catch(err){
    if(restoreWalletStateAfterCriticalFailure(previousState)){try{applyPreferences();renderAll();}catch(_){}}
    throw err;
  }
  try{applyPreferences();renderAll();if(typeof renderManagementHub==='function')renderManagementHub();const pv=document.getElementById('mmbakPreview');if(pv)pv.innerHTML='';}
  catch(renderError){console.warn('Backup restore committed; view refresh deferred',renderError);}
  const integrityText=parsedDoc.integrity==='verified'?'تم التحقق من بصمة SHA-256 للنسخة':(parsedDoc.integrity==='authenticated'?'تم التحقق من تشفير ومصادقة النسخة':'تم استيراد نسخة قديمة غير مزودة ببصمة تحقق');
  toast(xwPick(`${integrityText}${encrypted?' وفك تشفيرها':''} من ${source}؛ تم التحقق من الحفظ محلياً ✓`,`Backup verified${encrypted?' and decrypted':''} from ${source}; saved locally ✓`));
  return true;
}
function restoreBackupText(rawText, source){
  if(isEncryptedBackupDocument(rawText)){
    showAppPrompt(
      'فك تشفير النسخة الاحتياطية',
      'أدخل كلمة مرور النسخة المشفرة',
      '',
      async pass => {
        try{
          const parsedDoc = await parseEncryptedBackupDocument(rawText, pass);
          await applyImportedBackupState(parsedDoc, source, true);
        }catch(err){
          toast(err?.message || 'تعذر فك تشفير النسخة؛ تحقق من كلمة المرور والملف');
        }
      },
      false,
      'password'
    );
    return;
  }
  parseBackupDocument(rawText).then(parsedDoc=>applyImportedBackupState(parsedDoc, source, false)).catch(err=>{
    toast(err?.message === 'Backup integrity check failed' ? 'النسخة تالفة أو تم تعديلها؛ لم تتم الاستعادة' : (err?.message || 'ملف النسخة غير صالح'));
  });
}

async function restore(e){
  const file = e?.target?.files?.[0];
  if(!file) return;
  try{
    const bytes = new Uint8Array(await file.arrayBuffer());
    /* an .mmbak — the app's own backup, or one from Money Manager itself, raw
       SQLite or ZIP-wrapped — replaces the wallet's financial data. */
    if(typeof mmbakIsSqlite === 'function' && (mmbakIsSqlite(bytes) || mmbakIsZip(bytes))){
      return importMmbakFile(file);
    }
    restoreBackupText(new TextDecoder().decode(bytes), 'الملف');
  }catch(err){
    toast(err?.message || 'تعذرت قراءة ملف النسخة الاحتياطية');
  }
}

let _latestRemoteVer = '';
function dismissUpdateModal(){
  const m = document.getElementById('updateAvailableModal');
  if(m) m.classList.remove('show');
  if(_latestRemoteVer){
    try{ sessionStorage.setItem('mh_upd_dismissed', _latestRemoteVer); }catch(_){}
  }
}
function updateNotesList(notes){
  if(Array.isArray(notes)) return notes.map(s=>String(s).trim()).filter(Boolean);
  return String(notes||'تحسينات جديدة في التطبيق').split(/\n|\+/).map(s=>s.trim()).filter(Boolean);
}
function renderUpdateNotesHtml(notes){
  const dir = (state?.prefs?.lang === 'en') ? 'ltr' : 'rtl';
  return updateNotesList(notes).map(s=>`<div class="u-m-4px-0 u-ub-isolate" dir="${dir}">• ${esc(s.replace(/^•\s*/,''))}</div>`).join('');
}
function showUpdateCardModal(ver, notes){
  const m = document.getElementById('updateAvailableModal');
  if(!m) return;
  _latestRemoteVer = String(ver || '');
  document.getElementById('updModalTitle').textContent = '🚀 تحديث جديد: محفظتي V' + ver;
  document.getElementById('updModalNotes').innerHTML =
    '<div class="u-fw-400 u-mb-6px u-c-var-text" dir="rtl">ملخص التحديث:</div>' +
    renderUpdateNotesHtml(notes);
  m.classList.add('show');
}
function checkForUpdate(silent){
  const box = document.getElementById('updateDetailsBox');
  if(!silent && box) box.innerHTML = '<div class="hint u-m-0">جاري البحث عن تحديثات…</div>';
  fetch('./version.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.json()).then(v=>{
    const rem = String(v.version||v.appVersion||'').trim();
    const notes = (state?.prefs?.lang === 'en' && Array.isArray(v.notesEn) && v.notesEn.length) ? v.notesEn
      : (v.notes === undefined || v.notes === null) ? 'تحسينات عامة في الأداء والاستقرار' : v.notes;
    const notesHtml = renderUpdateNotesHtml(notes);
    if(!rem || rem === APP_VERSION){
      try{ sessionStorage.removeItem('mh_upd_dismissed'); }catch(_){}
      if(!silent){
        if(box) box.innerHTML = `
          <div class="u-jc-space-between u-ai-center u-mb-6px" style="display:flex">
            <b class="u-c-var-mint u-fs-var-fs-caption">✓ أنت على أحدث إصدار (V${esc(APP_VERSION)})</b>
          </div>
          <div class="hint u-m-0 u-fs-var-fs-micro">${notesHtml}</div>
        `;
        toast('أنت على آخر إصدار V' + APP_VERSION);
      }
    } else {
      _latestRemoteVer = rem;
      if(box) box.innerHTML = `
        <div class="u-jc-space-between u-ai-center u-mb-6px" style="display:flex">
          <b class="u-c-var-orange u-fs-var-fs-caption">🚀 يتوفر تحديث جديد: V${esc(rem)}</b>
          <span class="tag">الحالي: V${esc(APP_VERSION)}</span>
        </div>
        <div class="hint u-m-0-0-10px u-fs-var-fs-caption u-c-var-text-sub"><b>أهم التحسينات:</b>${notesHtml}</div>
        <button type="button" class="primary u-p-9px" onclick="forceAppUpdate()">تحديث</button>
      `;
      let dismissed = '';
      try{ dismissed = sessionStorage.getItem('mh_upd_dismissed') || ''; }catch(_){}
      if(!silent || dismissed !== rem){
        showUpdateCardModal(rem, notes);
      }
    }
  }).catch(()=>{
    if(!silent){
      if(box) box.innerHTML = '<div class="hint u-m-0 u-c-var-red">تعذر الاتصال للبحث عن تحديث. تأكد من الإنترنت.</div>';
      toast('تعذر فحص التحديث');
    }
  });
}
function setAppUpdateProgressUI(pct, label){
  const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const modalWrap = document.getElementById('updProgressWrap');
  const modalFill = document.getElementById('updProgressBar');
  const modalTxt = document.getElementById('updProgressText');
  if(modalWrap) modalWrap.style.display = 'block';
  if(modalFill) modalFill.style.width = safePct + '%';
  if(modalTxt) modalTxt.textContent = label || (`جاري تحميل التحديث... ${safePct}%`);
  const topBar = document.getElementById('globalUpdateBar');
  const topFill = document.getElementById('globalUpdateFill');
  const topTxt = document.getElementById('globalUpdateLabel');
  if(topBar) topBar.classList.add('show');
  if(topFill) topFill.style.width = safePct + '%';
  if(topTxt) topTxt.textContent = label || (`جاري التحديث ${safePct}%`);
}

if(typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !window.__xwSwProgressBound){
  window.__xwSwProgressBound = true;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if(window.__xwSwReloading) return;
    window.__xwSwReloading = true;
    setAppUpdateProgressUI(100, 'تم التحديث — جاري إعادة الفتح…');
    const u = new URL(location.href);
    u.searchParams.set('_xw_sw_ready', String(Date.now()));
    location.replace(u.toString());
  });
  navigator.serviceWorker.addEventListener('message', ev => {
    const d = ev?.data;
    if(!d || d.type !== 'SW_UPDATE_PROGRESS') return;
    let lbl = `جاري تحميل التحديث... ${d.loaded}/${d.total} (${d.pct}%)`;
    if(d.stage === 'activating') lbl = 'جاري تفعيل النسخة الجديدة… 98%';
    else if(d.stage === 'reloading') lbl = 'اكتمل التحديث — جاري إعادة الفتح… 100%';
    setAppUpdateProgressUI(d.stage === 'activating' ? 98 : d.pct, lbl);
    if((d.stage === 'activating' || d.stage === 'reloading') && !window.__xwAutoReloadScheduled){
      window.__xwAutoReloadScheduled = true;
      setTimeout(() => {
        if(window.__xwSwReloading) return;
        window.__xwSwReloading = true;
        setAppUpdateProgressUI(100, 'اكتمل التحديث — جاري إعادة الفتح… 100%');
        const u = new URL(location.href);
        u.searchParams.set('_xw_sw_done', String(Date.now()));
        location.replace(u.toString());
      }, 950);
    }
  });
}

async function forceAppUpdate(){
  setAppUpdateProgressUI(8, 'جاري الاتصال بخادم التحديثات…');
  let fallbackTimer = setTimeout(()=>{
    const u=new URL(location.href);
    u.searchParams.set('_xw_refresh',String(Date.now()));
    location.replace(u.toString());
  }, 15000);
  try{
    if('serviceWorker' in navigator){
      const reg=await navigator.serviceWorker.getRegistration();
      if(reg){
        setAppUpdateProgressUI(15, 'جاري فحص ملفات النسخة الجديدة…');
        await reg.update();
        if(reg.waiting){
          setAppUpdateProgressUI(95, 'جاري تفعيل التحديث…');
          reg.waiting.postMessage({type:'SKIP_WAITING'});
          return;
        }
        if(reg.installing){
          setAppUpdateProgressUI(22, 'جاري تحميل ملفات التحديث…');
          return;
        }
      }
    }
  }catch(err){console.warn('Mahfazti service worker update check failed:',err);}
  clearTimeout(fallbackTimer);
  setAppUpdateProgressUI(100, 'جاري إعادة تحميل التطبيق…');
  const u=new URL(location.href);
  u.searchParams.set('_xw_refresh',String(Date.now()));
  location.replace(u.toString());
}
function clearTransactionsAndCats(){
  /* 2.0.26: like every other deletion, clearing keeps an undo
     snapshot (withUndoableDeletion) instead of deleting at once
     with no way back. */
  showAppConfirm('تصفير المعاملات والأقسام', 'هل تريد تصفير جميع المعاملات والتحويلات والأقسام لتصبح فارغة؟ يمكنك التراجع مباشرة بعد التصفير.', async ()=>{
    await withUndoableDeletion('قبل تصفير المعاملات والأقسام', ()=>{
      state.transactions=[]; state.ledger=[];
      state.categories=[]; state.incomeCategories=[];
      state.categoryTree={expense:{}, income:{}};
    }, 'تم تصفير المعاملات والأقسام ✓');
  }, true);
}
function resetApp(){
  showAppConfirm('حذف كل بيانات التطبيق', 'هل أنت متأكد من حذف كل بيانات التطبيق والنسخ المحلية نهائياً من هذا الجهاز؟', async ()=>{
    try{await resetLocalWalletStorage();location.reload();}
    catch(err){toast(err?.message||'تعذر حذف بيانات التطبيق');}
  }, true);
}

