/* storage.js */

/* ---- Original app.js lines 1-192 ---- */
/* Core constants loaded from core.js */

function createEmptyPersistedState(){
  return {transactions:[],paid:0,savings:0,debtTotal:0};
}
let _annualReportDataRemoved=false;
function normalizePersistedState(input){
  let next=input && typeof input==='object' && !Array.isArray(input) && Array.isArray(input.transactions) ? input : createEmptyPersistedState();
  next.salaryConfig=next.salaryConfig||{};
  next.salaryMonths=next.salaryMonths||{};
  next.cards=Array.isArray(next.cards)?next.cards:[];
  next.cardOps=Array.isArray(next.cardOps)?next.cardOps:[];
  next.cardPayments=Array.isArray(next.cardPayments)?next.cardPayments:[];
  next.commitments=Array.isArray(next.commitments)?next.commitments:[];
  next.commitmentPayments=Array.isArray(next.commitmentPayments)?next.commitmentPayments:[];
  next.accounts=Array.isArray(next.accounts)?next.accounts:[];
  next.ledger=Array.isArray(next.ledger)?next.ledger:[];
  next.importBatches=Array.isArray(next.importBatches)?next.importBatches:[];
  next.cancelledTransactions=Array.isArray(next.cancelledTransactions)?next.cancelledTransactions:[];
  const loadedRevision=Number(next.storageRevision);
  next.storageRevision=Number.isSafeInteger(loadedRevision)&&loadedRevision>=0?loadedRevision:0;
  next.reportDefaults=next.reportDefaults||{};
  if('annualPlanItems' in next)_annualReportDataRemoved=true;
  delete next.annualPlanItems; /* annual report removed */
  next.categories=Array.isArray(next.categories)?next.categories:[];
  next.incomeCategories=Array.isArray(next.incomeCategories)?next.incomeCategories:[];
  next.categoryTree=next.categoryTree||{expense:{},income:{}};
  next.categoryTombstones=next.categoryTombstones&&typeof next.categoryTombstones==='object'?next.categoryTombstones:{expense:{main:[],sub:{}},income:{main:[],sub:{}}};
  /* a brand-new profile had no ready categories, so no transaction could be
     added before creating a category by hand. Seed a standard set only for a truly fresh profile
     (no categories, no transactions, no accounts, no cards, no ledger) — never for an existing one. */
  const _freshProfile = !next.categories.length && !next.incomeCategories.length && !(next.transactions||[]).length && !(next.accounts||[]).length && !(next.cards||[]).length && !(next.ledger||[]).length;
  if(_freshProfile){
    /* V15.3.248: a profile created in English starts with English default categories. */
    const _seedEn = String((next.prefs && next.prefs.lang) || 'ar') === 'en';
    next.categories = _seedEn
      ? ['Food','Transport','Housing','Bills & Utilities','Health','Shopping','Entertainment','Education','Other']
      : ['طعام','مواصلات','سكن','فواتير وخدمات','صحة','تسوق','ترفيه','تعليم','أخرى'];
    next.incomeCategories = _seedEn ? ['Salary','Freelance','Other'] : ['مرتب','أعمال حرة','أخرى'];
  }
  next.prefs=next.prefs&&typeof next.prefs==='object'&&!Array.isArray(next.prefs)?next.prefs:{
    lang:'ar',fontFamily:'system',fontSize:'1',theme:'green',bgMode:'mm' /* 2.0.65: a new user starts green, not red; a saved theme choice is never touched */,userName:'',defaultAccount:'',
    privacy:false,homeDecimals:false,secPin:'',bioEnabled:false,bioCredentialId:'',
    appLockOnStart:false /* 2.0.66: a new user is not locked before setting a PIN/biometric; saved choices untouched */,bioOnPrivacy:true,autoDriveFreq:'off',lastDriveBackup:'',
    driveClientId:''
  };
  for(const key of ['driveWebhookUrl','driveSharedSecret','driveAccessToken','driveEmail'])delete next.prefs[key];
  return next;
}
let _initialLocalStateRaw='';
let state;
try{
  _initialLocalStateRaw=localStorage.getItem(KEY)||'';
  const parsed=_initialLocalStateRaw?JSON.parse(_initialLocalStateRaw):null;
  state=parsed?.format==='x-wallet-live-database'?null:parsed;
}catch(e){state=null;}
state=normalizePersistedState(state);

/* objects keyed by category name must have no prototype, or a
   category named __proto__/constructor/toString is dropped, miscounted or
   crashes sync (tomb.sub[mc] resolving to Object.prototype). JSON round-trips
   restore a plain object, so convert on every sync/tombstone access. */
function nullProtoCopy(obj){
  const out = Object.create(null);
  if(obj && typeof obj==='object' && !Array.isArray(obj)){
    for(const [k,v] of Object.entries(obj)) out[k] = v;
  }
  return out;
}
function categoryTombstone(kind){
  state.categoryTombstones = state.categoryTombstones && typeof state.categoryTombstones==='object' ? state.categoryTombstones : {};
  const t = state.categoryTombstones[kind] = state.categoryTombstones[kind] && typeof state.categoryTombstones[kind]==='object' ? state.categoryTombstones[kind] : {};
  t.main = Array.isArray(t.main) ? t.main : [];
  t.sub = nullProtoCopy(t.sub);
  for(const mc of Object.keys(t.sub)) if(!Array.isArray(t.sub[mc])) t.sub[mc] = [];
  return t;
}
function syncCategoryTrees(){
  state.categoryTree = state.categoryTree || {expense:{}, income:{}};
  state.categoryTree.expense = nullProtoCopy(state.categoryTree.expense);
  state.categoryTree.income = nullProtoCopy(state.categoryTree.income);
  for(const tree of [state.categoryTree.expense, state.categoryTree.income]){
    for(const mc of Object.keys(tree)) if(!Array.isArray(tree[mc])) tree[mc] = [];
  }
  /* a deleted category must stay deleted even if old transactions still
     reference it; tombstones stop sync from resurrecting it (and its subcategories). */
  const tombExp = categoryTombstone('expense'), tombInc = categoryTombstone('income');
  for(const mc of tombExp.main) delete state.categoryTree.expense[mc];
  for(const mc of tombInc.main) delete state.categoryTree.income[mc];
  state.categories = (state.categories||[]).filter(c=>!tombExp.main.includes(c));
  state.incomeCategories = (state.incomeCategories||[]).filter(c=>!tombInc.main.includes(c));
  for(const [mc, subs] of Object.entries(tombExp.sub)) if(state.categoryTree.expense[mc]) state.categoryTree.expense[mc] = state.categoryTree.expense[mc].filter(sc=>!subs.includes(sc));
  for(const [mc, subs] of Object.entries(tombInc.sub)) if(state.categoryTree.income[mc]) state.categoryTree.income[mc] = state.categoryTree.income[mc].filter(sc=>!subs.includes(sc));
  const expSubsSet = new Set(Object.values(state.categoryTree.expense).flat());
  const incSubsSet = new Set(Object.values(state.categoryTree.income).flat());
  for(const c of (state.categories||[])){
    if(c && !state.categoryTree.expense[c] && !expSubsSet.has(c)){
      state.categoryTree.expense[c] = [];
    }
  }
  for(const c of (state.incomeCategories||[])){
    if(c && !state.categoryTree.income[c] && !incSubsSet.has(c)){
      state.categoryTree.income[c] = [];
    }
  }
  for(const tx of (state.transactions||[])){
    if(tx.type !== 'expense' && tx.type !== 'income') continue;
    const tree = tx.type === 'income' ? state.categoryTree.income : state.categoryTree.expense;
    const catList = tx.type === 'income' ? state.incomeCategories : state.categories;
    const mc = String(tx.category||'').trim();
    const sc = String(tx.subCategory||'').trim();
    const tomb = tx.type === 'income' ? tombInc : tombExp;
    if(mc && !tomb.main.includes(mc)){
      if(!tree[mc]) tree[mc] = [];
      if(!catList.includes(mc)) catList.push(mc);
      if(sc && !(tomb.sub[mc]||[]).includes(sc) && !tree[mc].includes(sc)) tree[mc].push(sc);
    }
  }
}
// Local automatic snapshots are ordinary local records; portable backup files can be encrypted separately.
let _initialLocalSnapshotsRaw='';
let _autoSnapshotsMemory = [];
try{
  _initialLocalSnapshotsRaw=localStorage.getItem(SNAP_KEY)||'';
  const parsedSnaps=_initialLocalSnapshotsRaw?JSON.parse(_initialLocalSnapshotsRaw):null;
  if(Array.isArray(parsedSnaps)) _autoSnapshotsMemory=parsedSnaps;
}catch(_){}
if(Array.isArray(state.autoSnapshots) && state.autoSnapshots.length){
  if(!_autoSnapshotsMemory.length) _autoSnapshotsMemory=state.autoSnapshots.slice(0,5);
  delete state.autoSnapshots;
}
// Legacy plain-text PIN migration is performed asynchronously by security.js using PBKDF2.
syncCategoryTrees();

let activeYear = new Date().getFullYear();
let activeMonth = new Date().getMonth() + 1;
let homePeriodMode = 'monthly';
let activeCatDrillState = null; // { catName, txType, subFilter }
let activeStatementState = null; // { kind: 'account'|'card', id, year, month, allMonths }

/* A small negative that rounds to zero must never print as "-0"/"-0.00"
   (Math.round(-0.3) is -0 and (-0).toLocaleString() is "-0"), and its
   colour must be neutral: colour follows the DISPLAYED value, not the
   raw one. dispVal = the value exactly as fmtNum will show it. */
/* 2.0.26: round half away from zero, symmetric for negatives
   (Math.round alone rounds -2.5 to -2 but 2.5 to 3, so a negative
   half-piastre used to round toward zero while a positive one
   rounded up). The tiny epsilon only cancels binary float error
   (1.005*100 is 100.49999...), it cannot move a real value. */
const _dispRound=(n,dec)=>{const x=Number(n)||0;const f=dec?100:1;
  const v=Math.sign(x)*Math.round(Math.abs(x)*f+1e-9)/f;return v===0?0:v;};
const fmt=n=>_dispRound(n,true).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtInt=n=>_dispRound(n,false).toLocaleString('en-US');
const dispVal=(n,dec)=>_dispRound(n,dec===undefined?!!state.prefs?.homeDecimals:dec);
const signClsAs=(n,pos,neg)=>{const v=dispVal(n);return v<0?neg:v>0?pos:'';};
const signCls=n=>signClsAs(n,'blue','red');
const amtCls=(n,cls,dec)=>dispVal(n,dec)===0?'':cls;
const fmtNum=n=>(state.prefs?.homeDecimals ? fmt(n) : fmtInt(n));
const egp=n=>fmt(n)+' EGP';
const egpSmart=n=>fmtNum(n)+' EGP';
const fmtSum=n=>fmtNum(n); /* one number format for all summary strips — the old mizan-only 2-decimals rule made Analytics and Wallet show the same total in different formats */
/* 2.0.67: displayed rows must sum to the displayed total. Rounding
   each row and the total on its own lost a pound on screen
   (33.335 x3 showed 33+33+33 beside a 100 total). Largest-remainder
   allocation: floor every row to the display unit (whole pound, or
   piastre when decimals are on), then hand the remaining units to
   the rows with the largest fractional parts. Display only — no
   stored value ever changes. vals = the rows included in total. */
const dispAlloc=(vals,total)=>{
  const dec=!!state.prefs?.homeDecimals, unit=dec?0.01:1;
  const raw=(vals||[]).map(v=>Number(v)||0);
  if(!raw.length)return[];
  const tot=(total===undefined||total===null)?raw.reduce((s,v)=>s+v,0):Number(total)||0;
  const target=Math.round(_dispRound(tot,dec)/unit);
  const scaled=raw.map(v=>v/unit);
  const base=scaled.map(v=>Math.floor(v+1e-9));
  let rem=target-base.reduce((s,v)=>s+v,0);
  const order=scaled.map((v,i)=>({i,frac:v-base[i]}))
    .sort((a,b)=>(b.frac-a.frac)||(a.i-b.i));
  let k=0;
  while(rem>0){base[order[k%order.length].i]++;rem--;k++;}
  while(rem<0){base[order[order.length-1-(k%order.length)].i]--;rem++;k++;}
  return base.map(v=>{const x=round2(v*unit);return x===0?0:x;});
};
/* 2.0.67: a displayed net beside displayed income/expenses equals
   displayed income minus displayed expenses (same pound rule). */
const dispNet=(inc,exp)=>state.prefs?.homeDecimals
  ? round2((Number(inc)||0)-(Number(exp)||0))
  : dispVal(inc)-dispVal(exp);
const maskable=str=>state.prefs?.privacy ? '••••' : str;
const monthKey=d=>String(d||'').slice(0,7);
const selected=()=>String(activeYear)+'-'+String(activeMonth).padStart(2,'0');
const num=id=>Number(document.getElementById(id)?.value)||0;
const val=id=>document.getElementById(id)?.value||'';
const setv=(id,v)=>{let e=document.getElementById(id);if(e)e.value=v??''};
const round2=x=>_dispRound(x,true);
const ceilTo=(x,step)=>Math.ceil(x/step)*step;

let _toastTimer = null;
function toast(s,options={}){
  if(!options.immediate&&typeof _pendingWalletSave!=='undefined'&&_pendingWalletSave&&/^(تم|✓)|✓$/.test(String(s))){
    const pending=_pendingWalletSave;pending.then(ok=>{if(ok)toast(s,{...options,immediate:true});});return;
  }
  let x=document.getElementById('toast');if(!x)return;
  x.textContent=s;x.style.display='block';x.className='toast show'+(options.cls?' '+options.cls:'');x.style.pointerEvents=options.action?'auto':'none';
  if(options.action){
    const btn=document.createElement('button');btn.type='button';btn.textContent=options.label||'تراجع';btn.className='mh-toast-undo';
    btn.onclick=()=>{x.style.display='none';x.classList.remove('show');options.action();};x.append(' ',btn);
  }
  if(_toastTimer)clearTimeout(_toastTimer);
  _toastTimer=setTimeout(()=>{x.style.display='none';x.classList.remove('show');},options.action?10000:(options.cls==='mh-style-toast'?1700:2900));
}

function formatYMArabic(ym){
  if(!ym || !ym.includes('-')) return '—';
  const [y,m]=ym.split('-');
  const isEn = state.prefs?.lang === 'en';
  return `${(isEn ? monthNamesEn : monthNamesAr)[Number(m)-1]||m} ${y}`;
}
function addMonthsYM(ym, add){
  if(!ym || !ym.includes('-')) return selected();
  let [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, (m - 1) + add, 1);
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
}

/* verified IndexedDB primary, immutable legacy copies, retired attachment cleanup. */
const IDB_NAME='MahfaztiSafeDB_v1';
const SHARED_IDB_NAME='XWalletSafeDB_v1535';
const LEGACY_IDB_NAME='XWalletSafeDB';
const IDB_STORE='state_store'; // Kept intact for older builds and migration recovery.
const WALLET_STORE='wallet_v2';
const CACHE_KEY=KEY+'_v2_cache';
let _primaryStorageReady=false;
let _lastCommittedRevision=null;
let _writeQueue=Promise.resolve();
function openSafeIDB(){
  return new Promise((resolve,reject)=>{
    if(!('indexedDB' in window))return reject(new Error('IndexedDB غير متاح'));
    const req=indexedDB.open(IDB_NAME,1);
    req.onupgradeneeded=()=>{
      const db=req.result;
      for(const name of [WALLET_STORE])if(!db.objectStoreNames.contains(name))db.createObjectStore(name);
    };
    req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('أغلق تبويبات محفظتي الأخرى ثم أعد المحاولة'));
  });
}
function parseStoredValue(raw){
  if(raw===null||raw===undefined||raw==='')return null;
  try{return typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return null;}
}
function isRetiredLiveEncryptionRecord(value){
  return !!value&&typeof value==='object'&&['x-wallet-live-database','x-wallet-live-config','x-wallet-live-migration-journal'].includes(value.format);
}
async function readIDBValue(storeName,key){
  const db=await openSafeIDB();
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,'readonly');const req=tx.objectStore(storeName).get(key);
    let value;req.onsuccess=()=>{value=req.result;};
    tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('ألغيت قراءة التخزين'));
  });}finally{db.close();}
}
/* Never upgrade the old database just to inspect it: old encrypted builds must
   remain able to open their own schema for a separately authorized recovery. */
function openLegacyIDB(name=LEGACY_IDB_NAME){
  return new Promise((resolve,reject)=>{
    if(!('indexedDB' in window))return reject(new Error('IndexedDB غير متاح'));
    const req=indexedDB.open(name);let absent=false;
    req.onupgradeneeded=()=>{absent=true;req.transaction.abort();};
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>absent?resolve(null):reject(req.error);
    req.onblocked=()=>reject(new Error('أغلق التبويبات الأخرى قبل قراءة البيانات القديمة'));
  });
}
async function readLegacyIDBValue(key,name=LEGACY_IDB_NAME,storeName=IDB_STORE){
  const db=await openLegacyIDB(name);if(!db)return null;
  try{
    if(!db.objectStoreNames.contains(storeName))return null;
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(storeName,'readonly');const req=tx.objectStore(storeName).get(key);let value;
      req.onsuccess=()=>{value=req.result;};tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}
/* Detection only. Nothing is removed, decrypted or rewritten. */
async function detectLegacyLiveEncryptionData(){
  if(await readIDBValue(WALLET_STORE,'primary_verified'))return false;
  const shared=await readLegacyIDBValue(LEGACY_SHARED_KEY,SHARED_IDB_NAME,WALLET_STORE);
  const verified=await readLegacyIDBValue('primary_verified',SHARED_IDB_NAME,WALLET_STORE);
  if(verified&&Array.isArray(shared?.transactions))return false;
  const keys=[LEGACY_SHARED_KEY,LEGACY_SHARED_SNAP_KEY,'xw_live_database_config_v1','xw_live_migration_journal_v1'];
  for(const key of keys){
    let local=null;try{local=parseStoredValue(localStorage.getItem(key));}catch(_){}
    if(isRetiredLiveEncryptionRecord(local))return true;
    if(isRetiredLiveEncryptionRecord(await readLegacyIDBValue(key)))return true;
  }
  return false;
}
/* The attachment feature is retired. Only this compatibility cleanup remains. */
function stripRetiredAttachments(value){
  if(!value||typeof value!=='object')return value;
  if(Array.isArray(value)){value.forEach(stripRetiredAttachments);return value;}
  delete value.receipts;delete value.receipt;delete value.receiptIds;delete value.receiptRefs;delete value.blobRef;
  if('annualPlanItems' in value){_annualReportDataRemoved=true;delete value.annualPlanItems;} /* also clean old auto-snapshots */
  for(const child of Object.values(value))stripRetiredAttachments(child);
  return value;
}
function cleanWalletCopy(value){return stripRetiredAttachments(JSON.parse(JSON.stringify(value)));}

/* strip annual-report data from a stored copy, including the
   raw JSON strings kept inside migration_original. */
function cleanStoredCopyValue(value){
  if(typeof value==='string'){
    if(!value.includes('annualPlanItems'))return value;
    try{return JSON.stringify(cleanStoredCopyValue(JSON.parse(value)));}catch(_){return value;}
  }
  if(!value||typeof value!=='object')return value;
  const copy=cleanWalletCopy(value);
  for(const key of Object.keys(copy))copy[key]=cleanStoredCopyValue(copy[key]);
  return copy;
}
async function cleanAnnualReportFromStoredCopies(){
  let changed=false;
  for(const key of ['previous_state','migration_original']){
    const stored=await readIDBValue(WALLET_STORE,key);
    if(!stored||!JSON.stringify(stored).includes('annualPlanItems'))continue;
    const cleaned=cleanStoredCopyValue(stored);
    const db=await openSafeIDB();
    try{await new Promise((resolve,reject)=>{
      const tx=db.transaction([WALLET_STORE],'readwrite');tx.objectStore(WALLET_STORE).put(cleaned,key);
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });}finally{db.close();}
    changed=true;
  }
  return changed;
}
async function cleanStoredSnapshots(snapshots){
  const cleaned=[];
  for(const original of Array.isArray(snapshots)?snapshots:[]){
    const entry=cleanWalletCopy(original);
    if(typeof entry.payload==='string'){
      // Local snapshots are plain backup documents. Rebuild their integrity field
      // after dropping retired fields; never retain a checksum for altered content.
      const doc=await parseBackupDocument(entry.payload);
      /* 2.0.59: rebuilding the payload stamps a new createdAt, so
         backfill time/source on pre-2.0.59 entries from the original
         document first or their real backup time is lost for good. */
      if(!entry.time && doc.createdAt){
        const dt=new Date(doc.createdAt);
        if(!isNaN(dt)){ entry.createdAt=doc.createdAt; entry.time=dt.toLocaleTimeString('ar-EG'); }
      }
      if(!entry.source) entry.source='نسخ تلقائي';
      entry.payload=await createBackupDocument(cleanWalletCopy(doc.state));
    }
    cleaned.push(entry);
  }
  return cleaned;
}
function canonicalWalletJSON(value){
  return JSON.stringify(value,(_key,item)=>{
    if(item&&typeof item==='object'&&!Array.isArray(item))return Object.fromEntries(Object.keys(item).sort().map(k=>[k,item[k]]));
    return item;
  });
}
async function verifyStoredWallet(expected){
  // Each read opens a new connection, not the connection that performed the write.
  const stored=await readIDBValue(WALLET_STORE,KEY);
  if(!stored)throw new Error('لم يتم العثور على الحالة بعد الحفظ');
  if(canonicalWalletJSON(stored)!==canonicalWalletJSON(cleanWalletCopy(expected)))throw new Error('لم تتطابق الحالة بعد إعادة فتح التخزين');
  return stored;
}
async function writeWalletPrimary(input,legacyCopy){
  const compact=cleanWalletCopy(input);
  const previous=await readIDBValue(WALLET_STORE,KEY);
  const db=await openSafeIDB();
  try{await new Promise((resolve,reject)=>{
    const tx=db.transaction([WALLET_STORE],'readwrite');const store=tx.objectStore(WALLET_STORE);
    let conflict=null;
    const current=store.get(KEY);
    current.onsuccess=()=>{
      const actual=Number(current.result?.storageRevision)||0;
      if(_lastCommittedRevision!==null&&actual!==_lastCommittedRevision){
        conflict=new Error('تغيرت المحفظة في تبويب آخر. لم يتم استبدال بياناته. أعد تحميل التطبيق قبل المتابعة.');tx.abort();return;
      }
      if(previous)store.put(cleanWalletCopy(previous),'previous_state'); /* no annual-report data in the previous copy */
      if(legacyCopy){store.put(cleanStoredCopyValue(legacyCopy),'migration_original');store.put(_autoSnapshotsMemory,SNAP_KEY);}
      store.put(compact,KEY);
    };
    tx.oncomplete=resolve;tx.onerror=()=>reject(conflict||tx.error);tx.onabort=()=>reject(conflict||tx.error||new Error('ألغيت كتابة المحفظة'));
  });}finally{db.close();}
  try{await verifyStoredWallet(input);}catch(err){
    // Keep the last verified read path if read-back verification fails.
    const rollbackDB=await openSafeIDB();
    try{await new Promise((resolve,reject)=>{
      const tx=rollbackDB.transaction(WALLET_STORE,'readwrite');const store=tx.objectStore(WALLET_STORE);
      const current=store.get(KEY);let conflict=null;
      current.onsuccess=()=>{
        if(JSON.stringify(current.result)!==JSON.stringify(compact)){conflict=new Error('تغير التخزين أثناء التحقق؛ أعد فتح التطبيق لمراجعة أحدث حالة');tx.abort();return;}
        if(previous)store.put(previous,KEY);else store.delete(KEY);
      };
      tx.oncomplete=resolve;tx.onerror=()=>reject(conflict||tx.error);tx.onabort=()=>reject(conflict||tx.error);
    });}finally{rollbackDB.close();}
    throw err;
  }
  _lastCommittedRevision=Number(compact.storageRevision)||0;
  if(legacyCopy){
    const activationDB=await openSafeIDB();
    try{await new Promise((resolve,reject)=>{
      const tx=activationDB.transaction(WALLET_STORE,'readwrite');tx.objectStore(WALLET_STORE).put(true,'primary_verified');
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });}finally{activationDB.close();}
  }
  try{localStorage.setItem(CACHE_KEY,JSON.stringify(compact));}catch(err){console.warn('Optional local cache unavailable:',err);}
  return true;
}
function saveToIndexedDB(dataObj){
  const copy=cleanWalletCopy(dataObj);
  const pending=_writeQueue.catch(()=>{}).then(()=>writeWalletPrimary(copy));_writeQueue=pending;return pending;
}
async function saveAutoSnapshotsStore(){
  const copy=await cleanStoredSnapshots(_autoSnapshotsMemory||[]);const db=await openSafeIDB();
  try{await new Promise((resolve,reject)=>{
    const tx=db.transaction(WALLET_STORE,'readwrite');tx.objectStore(WALLET_STORE).put(copy,SNAP_KEY);
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });}finally{db.close();}
  const reopened=await readIDBValue(WALLET_STORE,SNAP_KEY);
  if(canonicalWalletJSON(reopened)!==canonicalWalletJSON(copy))throw new Error('لم يتم التحقق من حفظ نقطة الاستعادة؛ تم إيقاف التغيير');
  _autoSnapshotsMemory=copy;return true;
}
function shouldRecoverFromIndexedDB(localState,idbState){
  if(!idbState||!Array.isArray(idbState.transactions))return false;
  const lr=Number(localState?.storageRevision)||0,ir=Number(idbState.storageRevision)||0;
  const empty=!(localState?.transactions?.length||localState?.accounts?.length);
  return ir>lr||(ir===lr&&empty&&!!(idbState.transactions.length||idbState.accounts?.length));
}
async function recoverFromIndexedDBIfNeeded(){
  let stored=await readIDBValue(WALLET_STORE,KEY);
  let recovered=false;
  const initialized=await readIDBValue(WALLET_STORE,'primary_verified');
  if(initialized){
    if(!stored||!Array.isArray(stored.transactions))throw new Error('قاعدة محفظتي المستقلة غير مقروءة؛ لا يمكن استبدالها تلقائياً');
    state=normalizePersistedState(cleanWalletCopy(stored));
    const snaps=await readIDBValue(WALLET_STORE,SNAP_KEY);if(Array.isArray(snaps))_autoSnapshotsMemory=snaps;
  }else{
    // A previous Mahfazti build and X-Wallet shared an origin. Copy the existing
    // verified wallet ONCE, without writing to or clearing any shared stores.
    const shared=await readLegacyIDBValue(LEGACY_SHARED_KEY,SHARED_IDB_NAME,WALLET_STORE);
    const sharedVerified=await readLegacyIDBValue('primary_verified',SHARED_IDB_NAME,WALLET_STORE);
    const sharedSnaps=await readLegacyIDBValue(LEGACY_SHARED_SNAP_KEY,SHARED_IDB_NAME,WALLET_STORE);
    let legacyRaw='',legacySnapsRaw='';
    try{legacyRaw=localStorage.getItem(LEGACY_SHARED_KEY)||'';legacySnapsRaw=localStorage.getItem(LEGACY_SHARED_SNAP_KEY)||'';}catch(_){}
    const oldIDB=await readLegacyIDBValue(LEGACY_SHARED_KEY);
    const oldSnaps=await readLegacyIDBValue(LEGACY_SHARED_SNAP_KEY);
    if(stored&&Array.isArray(stored.transactions)){
      // Safely resume a committed-but-not-marked independent initialization.
      state=normalizePersistedState(cleanWalletCopy(stored));recovered=true;
      const snaps=await readIDBValue(WALLET_STORE,SNAP_KEY);if(Array.isArray(snaps))_autoSnapshotsMemory=snaps;
    }else if(sharedVerified){
      if(!Array.isArray(shared?.transactions))throw new Error('النسخة المشتركة السابقة غير مقروءة؛ لن تُستبدل');
      state=normalizePersistedState(cleanWalletCopy(shared));recovered=true;
      if(Array.isArray(sharedSnaps))_autoSnapshotsMemory=sharedSnaps;
    }else{
      const localOriginal=parseStoredValue(legacyRaw);
      if(legacyRaw&&!Array.isArray(localOriginal?.transactions))throw new Error('نسخة التخزين القديمة غير مقروءة');
      if(oldIDB&&!Array.isArray(oldIDB.transactions))throw new Error('قاعدة البيانات القديمة غير مقروءة');
      if(localOriginal){state=normalizePersistedState(cleanWalletCopy(localOriginal));recovered=true;}
      if(shouldRecoverFromIndexedDB(state,oldIDB)){state=normalizePersistedState(cleanWalletCopy(oldIDB));recovered=true;}
      if(shared&&Array.isArray(shared.transactions)&&shouldRecoverFromIndexedDB(state,shared)){
        state=normalizePersistedState(cleanWalletCopy(shared));recovered=true;
      }
      if(legacySnapsRaw){try{const v=JSON.parse(legacySnapsRaw);if(Array.isArray(v))_autoSnapshotsMemory=v;}catch(_){}}
      if(Array.isArray(oldSnaps)&&oldSnaps.length)_autoSnapshotsMemory=oldSnaps;
      if(Array.isArray(sharedSnaps)&&sharedSnaps.length)_autoSnapshotsMemory=sharedSnaps;
    }
    if(state.prefs?.secPinHash?.startsWith('pbkdf2:')&&!state.prefs.secPinSalt){
      try{const salt=localStorage.getItem('xw_device_pin_salt_v1');if(salt)state.prefs.secPinSalt=salt;}catch(_){}
    }
    state=normalizePersistedState(cleanWalletCopy(state));
    _autoSnapshotsMemory=await cleanStoredSnapshots(_autoSnapshotsMemory);
    const original={sharedState:shared||null,sharedSnapshots:sharedSnaps||null,localStateRaw:legacyRaw,localSnapshotsRaw:legacySnapsRaw,indexedDBState:oldIDB||null,indexedDBSnapshots:oldSnaps||null,copiedAt:new Date().toISOString()};
    await writeWalletPrimary(state,original);
    stored=await verifyStoredWallet(state);
    state=normalizePersistedState(cleanWalletCopy(stored));
  }
  _lastCommittedRevision=Number(state.storageRevision)||0;
  _primaryStorageReady=true;syncCategoryTrees();
  if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
  return recovered;
}
async function resetLocalWalletStorage(){
  // Reset JUST Mahfazti. Keep an initialized empty wallet, so a later boot can
  // never re-import X-Wallet accidentally. Do not touch older app stores/keys.
  await flushLiveDatabaseWrites();
  const empty=normalizePersistedState(createEmptyPersistedState());
  const db=await openSafeIDB();
  try{await new Promise((resolve,reject)=>{
    const tx=db.transaction([WALLET_STORE],'readwrite');
    const store=tx.objectStore(WALLET_STORE);store.clear();store.put(empty,KEY);store.put(true,'primary_verified');store.put([],SNAP_KEY);
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });}finally{db.close();}
  await verifyStoredWallet(empty);
  for(const key of [KEY,CACHE_KEY,SNAP_KEY,'mh_last_auto_snap','mh_boot_theme','mh_device_pin_salt_v1','mh_pin_fails_perm','mh_pin_lock_until_perm','mh_error_log_v1','mh_cards_due_mode'])try{localStorage.removeItem(key);}catch(_){}
  _lastCommittedRevision=0;state=empty;_autoSnapshotsMemory=[];
}
async function flushLiveDatabaseWrites(){
  if(_idbSaveTimer){clearTimeout(_idbSaveTimer);_idbSaveTimer=null;await persistStorageOnly(false);}
  await _writeQueue;
}

function updateBackupStatusUI(){
  const lbl = document.getElementById('lastBackupLabel');
  if(lbl){
    const last = state.prefs?.lastBackupDate;
    lbl.textContent = last ? ('آخر نسخة: ' + last) : 'لم يتم التصدير بعد';
  }

}

let _idbSaveTimer = null;
let _storageWarningShown = false;
async function persistStorageOnly(bumpRevision=true){
  if(bumpRevision && state){
    const current=Number(state.storageRevision)||0;
    state.storageRevision=Number.isSafeInteger(current)&&current>=0?current+1:1;
  }
  if(!_primaryStorageReady)throw new Error('لم يكتمل التحقق من التخزين؛ لم يتم الحفظ');
  stripRetiredAttachments(state);
  return saveToIndexedDB(state);
}
let _pendingWalletSave=null;
async function mhRetryPersist(){
  const ok=await persist();
  if(ok){ if(typeof closeAppDialog==='function')closeAppDialog(); toast('اتحفظت البيانات على الجهاز ✓',{immediate:true}); }
}
async function mhExportBackupNow(){
  try{
    const {bytes,fileName}=await mmbakBackupBytes();
    await triggerEasyDriveSave(bytes,fileName);
  }catch(err){ toast('تعذر تجهيز ملف النسخة الاحتياطية',{immediate:true}); }
}
function persist(onlyActiveScreen){
  if(state&&state.autoSnapshots)delete state.autoSnapshots;
  const previousRevision=Number(state?.storageRevision)||0;
  state.storageRevision=Number.isSafeInteger(previousRevision)&&previousRevision>=0?previousRevision+1:1;
  const pending=persistStorageOnly(false).then(()=>{
    _storageWarningShown=false;return true;
  }).catch(err=>{
    console.error('Mahfazti local persistence failed:',err);
    _storageWarningShown=true;
    /* 2.0.66 (Mohamed): clearer storage failure with retry and an
       immediate export, instead of a toast that only says check space. */
    if(typeof showAppCustomForm==='function'&&!document.querySelector('#appDialogModal.show')){
      const reason=String(err?.message||'');
      showAppCustomForm('تعذر حفظ البيانات على الجهاز',
        '<p class="hint">بياناتك لسه موجودة في التطبيق دلوقتي، بس الحفظ على الجهاز فشل'+(reason?' ('+esc(reason)+')':'')+'. ما تقفلش التطبيق قبل ما تحاول تاني أو تصدّر نسخة. السبب غالبًا مساحة التخزين أو وضع التصفح الخاص.</p>'+
        '<div class="actions"><button type="button" class="primary" onclick="mhRetryPersist()">إعادة المحاولة</button>'+
        '<button type="button" class="secondary" onclick="mhExportBackupNow()">تصدير نسخة دلوقتي</button></div>',null,true);
    }else{
      toast('تعذر حفظ البيانات محلياً. احتفظ بالتطبيق مفتوحاً وتحقق من مساحة التخزين.',{immediate:true});
    }
    return false;
  });
  _pendingWalletSave=pending;
  pending.then(()=>{if(_pendingWalletSave===pending)_pendingWalletSave=null;});
  try{updateBackupStatusUI();renderActiveScreenOnly(onlyActiveScreen);}catch(err){console.error('Mahfazti UI update failed:',err);}
  return pending;
}

/* Custom Unified Dialog System */
