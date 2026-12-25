// Retire only the old backup-password biometric record, never the app lock.
try { localStorage.removeItem('mh_backup_biometric_prf_v1'); } catch (_) {}
/* Mahfazti cloud backups: the same .mmbak file the local export writes, uploaded
   to Google Drive as it is. Old password-encrypted backups still restore. */
async function syncCloudNow(){
  try{
    await authorizeGoogleDrive();
    await exportBackupToGoogleDrive(false);
  }catch(error){toast(error.message||'تعذر تجهيز النسخ الاحتياطي');}
}

async function exportEncryptedCloudBackup(passphrase){
  try{
    await authorizeGoogleDrive();
    await flushLiveDatabaseWrites();
    const encryptedDocument=await createEncryptedBackupDocument(state,passphrase);
    await exportBackupToGoogleDrive(false,{encryptedDocument});
  }catch(err){toast(err.message||'تعذر حفظ النسخة المشفرة على Google Drive');}
  finally{passphrase='';}
}
async function applyCloudBackupState(parsedDoc, source, encrypted){
  await applyImportedBackupState(parsedDoc, source, encrypted);
}

/* Only for backups made before this release: an encrypted JSON document. */
function restoreCloudBackupText(rawText, source){
  if(isEncryptedBackupDocument(rawText)){
    showAppPrompt(
      'فك تشفير نسخة السحابة',
      'أدخل كلمة مرور النسخة المشفرة',
      '',
      async pass => {
        try{
          const parsedDoc = await parseEncryptedBackupDocument(rawText, pass);
          await applyCloudBackupState(parsedDoc, source, true);
        }catch(err){
          toast(err?.message || 'تعذر فك تشفير النسخة؛ تحقق من كلمة المرور والملف');
        }finally{pass='';}
      },
      false,
      'password'
    );
    return;
  }
  parseBackupDocument(rawText).then(parsedDoc=>applyCloudBackupState(parsedDoc, source, false)).catch(err=>{
    toast(err?.message === 'Backup integrity check failed' ? 'النسخة تالفة أو تم تعديلها؛ لم تتم الاستعادة' : (err?.message || 'ملف النسخة السحابية غير صالح'));
  });
}

async function restoreFromCloudSync(){await restoreGoogleDriveBackup();}
