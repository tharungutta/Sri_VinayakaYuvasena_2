function authorizePermissions(){
  // Run this function once in Apps Script and click "Review permissions" -> "Allow" to enable Email sending
  let log = [];
  try {
    const quota = MailApp.getRemainingDailyQuota();
    log.push('MailApp quota available: ' + quota);
  } catch(e) {
    log.push('MailApp info: ' + e.message);
  }
  try {
    const drafts = GmailApp.getDrafts();
    log.push('GmailApp authorized successfully');
  } catch(e) {
    log.push('GmailApp info: ' + e.message);
  }
  try {
    ScriptApp.getProjectTriggers();
    log.push('ScriptApp triggers authorized successfully');
  } catch(e) {
    log.push('ScriptApp info: ' + e.message);
  }
  Logger.log('Permissions check: ' + log.join(' | '));
  return 'SUCCESS: ' + log.join(' | ');
}

const SHEET_MEMBERS = 'Members';
const SHEET_PAYMENTS = 'Payments';
const SHEET_EXPENSES = 'Expenses';
const SHEET_CHAT = 'Chat';
const SHEET_SUGGESTIONS = 'Suggestions';
const SHEET_ID_CARDS = 'ID_Cards';
const SHEET_PUSH_SUBS = 'Push_Subscriptions';
const DRIVE_ROOT = 'SRI VINAYAKA YUVA SENA';

function setupSheets(){
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  let m=ss.getSheetByName(SHEET_MEMBERS)||ss.insertSheet(SHEET_MEMBERS);
  let p=ss.getSheetByName(SHEET_PAYMENTS)||ss.insertSheet(SHEET_PAYMENTS);
  let e=ss.getSheetByName(SHEET_EXPENSES)||ss.insertSheet(SHEET_EXPENSES);
  if(m.getLastRow()===0)m.appendRow(['Member ID','Name','Mobile No','Mail ID']);
  if(p.getLastRow()===0)p.appendRow(['Payment ID','Member ID','Member Name','Mobile No','Month','Amount','Payment Date','Screenshot URL','Screenshot File','Created At']);
  if(e.getLastRow()===0)e.appendRow(['Expense ID','Category','Title','Amount','Date','Paid To','Receipt URL','Receipt File','Created At']);
  let a=ss.getSheetByName('Login Activity')||ss.insertSheet('Login Activity');
  if(a.getLastRow()===0)a.appendRow(['Login ID','Firebase UID','Display Name','Email','Login At','Method']);
  let c=ss.getSheetByName(SHEET_CHAT)||ss.insertSheet(SHEET_CHAT);
  if(c.getLastRow()===0)c.appendRow(['Message ID','Sender','Sender Email','Message Text','Time','Is Announcement','Created At']);
  let s=ss.getSheetByName(SHEET_SUGGESTIONS)||ss.insertSheet(SHEET_SUGGESTIONS);
  if(s.getLastRow()===0)s.appendRow(['Suggestion ID','Sender','Sender Email','Suggestion Text','Time Str','Likes','Created At']);
  let ic=ss.getSheetByName(SHEET_ID_CARDS)||ss.insertSheet(SHEET_ID_CARDS);
  if(ic.getLastRow()===0)ic.appendRow(['Email','Name','Mobile No','Blood Group','Photo URL','Pass ID','Created At']);
  let ps=ss.getSheetByName(SHEET_PUSH_SUBS)||ss.insertSheet(SHEET_PUSH_SUBS);
  if(ps.getLastRow()===0)ps.appendRow(['Endpoint','Subscription JSON','Email','Name','Updated At']);
}
function doGet(){
  return jsonOut(getData_());
}
function doPost(e){
  try{
    setupSheets();
    const body=JSON.parse(e.postData.contents||'{}');
    if(body.action==='logLogin') return jsonOut(logLogin_(body));
    if(body.action==='verifyAdmin'){auth_(body);return jsonOut({ok:true,role:'admin'});}
    if(body.action==='getLoginActivity'){auth_(body);return jsonOut(getLoginActivity_());}
    if(body.action==='addContribution') return jsonOut(addContribution_(body));
    if(body.action==='addMember') return jsonOut(addMember_(body));
    if(body.action==='addExpense') return jsonOut(addExpense_(body));
    if(body.action==='deleteExpense') return jsonOut(deleteExpense_(body));
    if(body.action==='sendChatMessage') return jsonOut(sendChatMessage_(body));
    if(body.action==='getChatMessages') return jsonOut(getChatMessages_());
    if(body.action==='sendSuggestion') return jsonOut(sendSuggestion_(body));
    if(body.action==='likeSuggestion') return jsonOut(likeSuggestion_(body));
    if(body.action==='getSuggestions') return jsonOut(getSuggestions_());
    if(body.action==='saveIdCard') return jsonOut(saveIdCard_(body));
    if(body.action==='getIdCard') return jsonOut(getIdCard_(body));
    if(body.action==='savePushSubscription') return jsonOut(savePushSubscription_(body));
    if(body.action==='seedDatabase') return jsonOut(seedDatabase_(body));
    if(body.action==='sendEmailReminders') return jsonOut(sendEmailReminders_(body));
    if(body.action==='setupEmailReminderSchedule') return jsonOut(setupEmailReminderSchedule_(body));
    if(body.action==='getGallery') return jsonOut(getGallery_(body));
    if(body.action==='uploadGalleryMedia') return jsonOut(uploadGalleryMedia_(body));
    return jsonOut({ok:false,error:'Unknown action'});
  }catch(err){return jsonOut({ok:false,error:String(err.message||err)})}
}
function verifyFirebaseAdmin_(idToken){
  if(!idToken) return false;
  const props=PropertiesService.getScriptProperties();
  const allowRaw=props.getProperty('ADMIN_EMAILS')||'srivinayakayuvasena2027@gmail.com,tharungutta123@gmail.com';
  const allowList=allowRaw.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
  const apiKey=props.getProperty('FIREBASE_WEB_API_KEY')||'';
  if(apiKey){
    const res=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(apiKey),{
      method:'post',
      contentType:'application/json',
      payload:JSON.stringify({idToken:String(idToken)}),
      muteHttpExceptions:true
    });
    if(res.getResponseCode()===200){
      const data=JSON.parse(res.getContentText()||'{}');
      const user=data.users&&data.users[0];
      const email=user&&user.emailVerified&&String(user.email||'').toLowerCase();
      if(email&&allowList.indexOf(email)!==-1) return true;
    }
  }
  return false;
}

function auth_(body){
  if(body.useFirebaseAuth===true && body.idToken && verifyFirebaseAdmin_(body.idToken)) return;
  const props=PropertiesService.getScriptProperties();
  const propUser=props.getProperty('ADMIN_USERNAME');
  const propPass=props.getProperty('ADMIN_PASSWORD');
  const expectedUser=propUser||'Tharun';
  const expectedPass=(propPass&&propPass!=='Tharun@18')?propPass:'Tharun@18072004';
  if(!expectedUser||!expectedPass||body.username!==expectedUser||body.password!==expectedPass){
    throw new Error('Invalid administrator credentials.');
  }
}
function addMember_(b){
  auth_(b);
  const ss=SpreadsheetApp.getActive();const sh=ss.getSheetByName(SHEET_MEMBERS);
  const name=String(b.name||'').trim(),phone=String(b.phone||'').trim();
  if(!name)throw new Error('Member name is required.');
  if(!/^\d{10}$/.test(phone))throw new Error('Mobile number must contain 10 digits.');
  const values=sh.getDataRange().getValues();
  for(let i=1;i<values.length;i++)if(String(values[i][1]).trim().toLowerCase()===name.toLowerCase())throw new Error('This member already exists.');
  const id='M'+Date.now();sh.appendRow([id,name,phone]);
  return getData_();
}

function findMemberEmail_(name, phone){
  try{
    const ss=SpreadsheetApp.getActive();
    // 1. Check Members Sheet Column D (Mail ID)
    const ms=ss.getSheetByName(SHEET_MEMBERS);
    if(ms){
      const mVals=ms.getDataRange().getValues();
      const cleanPhone=String(phone||'').replace(/\D/g,'').slice(-10);
      const targetName=String(name||'').trim().toLowerCase();
      for(let i=1; i<mVals.length; i++){
        const rowName=String(mVals[i][1]||'').trim().toLowerCase();
        const rowPhone=String(mVals[i][2]||'').replace(/\D/g,'').slice(-10);
        const rowEmail=String(mVals[i][3]||'').trim();
        if(rowEmail && rowEmail.indexOf('@')!==-1){
          if((cleanPhone && rowPhone===cleanPhone) || (targetName && (rowName===targetName || rowName.indexOf(targetName)!==-1 || targetName.indexOf(rowName)!==-1))){
            return rowEmail;
          }
        }
      }
    }
    // 2. Check Login Activity Sheet
    const sh=ss.getSheetByName('Login Activity');
    if(sh){
      const vals=sh.getDataRange().getValues();
      const cleanPhone=String(phone||'').replace(/\D/g,'').slice(-10);
      const targetName=String(name||'').trim().toLowerCase();
      for(let i=vals.length-1; i>=1; i--){
        const email=String(vals[i][3]||'').trim();
        const disp=String(vals[i][2]||'').trim().toLowerCase();
        const userPhone=String(vals[i][1]||'').replace(/\D/g,'').slice(-10);
        if(email && email.indexOf('@')!==-1){
          if((cleanPhone && userPhone===cleanPhone) || (targetName && disp===targetName)){
            return email;
          }
        }
      }
    }
  }catch(e){}
  return '';
}

function formatReceiptDate_(dVal){
  try{
    const d=new Date(dVal);
    if(!isNaN(d.getTime())){
      const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
      return ('0'+d.getDate()).slice(-2)+' '+months[d.getMonth()]+' '+d.getFullYear();
    }
  }catch(e){}
  return String(dVal||'');
}

function receiptMonthWithYear_(m){
  const s=String(m||'');
  const yr2026=['October','November','December'];
  if(/202\d/.test(s)) return s;
  return s+' '+(yr2026.indexOf(s)!==-1?'2026':'2027');
}

function amountWordsSimple_(num){
  const n=Math.floor(Number(num||0));
  if(!n) return 'Indian Rupees Zero Only';
  const a=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const b=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  function w(x){
    if(x<20) return a[x];
    if(x<100) return b[Math.floor(x/10)]+(x%10?' '+a[x%10]:'');
    if(x<1000) return a[Math.floor(x/100)]+' Hundred'+(x%100?' '+w(x%100):'');
    if(x<100000) return w(Math.floor(x/1000))+' Thousand'+(x%1000?' '+w(x%1000):'');
    return w(Math.floor(x/100000))+' Lakh'+(x%100000?' '+w(x%100000):'');
  }
  return 'Indian Rupees '+w(n)+' Only';
}

function generateReceiptHtml_(r){
  const payDateFmt=formatReceiptDate_(r.date);
  const genDateFmt=formatReceiptDate_(new Date());
  const amtNum=Number(r.amount||0);
  const amtFmt=amtNum.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const amtWords=amountWordsSimple_(amtNum);
  const qrImg='https://api.qrserver.com/v1/create-qr-code/?size=110x110&data='+encodeURIComponent('https://srivinayakayuvasena.vercel.app/');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 18px; background: #faf6ef; color: #2e0910; }
  .receipt-box { max-width: 620px; margin: 0 auto; background: #fffdf9; border: 1.5px solid #e6d3ad; border-radius: 16px; padding: 26px 28px; box-shadow: 0 6px 24px rgba(87,27,35,0.08); }
  .top-center { text-align: center; padding-bottom: 16px; border-bottom: 1px solid #efe2c8; }
  .om-circle { display: inline-block; width: 42px; height: 42px; line-height: 42px; border-radius: 50%; border: 1.5px solid #d6a64f; background: #fbf1da; color: #8c5a12; font-size: 20px; font-weight: 700; }
  .org-title { font-size: 22px; font-weight: 800; color: #2b0910; letter-spacing: 0.8px; margin: 8px 0 2px; }
  .org-sub { font-size: 11px; color: #9c6b19; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
  .head-row { display: flex; justify-content: space-between; align-items: flex-start; margin: 18px 0 14px; }
  .doc-title { font-size: 19px; font-weight: 800; color: #2b0910; margin: 0; }
  .doc-sub { font-size: 12px; color: #7a6a68; margin-top: 2px; }
  .rcpt-right { text-align: right; }
  .rcpt-lbl { font-size: 10px; color: #8b7a75; font-weight: 700; letter-spacing: 0.8px; }
  .rcpt-no { font-size: 13px; font-weight: 800; color: #2b0910; margin-top: 2px; }
  .amount-card { background: linear-gradient(135deg, #f8efe0, #f3e4c9); border: 1px solid #e5cfa3; border-radius: 14px; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
  .amt-tag { font-size: 10.5px; color: #8c5a12; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; }
  .amt-val { font-size: 28px; font-weight: 900; color: #2b0910; margin: 4px 0 2px; }
  .amt-words { font-size: 11.5px; color: #6e5a49; }
  .verified-pill { display: inline-block; background: #e3f4ea; border: 1px solid #9ad3b1; color: #166534; padding: 5px 12px; border-radius: 999px; font-size: 11px; font-weight: 800; }
  .sec-head { font-size: 11px; font-weight: 800; color: #8c5a12; letter-spacing: 0.8px; text-transform: uppercase; margin: 0 0 8px; }
  .info-table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
  .info-table td { padding: 8px 4px; border-bottom: 1px solid #f2e8d5; font-size: 13px; }
  .info-table td.lbl { color: #756561; }
  .info-table td.val { text-align: right; color: #2b0910; font-weight: 700; }
  .info-table td.val.green { color: #15803d; }
  .qr-card { background: #fbf6ec; border: 1px solid #e8d8b7; border-radius: 12px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
  .qr-left { display: flex; align-items: center; gap: 14px; }
  .seal-circle { width: 68px; height: 68px; border-radius: 50%; border: 2px solid #c9973e; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 8.5px; font-weight: 800; color: #8c5a12; line-height: 1.25; }
  .footer { text-align: center; font-size: 11px; color: #7a6a68; line-height: 1.5; }
  .footer-motto { color: #8c5a12; font-style: italic; font-weight: 700; font-size: 12px; margin-bottom: 2px; }
</style>
</head>
<body>
<div class="receipt-box">
  <div class="top-center">
    <div class="om-circle">ॐ</div>
    <div class="org-title">SRI VINAYAKA YUVASENA</div>
    <div class="org-sub">GANESH CHATURTHI UTSAV 2026–2027</div>
  </div>
  <div class="head-row">
    <div><div class="doc-title">Official contribution receipt</div><div class="doc-sub">Donation acknowledgement</div></div>
    <div class="rcpt-right"><div class="rcpt-lbl">RECEIPT NO.</div><div class="rcpt-no">${r.id}</div></div>
  </div>
  <div class="amount-card">
    <div>
      <div class="amt-tag">AMOUNT RECEIVED</div>
      <div class="amt-val">₹${amtFmt}</div>
      <div class="amt-words">${amtWords}</div>
    </div>
    <div style="text-align:right">
      <div class="verified-pill">✓ PAYMENT VERIFIED</div>
      <div style="font-size:11.5px;color:#5e504b;margin-top:6px">Received &amp; recorded</div>
    </div>
  </div>
  <div class="sec-head">TRANSACTION DETAILS</div>
  <table class="info-table">
    <tr><td class="lbl">Contributor name</td><td class="val">${String(r.memberName||'').toUpperCase()}</td></tr>
    <tr><td class="lbl">Member ID</td><td class="val">${r.memberId || 'Verified Member'}</td></tr>
    <tr><td class="lbl">Contribution month</td><td class="val">${receiptMonthWithYear_(r.month)}</td></tr>
    <tr><td class="lbl">Payment date</td><td class="val">${payDateFmt}</td></tr>
    <tr><td class="lbl">Payment method</td><td class="val">${r.paymentMethod || 'UPI / Online'}</td></tr>
    <tr><td class="lbl">Transaction / UTR ID</td><td class="val">${r.utr || 'Verified via Screenshot'}</td></tr>
    <tr><td class="lbl">Payment status</td><td class="val green">Verified &amp; recorded</td></tr>
    <tr><td class="lbl">Purpose</td><td class="val">Ganesh Chaturthi Utsav</td></tr>
    <tr><td class="lbl">Contribution cycle</td><td class="val">2026–2027</td></tr>
    <tr><td class="lbl">Receipt generated</td><td class="val">${genDateFmt}</td></tr>
  </table>
  <div class="qr-card">
    <div class="qr-left">
      <img src="${qrImg}" width="64" height="64" style="border:1px solid #d6a64f;border-radius:6px;background:#fff" alt="QR">
      <div>
        <div style="font-size:11px;font-weight:800;color:#8c5a12;letter-spacing:0.6px">ACCESS YOUR DIGITAL RECEIPT</div>
        <div style="font-size:11.5px;color:#554745;margin:3px 0">Scan to visit the member portal.<br>View your pass and payment history.</div>
        <div style="font-size:11.5px;font-weight:800;color:#2b0910">srivinayakayuvasena.vercel.app</div>
      </div>
    </div>
    <div class="seal-circle">SVYS<br>UTSAV<br>COMMITTEE</div>
  </div>
  <div class="footer">
    <div class="footer-motto">Together in Devotion. United in Celebration.</div>
    <div>May Lord Vinayaka bless you and your family with peace and prosperity.</div>
    <div style="margin-top:4px;font-size:10px;color:#998a86">Digitally generated acknowledgement • No physical signature required.</div>
  </div>
</div>
</body>
</html>`;
}

function addContribution_(b){
  auth_(b);
  if(!b.memberId||!b.month||!b.amount||!b.date)throw new Error('Member, month, amount and date are required.');
  if(!b.screenshotData)throw new Error('Payment screenshot is mandatory.');
  const ss=SpreadsheetApp.getActive();const ms=ss.getSheetByName(SHEET_MEMBERS),ps=ss.getSheetByName(SHEET_PAYMENTS);
  const utr=String(b.utr||'').trim().toUpperCase();
  if(utr && ps){
    const existing=ps.getDataRange().getValues();
    for(let i=1;i<existing.length;i++){
      if(String(existing[i][10]||'').trim().toUpperCase()===utr){
        throw new Error('Duplicate UTR / Transaction Reference "'+utr+'" already recorded for '+existing[i][2]+' ('+existing[i][4]+').');
      }
    }
  }
  const members=ms.getDataRange().getValues();let member=null;
  for(let i=1;i<members.length;i++)if(String(members[i][0])===String(b.memberId))member={id:members[i][0],name:members[i][1],phone:members[i][2],email:String(members[i][3]||'').trim()};
  if(!member)throw new Error('Member not found.');
  const bytes=Utilities.base64Decode(String(b.screenshotData).split(',').pop());
  const mime=b.mimeType||'image/jpeg';
  const blob=Utilities.newBlob(bytes,mime,b.screenshotName||('payment-'+Date.now()+'.jpg'));
  const root=getOrCreateFolder_(DRIVE_ROOT);
  const yearFolder=getOrCreateFolder_(root,new Date(b.date).getFullYear()+'-'+(new Date(b.date).getFullYear()+1));
  const monthFolder=getOrCreateFolder_(yearFolder,String(b.month));
  const memberFolder=getOrCreateFolder_(monthFolder,member.name);
  const file=memberFolder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
  const id='P'+Date.now();
  ps.appendRow([id,member.id,member.name,member.phone,b.month,Number(b.amount),b.date,file.getUrl(),file.getName(),new Date(),utr]);

  // Prepare receipt data
  const targetEmail = String(b.email||'').trim() || member.email || findMemberEmail_(member.name, member.phone);
  const rcptData = {
    id: id,
    memberId: member.id,
    memberName: member.name,
    phone: member.phone,
    email: targetEmail,
    month: b.month,
    amount: Number(b.amount),
    date: b.date,
    utr: utr || 'Verified via Screenshot',
    paymentMethod: String(b.paymentMethod || 'UPI / Online'),
    screenshotUrl: file.getUrl()
  };

  // Compile HTML and PDF
  let htmlReceipt = '', pdfBlob = null, pdfDownloadUrl = '';
  try {
    htmlReceipt = generateReceiptHtml_(rcptData);
    pdfBlob = Utilities.newBlob(htmlReceipt, 'text/html', 'SVYS_Receipt_'+id+'.html').getAs('application/pdf').setName('SVYS_Payment_Receipt_'+id+'.pdf');
    const rootFolder = getOrCreateFolder_(DRIVE_ROOT);
    const receiptFolder = getOrCreateFolder_(rootFolder, 'Receipts');
    const pdfFile = receiptFolder.createFile(pdfBlob);
    pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    pdfDownloadUrl = pdfFile.getUrl();
  } catch(pdfErr) {
    Logger.log('PDF generation error: ' + pdfErr.message);
  }

  // 1. Automatic Email Delivery with PDF attachment (Zero manual effort)
  if (targetEmail && targetEmail.indexOf('@') !== -1 && pdfBlob) {
    let emailSent = false;
    try {
      MailApp.sendEmail({
        to: targetEmail,
        subject: 'Official Donation Receipt #' + id + ' - Sri Vinayaka Yuvasena',
        htmlBody: htmlReceipt,
        name: 'Sri Vinayaka Yuvasena',
        attachments: [pdfBlob]
      });
      emailSent = true;
      Logger.log('SUCCESS: Email dispatched via MailApp to ' + targetEmail);
    } catch(mailErr) {
      Logger.log('MailApp error: ' + mailErr.message);
    }

    if (!emailSent) {
      try {
        GmailApp.sendEmail(targetEmail, 'Official Donation Receipt #' + id + ' - Sri Vinayaka Yuvasena', 'Please find attached your official donation receipt.', {
          htmlBody: htmlReceipt,
          name: 'Sri Vinayaka Yuvasena',
          attachments: [pdfBlob]
        });
        emailSent = true;
        Logger.log('SUCCESS: Email dispatched via GmailApp fallback to ' + targetEmail);
      } catch(gmailErr) {
        Logger.log('GmailApp fallback error: ' + gmailErr.message);
      }
    }

    // If email was manually provided and sheet didn't have it, auto-save to Column D of Members!
    if (String(b.email||'').trim() && (!member.email || member.email.indexOf('@')===-1)) {
      try {
        const emailToSave = String(b.email).trim();
        for (let i = 1; i < members.length; i++) {
          if (String(members[i][0]) === String(member.id)) {
            ms.getRange(i + 1, 4).setValue(emailToSave);
            member.email = emailToSave;
            Logger.log('Auto-saved new email to Members sheet for ' + member.name + ': ' + emailToSave);
            break;
          }
        }
      } catch(sheetUpdateErr) {
        Logger.log('Could not update member email in sheet: ' + sheetUpdateErr.message);
      }
    }
  } else {
    Logger.log('Email skipped: No email provided or registered for ' + member.name);
  }

  // 2. Automatic WhatsApp Dispatch
  try {
    sendAutoWhatsAppReceipt_(member.phone, rcptData, pdfDownloadUrl);
  } catch(waErr) {
    Logger.log('WhatsApp error: ' + waErr.message);
  }

  // 3. Automatic SMS Dispatch
  try {
    sendAutoSmsReceipt_(member.phone, rcptData, pdfDownloadUrl);
  } catch(smsErr) {
    Logger.log('SMS error: ' + smsErr.message);
  }

  return {
    ok: true,
    newPayment: {
      id: id,
      memberId: String(member.id),
      memberName: member.name,
      phone: member.phone,
      month: b.month,
      amount: Number(b.amount),
      date: b.date,
      screenshotUrl: file.getUrl(),
      screenshotName: file.getName(),
      utr: utr
    },
    newReceipt: {
      id: id,
      memberId: member.id,
      memberName: member.name,
      phone: member.phone,
      email: targetEmail,
      month: b.month,
      amount: Number(b.amount),
      date: b.date,
      utr: utr || 'Verified via Screenshot',
      paymentMethod: String(b.paymentMethod || 'UPI / Online'),
      screenshotUrl: file.getUrl(),
      pdfUrl: pdfDownloadUrl
    }
  };
}
function addExpense_(b){
  auth_(b);
  if(!b.category||!b.title||!b.amount||!b.date)throw new Error('Category, title, amount and date are required.');
  const ss=SpreadsheetApp.getActive();
  let es=ss.getSheetByName(SHEET_EXPENSES);
  if(!es){setupSheets();es=ss.getSheetByName(SHEET_EXPENSES);}
  let receiptUrl='',receiptName='';
  if(b.receiptData){
    const bytes=Utilities.base64Decode(String(b.receiptData).split(',').pop());
    const mime=b.mimeType||'image/jpeg';
    receiptName=b.receiptName||('receipt-'+Date.now()+'.jpg');
    const blob=Utilities.newBlob(bytes,mime,receiptName);
    const root=getOrCreateFolder_(DRIVE_ROOT);
    const expFolder=getOrCreateFolder_(root,'Expenses');
    const file=expFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
    receiptUrl=file.getUrl();
  }
  const id='E'+Date.now();
  es.appendRow([id,b.category,b.title,Number(b.amount),b.date,b.paidTo||'',receiptUrl,receiptName,new Date()]);
  return getData_();
}
function deleteExpense_(b){
  auth_(b);
  if(!b.id)throw new Error('Expense ID is required.');
  const ss=SpreadsheetApp.getActive();
  const es=ss.getSheetByName(SHEET_EXPENSES);
  if(!es)throw new Error('Expenses sheet not found.');
  const rows=es.getDataRange().getValues();
  for(let i=1;i<rows.length;i++){
    if(String(rows[i][0])===String(b.id)){
      es.deleteRow(i+1);
      return getData_();
    }
  }
  throw new Error('Expense record not found.');
}
function getOrCreateFolder_(parent,name){
  if(name===undefined){name=parent;parent=DriveApp.getRootFolder();}
  const it=parent.getFoldersByName(name);return it.hasNext()?it.next():parent.createFolder(name);
}

function firebaseApiKey_(){
  return PropertiesService.getScriptProperties().getProperty('FIREBASE_WEB_API_KEY')||'AIzaSyBd6kCvSAtdJBJajM2MX01Ux6fiLJGivII';
}
function diagnoseLoginLogging(){
  setupSheets();
  const sh=SpreadsheetApp.getActive().getSheetByName('Login Activity');
  Logger.log('1) Login Activity sheet: '+(sh?'found':'MISSING'));
  try{sh.appendRow(['TEST','','','','','diagnose']);sh.deleteRow(sh.getLastRow());Logger.log('2) Writing to the sheet: OK');}
  catch(e){Logger.log('2) Writing to the sheet FAILED: '+e.message);}
  try{
    const r=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(firebaseApiKey_()),{method:'post',contentType:'application/json',payload:JSON.stringify({idToken:'diagnostic'}),muteHttpExceptions:true});
    const code=r.getResponseCode(),txt=r.getContentText().slice(0,300);
    Logger.log('3) Firebase check -> HTTP '+code+' '+txt);
    if(code===400)Logger.log('   GOOD: key and API work (400 INVALID_ID_TOKEN is expected for a fake token).');
    else if(code===403)Logger.log('   PROBLEM: key is blocked. Either the Identity Toolkit API is disabled, or the API key has website/HTTP-referrer restrictions that block Apps Script. In Google Cloud Console > APIs & Services > Credentials, set this key to no application restriction (keep API restriction to Identity Toolkit API).');
  }catch(e){Logger.log('3) UrlFetchApp FAILED (usually missing authorization â€” run this function and click Review permissions > Allow): '+e.message);}
}
function logLogin_(b){
  const apiKey=firebaseApiKey_();
  if(!b.idToken)throw new Error('Missing Firebase login token.');
  const response=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(apiKey),{method:'post',contentType:'application/json',payload:JSON.stringify({idToken:b.idToken}),muteHttpExceptions:true});
  const result=JSON.parse(response.getContentText()||'{}');
  if(response.getResponseCode()!==200||!result.users||!result.users.length)throw new Error('Firebase token verification failed.');
  const u=result.users[0];
  if(!u.emailVerified)throw new Error('Email address is not verified.');
  const sh=SpreadsheetApp.getActive().getSheetByName('Login Activity');
  const at=Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'yyyy-MM-dd HH:mm:ss');
  sh.appendRow(['L'+Date.now(),String(u.localId||''),String(u.displayName||''),String(u.email||''),at,String(b.method||'password')]);
  return {ok:true};
}
function getLoginActivity_(){
  const sh=SpreadsheetApp.getActive().getSheetByName('Login Activity');
  const values=sh.getDataRange().getValues();
  const rows=values.slice(1).filter(r=>r[0]).slice(-200).reverse().map(r=>({displayName:String(r[2]||''),email:String(r[3]||''),loginAt:r[4] instanceof Date?Utilities.formatDate(r[4],Session.getScriptTimeZone(),'yyyy-MM-dd HH:mm:ss'):String(r[4]||''),method:String(r[5]||'password')}));
  return {ok:true,activity:rows};
}
function getData_(){
  const ss=SpreadsheetApp.getActive();
  const ms=ss.getSheetByName(SHEET_MEMBERS),ps=ss.getSheetByName(SHEET_PAYMENTS),es=ss.getSheetByName(SHEET_EXPENSES);
  const mv=ms?ms.getDataRange().getValues():[],pv=ps?ps.getDataRange().getValues():[],ev=es?es.getDataRange().getValues():[];
  const members=mv.slice(1).filter(r=>r[0]).map(r=>({id:String(r[0]),name:String(r[1]||''),phone:String(r[2]||''),email:String(r[3]||'').trim()}));
  const payments=pv.slice(1).filter(r=>r[0]).map(r=>({id:String(r[0]),memberId:String(r[1]),memberName:String(r[2]||''),phone:String(r[3]||''),month:String(r[4]||''),amount:Number(r[5]||0),date:r[6] instanceof Date?Utilities.formatDate(r[6],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(r[6]||''),screenshotUrl:String(r[7]||''),screenshotName:String(r[8]||''),utr:String(r[10]||'')}));
  const expenses=ev.slice(1).filter(r=>r[0]).map(r=>({id:String(r[0]),category:String(r[1]||'Miscellaneous'),title:String(r[2]||''),amount:Number(r[3]||0),date:r[4] instanceof Date?Utilities.formatDate(r[4],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(r[4]||''),paidTo:String(r[5]||''),receiptUrl:String(r[6]||''),receiptName:String(r[7]||'')}));
  const chatMessages=getChatMessages_().messages || [];
  const suggestions=getSuggestions_().suggestions || [];
  const idCards=getAllIdCards_();
  return {ok:true,members,payments,expenses,chatMessages,suggestions,idCards};
}

function sendChatMessage_(b){
  const ss=SpreadsheetApp.getActive();
  let c=ss.getSheetByName(SHEET_CHAT);
  if(!c){setupSheets();c=ss.getSheetByName(SHEET_CHAT);}
  const id='C'+Date.now();
  const sender=String(b.sender||'Devotee').trim();
  const email=String(b.email||'').trim();
  const text=String(b.text||'').trim();
  const time=String(b.time||'').trim();
  const isAnnounce=b.isAnnouncement?true:false;
  if(!text)throw new Error('Message text is required.');
  c.appendRow([id,sender,email,text,time,isAnnounce,new Date()]);

  // Broadcast background push notification to all registered phones/devices
  try {
    broadcastPushNotification_(sender, text, email, isAnnounce);
  } catch(pushErr) {
    Logger.log('Push broadcast note: ' + pushErr.message);
  }

  return {ok:true,message:{id,sender,email,text,time,isAnnouncement:isAnnounce}};
}

function getChatMessages_(){
  try{
    const ss=SpreadsheetApp.getActive();
    const c=ss.getSheetByName(SHEET_CHAT);
    if(!c)return {ok:true,messages:[]};
    const vals=c.getDataRange().getValues();
    const rows=vals.slice(1).filter(r=>r[0]).slice(-150).map(r=>({
      id:String(r[0]),
      sender:String(r[1]||'Devotee'),
      email:String(r[2]||''),
      text:String(r[3]||''),
      time:String(r[4]||''),
      isAnnouncement:r[5]===true||String(r[5]).toLowerCase()==='true'
    }));
    return {ok:true,messages:rows};
  }catch(e){return {ok:true,messages:[]};}
}

function sendSuggestion_(b){
  const ss=SpreadsheetApp.getActive();
  let s=ss.getSheetByName(SHEET_SUGGESTIONS);
  if(!s){setupSheets();s=ss.getSheetByName(SHEET_SUGGESTIONS);}
  const id=b.id || ('S'+Date.now());
  const sender=String(b.sender||'Devotee').trim();
  const email=String(b.email||'').trim();
  const text=String(b.text||'').trim();
  const timeStr=String(b.timeStr||'').trim();
  if(!text)throw new Error('Suggestion text is required.');
  s.appendRow([id,sender,email,text,timeStr,0,new Date()]);
  return {ok:true,suggestion:{id,sender,email,text,timeStr,likes:0}};
}

function likeSuggestion_(b){
  try{
    const ss=SpreadsheetApp.getActive();
    const s=ss.getSheetByName(SHEET_SUGGESTIONS);
    if(!s)return {ok:false,error:'Sheet not found'};
    const vals=s.getDataRange().getValues();
    for(let i=1;i<vals.length;i++){
      if(String(vals[i][0])===String(b.id)){
        const curLikes=Number(vals[i][5]||0)+1;
        s.getRange(i+1,6).setValue(curLikes);
        return {ok:true,likes:curLikes};
      }
    }
  }catch(e){}
  return {ok:false,error:'Suggestion not found'};
}

function getSuggestions_(){
  try{
    const ss=SpreadsheetApp.getActive();
    const s=ss.getSheetByName(SHEET_SUGGESTIONS);
    if(!s)return {ok:true,suggestions:[]};
    const vals=s.getDataRange().getValues();
    const rows=vals.slice(1).filter(r=>r[0]).slice(-100).reverse().map(r=>({
      id:r[0],
      sender:String(r[1]||'Devotee'),
      email:String(r[2]||''),
      text:String(r[3]||''),
      timeStr:String(r[4]||''),
      likes:Number(r[5]||0)
    }));
    return {ok:true,suggestions:rows};
  }catch(e){return {ok:true,suggestions:[]};}
}
function jsonOut(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);}

function saveIdCard_(b){
  const ss=SpreadsheetApp.getActive();
  let ic=ss.getSheetByName(SHEET_ID_CARDS);
  if(!ic){setupSheets();ic=ss.getSheetByName(SHEET_ID_CARDS);}
  const email=String(b.email||'').trim().toLowerCase();
  const name=String(b.name||'').trim();
  const phone=String(b.phone||'').trim();
  const blood=String(b.blood||'O+').trim();
  const photo=String(b.photo||'').trim();
  const idCode=String(b.idCode||('SVYS-2026-'+Math.floor(Math.random()*900+100))).trim();
  if(!email)throw new Error('Email is required.');
  if(!name)throw new Error('Name is required.');

  const vals=ic.getDataRange().getValues();
  let foundRow=-1;
  for(let i=1;i<vals.length;i++){
    if(String(vals[i][0]||'').trim().toLowerCase()===email){
      foundRow=i+1;
      break;
    }
  }
  if(foundRow>0){
    ic.getRange(foundRow,2).setValue(name);
    ic.getRange(foundRow,3).setValue(phone);
    ic.getRange(foundRow,4).setValue(blood);
    if(photo)ic.getRange(foundRow,5).setValue(photo);
    ic.getRange(foundRow,6).setValue(idCode);
    ic.getRange(foundRow,7).setValue(new Date());
  }else{
    ic.appendRow([email,name,phone,blood,photo,idCode,new Date()]);
  }
  return {ok:true,card:{email,name,phone,blood,photo,idCode,updatedAt:Date.now()}};
}

function getIdCard_(b){
  try{
    const ss=SpreadsheetApp.getActive();
    const ic=ss.getSheetByName(SHEET_ID_CARDS);
    if(!ic)return {ok:true,card:null};
    const email=String(b.email||'').trim().toLowerCase();
    if(!email)return {ok:true,card:null};
    const vals=ic.getDataRange().getValues();
    for(let i=1;i<vals.length;i++){
      if(String(vals[i][0]||'').trim().toLowerCase()===email){
        return {
          ok:true,
          card:{
            email:String(vals[i][0]),
            name:String(vals[i][1]||''),
            phone:String(vals[i][2]||''),
            blood:String(vals[i][3]||'O+'),
            photo:String(vals[i][4]||''),
            idCode:String(vals[i][5]||''),
            updatedAt: vals[i][6] ? new Date(vals[i][6]).getTime() : 0
          }
        };
      }
    }
    return {ok:true,card:null};
  }catch(e){return {ok:false,error:e.message};}
}

function getAllIdCards_(){
  try{
    const ss=SpreadsheetApp.getActive();
    const ic=ss.getSheetByName(SHEET_ID_CARDS);
    if(!ic)return {};
    const vals=ic.getDataRange().getValues();
    const map={};
    for(let i=1;i<vals.length;i++){
      const em=String(vals[i][0]||'').trim().toLowerCase();
      if(em){
        map[em]={
          email:em,
          name:String(vals[i][1]||''),
          phone:String(vals[i][2]||''),
          blood:String(vals[i][3]||'O+'),
          photo:String(vals[i][4]||''),
          idCode:String(vals[i][5]||''),
          updatedAt: vals[i][6] ? new Date(vals[i][6]).getTime() : 0
        };
      }
    }
    return map;
  }catch(e){return {};}
}

function savePushSubscription_(b){
  try{
    const ss=SpreadsheetApp.getActiveSpreadsheet();
    let ps=ss.getSheetByName(SHEET_PUSH_SUBS);
    if(!ps){setupSheets();ps=ss.getSheetByName(SHEET_PUSH_SUBS);}
    const subStr = String(b.subscription||'').trim();
    if(!subStr) return {ok:false,error:'Subscription is required'};
    let endpoint = '';
    try {
      const parsed = JSON.parse(subStr);
      endpoint = parsed.endpoint || '';
    } catch(e){
      endpoint = subStr.slice(0, 80);
    }
    const email = String(b.email||'').trim().toLowerCase();
    const name = String(b.name||'').trim();
    const now = new Date();

    const vals = ps.getDataRange().getValues();
    let foundRow = -1;
    for(let i=1;i<vals.length;i++){
      if(String(vals[i][0]).trim() === endpoint || (email && String(vals[i][2]).trim().toLowerCase() === email)){
        foundRow = i + 1;
        break;
      }
    }
    if(foundRow > 0){
      ps.getRange(foundRow, 1).setValue(endpoint);
      ps.getRange(foundRow, 2).setValue(subStr);
      ps.getRange(foundRow, 3).setValue(email);
      ps.getRange(foundRow, 4).setValue(name);
      ps.getRange(foundRow, 5).setValue(now);
    } else {
      ps.appendRow([endpoint, subStr, email, name, now]);
    }
    return {ok:true};
  }catch(e){
    return {ok:false,error:e.message};
  }
}

function broadcastPushNotification_(sender, text, senderEmail, isAnnounce){
  try {
    const ss=SpreadsheetApp.getActiveSpreadsheet();
    const ps=ss.getSheetByName(SHEET_PUSH_SUBS);
    if(!ps) return;
    const vals = ps.getDataRange().getValues();
    if(vals.length <= 1) return;

    const title = isAnnounce ? 'ðŸ“¢ Official SVYS Announcement' : 'ðŸ’¬ ' + sender + ' (SVYS Group)';
    const snippet = text.length > 90 ? (text.substring(0, 87) + '...') : text;
    const cleanSenderEmail = String(senderEmail||'').trim().toLowerCase();

    for(let i=1; i<vals.length; i++){
      const subEndpoint = String(vals[i][0]||'').trim();
      const targetEmail = String(vals[i][2]||'').trim().toLowerCase();
      if(cleanSenderEmail && targetEmail && targetEmail === cleanSenderEmail) continue;

      if(subEndpoint && subEndpoint.startsWith('https://')) {
        try {
          UrlFetchApp.fetch(subEndpoint, {
            method: 'POST',
            contentType: 'application/json',
            payload: JSON.stringify({
              title: title,
              body: snippet,
              icon: 'https://srivinayakayuvasena.vercel.app/assets/logo.png',
              badge: 'https://srivinayakayuvasena.vercel.app/assets/logo.png',
              tag: 'svys-chat',
              data: { action: 'openChat', url: 'https://srivinayakayuvasena.vercel.app/?action=openChat' }
            }),
            muteHttpExceptions: true
          });
        } catch(subErr){
          Logger.log('Push to endpoint note: ' + subErr.message);
        }
      }
    }
  } catch(e){
    Logger.log('broadcastPushNotification_ error: ' + e.message);
  }
}

// ==========================================================================
// ZERO-MANUAL-EFFORT AUTOMATED DISPATCH (WHATSAPP & SMS WEBHOOK GATEWAYS)
// ==========================================================================
function sendAutoWhatsAppReceipt_(phone, r, pdfUrl){
  try {
    const props = PropertiesService.getScriptProperties();
    const apiUrl = props.getProperty('WHATSAPP_API_URL') || '';
    const apiToken = props.getProperty('WHATSAPP_API_TOKEN') || '';
    if (!apiUrl) {
      Logger.log('Auto WhatsApp: Set WHATSAPP_API_URL in Script Properties for 0-click automated delivery.');
      return;
    }
    const cleanPhone = String(phone).replace(/\D/g, '');
    const fullPhone = cleanPhone.length === 10 ? ('91' + cleanPhone) : cleanPhone;
    const msg = `ðŸ™ *SRI VINAYAKA YUVASENA - OFFICIAL E-RECEIPT* ðŸ™\n\n` +
      `Receipt No: ${r.id}\n` +
      `Devotee: ${r.memberName}\n` +
      `Amount: â‚¹${Number(r.amount).toLocaleString('en-IN')}\n` +
      `Month: ${r.month}\n` +
      `Date: ${r.date}\n` +
      `Status: Verified & Recorded in Live Audit\n\n` +
      (pdfUrl ? `ðŸ“„ Download PDF Receipt: ${pdfUrl}\n\n` : '') +
      `May Lord Sri Ganesha bless you and your family!\n` +
      `Live Portal: https://srivinayakayuvasena.vercel.app/`;

    UrlFetchApp.fetch(apiUrl, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        token: apiToken,
        to: fullPhone,
        body: msg
      }),
      muteHttpExceptions: true
    });
    Logger.log('Auto WhatsApp dispatched successfully to ' + fullPhone);
  } catch(e) {
    Logger.log('Auto WhatsApp error: ' + e.message);
  }
}

function sendAutoSmsReceipt_(phone, r, pdfUrl){
  try {
    const props = PropertiesService.getScriptProperties();
    const smsApiKey = props.getProperty('FAST2SMS_API_KEY') || '';
    if (!smsApiKey) {
      Logger.log('Auto SMS: Set FAST2SMS_API_KEY in Script Properties for 0-click automated delivery.');
      return;
    }
    const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
    const formattedAmt = Number(r.amount || 0).toLocaleString('en-IN');
    const smsText = `Thank you, ${r.memberName}! Sri Vinayaka Yuvasena has received your contribution of â‚¹${formattedAmt} for ${r.month} in support of Ganesh Chaturthi Utsav.\n\nReceipt No.: ${r.id}\n\nTrack your contribution here: https://srivinayakayuvasena.vercel.app/`;

    UrlFetchApp.fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'post',
      headers: { 'authorization': smsApiKey },
      contentType: 'application/json',
      payload: JSON.stringify({
        route: 'v3',
        sender_id: 'TXTIND',
        message: smsText,
        language: 'english',
        flash: 0,
        numbers: cleanPhone
      }),
      muteHttpExceptions: true
    });
    Logger.log('Auto SMS dispatched successfully to ' + cleanPhone);
  } catch(e) {
    Logger.log('Auto SMS error: ' + e.message);
  }
}

function seedDatabase_(b){
  auth_(b);
  setupSheets();
  const ss=SpreadsheetApp.getActive();
  const ms=ss.getSheetByName(SHEET_MEMBERS);
  const ps=ss.getSheetByName(SHEET_PAYMENTS);
  const es=ss.getSheetByName(SHEET_EXPENSES);
  const ic=ss.getSheetByName(SHEET_ID_CARDS);

  let members=b.members||[];
  let payments=b.payments||[];
  let expenses=b.expenses||[];
  let idCards=b.idCards||{};

  // If sourceSheetId is provided and accessible, read live rows directly from it
  if(b.sourceSheetId){
    try{
      const src=SpreadsheetApp.openById(String(b.sourceSheetId));
      const sm=src.getSheetByName(SHEET_MEMBERS);
      const sp=src.getSheetByName(SHEET_PAYMENTS);
      const se=src.getSheetByName(SHEET_EXPENSES);
      const sic=src.getSheetByName(SHEET_ID_CARDS);
      if(sm){
        const mv=sm.getDataRange().getValues().slice(1).filter(r=>r[0]);
        if(mv.length) members=mv.map(r=>({id:String(r[0]),name:String(r[1]||''),phone:String(r[2]||''),email:String(r[3]||'').trim()}));
      }
      if(sp){
        const pv=sp.getDataRange().getValues().slice(1).filter(r=>r[0]);
        if(pv.length) payments=pv.map(r=>({id:String(r[0]),memberId:String(r[1]),memberName:String(r[2]||''),phone:String(r[3]||''),month:String(r[4]||''),amount:Number(r[5]||0),date:r[6] instanceof Date?Utilities.formatDate(r[6],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(r[6]||''),screenshotUrl:String(r[7]||''),screenshotName:String(r[8]||'')}));
      }
      if(se){
        const ev=se.getDataRange().getValues().slice(1).filter(r=>r[0]);
        if(ev.length) expenses=ev.map(r=>({id:String(r[0]),category:String(r[1]||'Miscellaneous'),title:String(r[2]||''),amount:Number(r[3]||0),date:r[4] instanceof Date?Utilities.formatDate(r[4],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(r[4]||''),paidTo:String(r[5]||''),receiptUrl:String(r[6]||''),receiptName:String(r[7]||'')}));
      }
      if(sic){
        const icv=sic.getDataRange().getValues().slice(1).filter(r=>r[0]);
        if(icv.length){
          idCards={};
          icv.forEach(r=>{
            const em=String(r[0]||'').trim().toLowerCase();
            if(em) idCards[em]={email:em,name:String(r[1]||''),phone:String(r[2]||''),blood:String(r[3]||'O+'),photo:String(r[4]||''),idCode:String(r[5]||'')};
          });
        }
      }
    }catch(srcErr){
      Logger.log('sourceSheetId read fallback note: '+srcErr.message);
    }
  }

  const existingM=new Set(ms.getDataRange().getValues().slice(1).map(r=>String(r[0])));
  members.forEach(m=>{
    if(m && m.id && !existingM.has(String(m.id))){
      ms.appendRow([String(m.id), String(m.name||''), String(m.phone||''), String(m.email||'')]);
      existingM.add(String(m.id));
    }
  });

  const existingP=new Set(ps.getDataRange().getValues().slice(1).map(r=>String(r[0])));
  payments.forEach(p=>{
    if(p && p.id && !existingP.has(String(p.id))){
      ps.appendRow([String(p.id), String(p.memberId||''), String(p.memberName||''), String(p.phone||''), String(p.month||''), Number(p.amount||0), String(p.date||''), String(p.screenshotUrl||''), String(p.screenshotName||''), new Date()]);
      existingP.add(String(p.id));
    }
  });

  const existingE=new Set(es.getDataRange().getValues().slice(1).map(r=>String(r[0])));
  expenses.forEach(e=>{
    if(e && e.id && !existingE.has(String(e.id))){
      es.appendRow([String(e.id), String(e.category||'Miscellaneous'), String(e.title||''), Number(e.amount||0), String(e.date||''), String(e.paidTo||''), String(e.receiptUrl||''), String(e.receiptName||''), new Date()]);
      existingE.add(String(e.id));
    }
  });

  const existingIC=new Set(ic.getDataRange().getValues().slice(1).map(r=>String(r[0]||'').trim().toLowerCase()));
  Object.keys(idCards).forEach(k=>{
    const c=idCards[k];
    const em=String((c&&c.email)||k||'').trim().toLowerCase();
    if(em && !existingIC.has(em)){
      ic.appendRow([em, String(c.name||''), String(c.phone||''), String(c.blood||'O+'), String(c.photo||''), String(c.idCode||''), new Date()]);
      existingIC.add(em);
    }
  });

  return getData_();
}

// ==========================================================================
// AUTOMATED & MANUAL EMAIL REMINDERS (1st, 4th, 5th & CUSTOM EMAIL)
// ==========================================================================
const GALLERY_FOLDER_ID = '1T5Sxa9DftmiKynLgVLy6EwkTuWuKaNNk';
const FESTIVAL_MONTHS = [
  ['October', 200], ['November', 200], ['December', 200],
  ['January', 250], ['February', 250], ['March', 250], ['April', 250],
  ['May', 300], ['June', 300], ['July', 300], ['August', 300], ['September', 300]
];

function getElapsedMonthsForEmail_(){
  const calMonth=Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMMM');
  const idx=FESTIVAL_MONTHS.findIndex(x=>x[0]===calMonth);
  const endIdx=idx>=0?idx:Math.min(2, FESTIVAL_MONTHS.length-1);
  return FESTIVAL_MONTHS.slice(0, endIdx+1);
}

function buildReminderEmailHtml_(name, unpaidMonths, totalDue, dayNum){
  const monthNames=(unpaidMonths||[]).map(u=>u.name).join(', ');
  let toneTitle='Late Payment • Overdue Contribution Reminder';
  let toneLine=`Your Utsav contribution for ${monthNames || 'this month'} is currently overdue past the 5th due date. To help the Sri Vinayaka Yuvasena committee stay on schedule with festival preparations and expense planning, please clear your pending balance at the earliest using the Pay Now button below.`;
  if(Number(dayNum)===1){
    toneTitle='1st of the Month • New Cycle Reminder';
    toneLine=`A new month has begun! With Lord Ganesha's blessings, please complete your ${monthNames || 'monthly'} Utsav contribution for the 2026–2027 Sri Vinayaka Chavithi celebrations on or before the 5th. Timely contributions help our committee plan the mandapam, pooja, and annadanam arrangements smoothly.`;
  } else if(Number(dayNum)===4){
    toneTitle='4th of the Month • Friendly Reminder';
    toneLine=`Gentle reminder: tomorrow is the 5th due date for your ${monthNames || 'monthly'} Utsav contribution. Completing your payment today helps our committee keep all 2026–2027 Ganesh Mahotsav accounts up to date without last-minute rush. Thank you for your continued support!`;
  } else if(Number(dayNum)===5){
    toneTitle='5th of the Month • Final Due-Date Reminder';
    toneLine=`Today is the 5th — the final due date for your ${monthNames || 'monthly'} Utsav contribution! Please complete your pending contribution today using the Pay Now button below so your account stays up to date and your official PDF receipt is generated immediately.`;
  }

  const rowsHtml=unpaidMonths.map(u=>`<tr><td style="padding:8px 12px;border-bottom:1px solid #f2e3c6;color:#2e0910;font-weight:600">â€¢ ${u.name}</td><td style="padding:8px 12px;border-bottom:1px solid #f2e3c6;text-align:right;color:#b52d4d;font-weight:800">â‚¹${u.due}</td></tr>`).join('');
  const payUrl='https://srivinayakayuvasena.vercel.app/?action=pay&amount='+encodeURIComponent(totalDue);

  return `<!DOCTYPE html><html><body style="margin:0;padding:20px;background:#fdfaf6;font-family:'Segoe UI',Arial,sans-serif;color:#2e0910">
  <div style="max-width:540px;margin:0 auto;background:#ffffff;border:2px solid #d6a64f;border-radius:16px;overflow:hidden;box-shadow:0 8px 28px rgba(87,27,35,0.12)">
    <div style="background:linear-gradient(135deg,#2b0910,#571b23);padding:22px 24px;text-align:center;color:#fff8eb">
      <div style="font-size:11px;letter-spacing:2px;color:#f4cf7a;font-weight:700">|| SRI VINAYAKA PRASANNA ||</div>
      <div style="font-size:20px;font-weight:800;margin-top:4px;letter-spacing:0.8px">SRI VINAYAKA YUVASENA</div>
      <div style="font-size:12px;color:#f5d696;margin-top:4px">${toneTitle}</div>
    </div>
    <div style="padding:22px 24px">
      <p style="margin:0 0 10px;font-size:15px">Dear <strong>${name}</strong>,</p>
      <p style="margin:0 0 16px;font-size:13.5px;line-height:1.55;color:#554745">${toneLine}</p>
      <table style="width:100%;border-collapse:collapse;background:#fffcf7;border:1px solid #f2e3c6;border-radius:10px;margin-bottom:16px">
        ${rowsHtml}
        <tr><td style="padding:10px 12px;font-weight:800;color:#571b23">Total Due</td><td style="padding:10px 12px;text-align:right;font-size:16px;font-weight:900;color:#571b23">â‚¹${totalDue}</td></tr>
      </table>
      <div style="text-align:center;margin:20px 0 8px">
        <a href="${payUrl}" style="display:inline-block;padding:13px 30px;border-radius:999px;background:linear-gradient(135deg,#f3ce78,#e89b35);color:#290b10;font-weight:800;font-size:14px;text-decoration:none;box-shadow:0 6px 18px rgba(232,155,53,0.35)">ðŸ’³ Pay Now (â‚¹${totalDue}) â†’</a>
      </div>
      <p style="margin:14px 0 0;font-size:11.5px;color:#7a6a68;text-align:center">Ganapathi Bappa Morya! ðŸ™ â€¢ <a href="https://srivinayakayuvasena.vercel.app/" style="color:#571b23">Open Live Portal</a></p>
    </div>
  </div></body></html>`;
}

function dispatchEmail_(to, subject, htmlBody, textFallback){
  try{
    MailApp.sendEmail({to:to, subject:subject, htmlBody:htmlBody, body:textFallback, name:'Sri Vinayaka Yuvasena'});
    return true;
  }catch(e){
    GmailApp.sendEmail(to, subject, textFallback, {htmlBody:htmlBody, name:'Sri Vinayaka Yuvasena'});
    return true;
  }
}

function sendEmailReminders_(b){
  auth_(b);
  const mode=String(b.mode||'all');
  const dayNum=b.dayOverride ? Number(b.dayOverride) : new Date().getDate();

  if(mode==='custom'){
    const to=String(b.toEmail||'').trim();
    const subject=String(b.subject||'Message from Sri Vinayaka Yuvasena').trim();
    const msg=String(b.message||'').trim();
    if(!to||to.indexOf('@')===-1) throw new Error('Valid recipient email is required.');
    if(!msg) throw new Error('Message text is required.');
    const payAmt=Number(b.payAmount||0);
    const payUrl='https://srivinayakayuvasena.vercel.app/?action=pay'+(payAmt>0?'&amount='+encodeURIComponent(payAmt):'');
    const payBtnHtml=b.includePayBtn?`<div style="text-align:center;margin:20px 0 8px"><a href="${payUrl}" style="display:inline-block;padding:13px 28px;border-radius:999px;background:linear-gradient(135deg,#f3ce78,#e89b35);color:#290b10;font-weight:800;font-size:14px;text-decoration:none">ðŸ’³ Pay Now${payAmt>0?' (â‚¹'+payAmt+')':''} â†’</a></div>`:'';
    const html=`<!DOCTYPE html><html><body style="margin:0;padding:20px;background:#fdfaf6;font-family:'Segoe UI',Arial,sans-serif;color:#2e0910"><div style="max-width:540px;margin:0 auto;background:#fff;border:2px solid #d6a64f;border-radius:16px;overflow:hidden"><div style="background:linear-gradient(135deg,#2b0910,#571b23);padding:20px 24px;text-align:center;color:#fff8eb"><div style="font-size:11px;letter-spacing:2px;color:#f4cf7a;font-weight:700">|| SRI VINAYAKA PRASANNA ||</div><div style="font-size:19px;font-weight:800;margin-top:4px">SRI VINAYAKA YUVASENA</div></div><div style="padding:22px 24px;font-size:14px;line-height:1.6;white-space:pre-line">${msg.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</div>${payBtnHtml}<div style="padding:0 24px 18px;font-size:11.5px;color:#7a6a68;text-align:center">Sri Vinayaka Yuvasena Utsav Committee â€¢ <a href="https://srivinayakayuvasena.vercel.app/" style="color:#571b23">Live Portal</a></div></div></body></html>`;
    dispatchEmail_(to, subject, html, msg + (b.includePayBtn ? ('\n\nPay Now: ' + payUrl) : ''));
    return {ok:true, sentCount:1, skippedCount:0};
  }

  const data=getData_();
  const elapsed=getElapsedMonthsForEmail_();
  let targets=data.members||[];
  if(mode==='single' && b.memberId){
    targets=targets.filter(m=>String(m.id)===String(b.memberId));
  }

  let sentCount=0, skippedCount=0, errors=[];
  targets.forEach(m=>{
    const email=String(m.email||'').trim() || findMemberEmail_(m.name, m.phone);
    const ps=(data.payments||[]).filter(p=>String(p.memberId)===String(m.id));
    const unpaidMonths=elapsed.map(([mName,mMin])=>{
      const paid=ps.filter(p=>p.month===mName).reduce((s,p)=>s+Number(p.amount||0),0);
      return {name:mName, due:Math.max(0, mMin-paid)};
    }).filter(x=>x.due>0);

    const totalDue=unpaidMonths.reduce((s,x)=>s+x.due,0);
    if(totalDue<=0) return;

    const toEmail=(mode==='single'&&b.toEmail)?String(b.toEmail).trim():email;
    if(!toEmail||toEmail.indexOf('@')===-1){
      skippedCount++;
      return;
    }
    try{
      const subject=`[SVYS] Contribution Reminder (${dayNum===5?'Final Due Today':dayNum===4?'Due Tomorrow':dayNum===1?'1st Monthly Reminder':'Late Payment'}) • ₹${totalDue}`;
      const html=buildReminderEmailHtml_(m.name, unpaidMonths, totalDue, dayNum);
      const plain=`Dear ${m.name},\nPending contribution: â‚¹${totalDue}.\nPay Now: https://srivinayakayuvasena.vercel.app/?action=pay&amount=${totalDue}`;
      dispatchEmail_(toEmail, subject, html, plain);
      sentCount++;
    }catch(err){
      errors.push(m.name+': '+err.message);
    }
  });
  return {ok:true, sentCount:sentCount, skippedCount:skippedCount, errors:errors};
}

function setupEmailReminderSchedule_(b){
  auth_(b);
  ScriptApp.getProjectTriggers().forEach(t=>{
    if(t.getHandlerFunction()==='runScheduledEmailReminders') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('runScheduledEmailReminders').timeBased().everyDays(1).atHour(9).create();
  return {ok:true, message:'Auto email schedule enabled for the 1st, 4th, and 5th of every month at 9:00 AM.'};
}

function runScheduledEmailReminders(){
  const day=new Date().getDate();
  if(day!==1 && day!==4 && day!==5) return;
  const props=PropertiesService.getScriptProperties();
  const u=props.getProperty('ADMIN_USERNAME')||'Tharun';
  const p=props.getProperty('ADMIN_PASSWORD')||'Tharun@18072004';
  sendEmailReminders_({mode:'all', dayOverride:day, username:u, password:p});
}

// ==========================================================================
// YEAR-WISE GOOGLE DRIVE PHOTO GALLERY
// ==========================================================================
function makePhotoObj_(file, yearLabel, isVideo){
  const id=file.getId();
  return {
    id:id,
    name:file.getName(),
    year:yearLabel,
    type:isVideo ? 'video' : 'image',
    mimeType:String(file.getMimeType()||''),
    thumbUrl:'https://drive.google.com/thumbnail?id='+id+'&sz=w800',
    altThumbUrl:'https://lh3.googleusercontent.com/d/'+id+'=w800',
    fullUrl:isVideo
      ? ('https://drive.google.com/file/d/'+id+'/preview')
      : ('https://drive.google.com/thumbnail?id='+id+'&sz=w1600'),
    videoEmbedUrl:isVideo ? ('https://drive.google.com/file/d/'+id+'/preview') : '',
    videoDirectUrl:isVideo ? ('https://drive.google.com/uc?export=download&id='+id) : '',
    viewUrl:'https://drive.google.com/file/d/'+id+'/view'
  };
}

function getGallery_(b){
  try{
    const cache=CacheService.getScriptCache();
    const cacheKey='SVYS_GALLERY_V2';
    const force=b && b.force;
    if(!force){
      const cached=cache.get(cacheKey);
      if(cached){
        try{ return JSON.parse(cached); }catch(e){}
      }
    }
    const root=DriveApp.getFolderById(GALLERY_FOLDER_ID);
    const folders=[];
    const subIt=root.getFolders();
    while(subIt.hasNext()){
      const f=subIt.next();
      const photos=[];
      const filesIt=f.getFiles();
      while(filesIt.hasNext()){
        const file=filesIt.next();
        const mime=String(file.getMimeType()||'');
        const isImg=mime.indexOf('image/')===0;
        const isVid=mime.indexOf('video/')===0;
        if(isImg || isVid){
          photos.push(makePhotoObj_(file, f.getName(), isVid));
        }
      }
      const cover=photos.find(p=>p.type==='image' && /^cover/i.test(p.name))
        || photos.find(p=>p.type==='image')
        || photos[0]
        || null;
      folders.push({
        year:f.getName(),
        count:photos.length,
        coverUrl:cover ? cover.thumbUrl : '',
        coverAltUrl:cover ? cover.altThumbUrl : '',
        coverId:cover ? cover.id : '',
        photos:photos
      });
    }
    folders.sort((a,b)=>String(b.year).localeCompare(String(a.year), undefined, {numeric:true}));

    // Also include any direct images or videos in root folder
    const rootPhotos=[];
    const rootFiles=root.getFiles();
    while(rootFiles.hasNext()){
      const file=rootFiles.next();
      const mime=String(file.getMimeType()||'');
      const isImg=mime.indexOf('image/')===0;
      const isVid=mime.indexOf('video/')===0;
      if(isImg || isVid){
        rootPhotos.push(makePhotoObj_(file, 'Highlights', isVid));
      }
    }
    if(rootPhotos.length){
      const rCover=rootPhotos.find(p=>p.type==='image' && /^cover/i.test(p.name))
        || rootPhotos.find(p=>p.type==='image')
        || rootPhotos[0];
      folders.push({
        year:'Highlights',
        count:rootPhotos.length,
        coverUrl:rCover.thumbUrl,
        coverAltUrl:rCover.altThumbUrl,
        coverId:rCover.id,
        photos:rootPhotos
      });
    }
    const payload={ok:true, folders:folders};
    try{
      const jsonStr=JSON.stringify(payload);
      if(jsonStr.length<95000) cache.put(cacheKey, jsonStr, 600);
    }catch(e){}
    return payload;
  }catch(err){
    return {ok:false, error:err.message, folders:[]};
  }
}

function uploadGalleryMedia_(b){
  if(!b || !b.fileData || !b.fileName) throw new Error('File data and file name are required.');
  const mime=String(b.mimeType||'application/octet-stream');
  const isImg=mime.indexOf('image/')===0;
  const isVid=mime.indexOf('video/')===0;
  if(!isImg && !isVid) throw new Error('Only image and video files are supported.');

  const yearLabel=String(b.year||new Date().getFullYear()).trim() || String(new Date().getFullYear());
  const root=DriveApp.getFolderById(GALLERY_FOLDER_ID);
  let targetFolder=root;
  if(yearLabel!=='Highlights'){
    const it=root.getFoldersByName(yearLabel);
    targetFolder=it.hasNext() ? it.next() : root.createFolder(yearLabel);
  }
  const bytes=Utilities.base64Decode(String(b.fileData).split(',').pop());
  const safeName=String(b.fileName).replace(/[\\/:*?"<>|]+/g,'_');
  const blob=Utilities.newBlob(bytes, mime, safeName);
  const created=targetFolder.createFile(blob);
  try{ created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }catch(e){}
  try{ CacheService.getScriptCache().remove('SVYS_GALLERY_V2'); }catch(e){}
  return {ok:true, photo:makePhotoObj_(created, yearLabel, isVid)};
}
