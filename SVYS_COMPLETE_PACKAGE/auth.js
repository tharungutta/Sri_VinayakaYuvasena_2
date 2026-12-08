(function(){
function byId(id){return document.getElementById(id)}
function isDownloadedApp(){
  try {
    var isStandalone = (window.matchMedia && (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches
    )) || navigator.standalone === true;

    var isPwaParam = window.location.search.indexOf('source=pwa') !== -1;
    var isAndroidApp = document.referrer && document.referrer.indexOf('android-app://') !== -1;

    if (isStandalone || isPwaParam || isAndroidApp) {
      try { localStorage.setItem('SVYS_IS_DOWNLOADED_APP', 'true'); } catch(e){}
      return true;
    }
  } catch(e){}
  return false;
}
window.isSvysDownloadedApp = isDownloadedApp;

function show(view){['login','signup','reset'].forEach(function(n){byId('svys'+n[0].toUpperCase()+n.slice(1)+'View').classList.toggle('active',n===view)});byId('authLoginTab').classList.toggle('active',view==='login');byId('authSignupTab').classList.toggle('active',view==='signup');byId('authLoginTab').style.display=view==='reset'?'none':'';byId('authSignupTab').style.display=view==='reset'?'none':''}
window.svysShowAuth=show;
window.svysTogglePassword=function(id,button){var f=byId(id);if(!f)return;var show=f.type==='password';f.type=show?'text':'password';if(button){button.textContent=show?'🙈':'👁';button.setAttribute('aria-label',show?'Hide password':'Show password');}};
window.svysGoogleSignIn=async function(){
  var service=authService();
  if(!service||!window.firebase||!firebase.auth||!firebase.auth.GoogleAuthProvider){
    feedback('svysLoginFeedback','Google Sign-In is unavailable right now.',false);
    return;
  }
  try{
    var provider=new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({prompt:'select_account'});
    var res=await service.signInWithPopup(provider);
    if(res&&res.user){
      try{sessionStorage.setItem('SVYS_BROWSER_SESSION_AUTHENTICATED','true');}catch(e){}
      finishLogin(res.user);
    }
  }catch(err){
    if(err&&err.code==='auth/unauthorized-domain'){
      feedback('svysLoginFeedback','Add "'+window.location.hostname+'" in Firebase Console → Authentication → Settings → Authorized domains to enable Google Sign-In.',false);
      return;
    }
    feedback('svysLoginFeedback',(err&&err.message)||'Google Sign-In cancelled or failed.',false);
  }
};
window.svysSignOut=async function(){
  try{
    var service=authService();
    if(service) await service.signOut();
    window.svysCurrentUser=null;
    localStorage.removeItem('SVYS_USER_NAME');
    localStorage.removeItem('SVYS_USER_EMAIL');
    localStorage.removeItem('SVYS_GUEST_BYPASS');
    try { sessionStorage.removeItem('SVYS_BROWSER_SESSION_AUTHENTICATED'); } catch(e){}
    var gate=byId('authGate');
    if(gate) gate.classList.remove('auth-hidden');
    document.body.style.overflow='hidden';
    show('login');
    feedback('svysLoginFeedback','You have been signed out successfully.',true);
    if(typeof window.updateProfileCardUI==='function'){window.updateProfileCardUI(null);}
  }catch(err){
    console.error('Sign out failed:',err);
    alert('Could not sign out: '+(err.message||err));
  }
};
function feedback(id,msg,good){var el=byId(id);el.textContent=msg;el.classList.toggle('good',!!good)}
function authService(){var c=window.SVYS_CONFIG||{};if(!window.firebase||!c.FIREBASE_API_KEY||!c.FIREBASE_AUTH_DOMAIN||!c.FIREBASE_PROJECT_ID)return null;if(!window.__svysAuthApp){window.__svysAuthApp=window.firebase.initializeApp({apiKey:c.FIREBASE_API_KEY,authDomain:c.FIREBASE_AUTH_DOMAIN,projectId:c.FIREBASE_PROJECT_ID,appId:c.FIREBASE_APP_ID,messagingSenderId:c.FIREBASE_MESSAGING_SENDER_ID});}return window.__svysAuthApp.auth()}
function finishLogin(user){
  byId('authGate').classList.add('auth-hidden');
  document.body.style.overflow='';
  window.svysCurrentUser=user;
  if(user){
    var prevEmail = localStorage.getItem('SVYS_USER_EMAIL');
    if(prevEmail && prevEmail.toLowerCase() !== (user.email||'').toLowerCase()){
      localStorage.removeItem('SVYS_USER_NAME');
      localStorage.removeItem('SVYS_DIGITAL_ID');
    }
    if(user.displayName) localStorage.setItem('SVYS_USER_NAME', user.displayName);
    if(user.email) localStorage.setItem('SVYS_USER_EMAIL', user.email);
    try { sessionStorage.setItem('SVYS_BROWSER_SESSION_AUTHENTICATED', 'true'); } catch(e){}
  }
  if(typeof window.updateProfileCardUI==='function'){try{window.updateProfileCardUI(user);}catch(e){}}
  if(typeof window.svysLoadTrackerData==='function'){window.svysLoadTrackerData();}
  if(typeof window.svysOnUserLogin==='function'){try{window.svysOnUserLogin(user);}catch(e){console.warn(e);}}
}
async function emailAction(action,email,password,name){var auth=authService();if(!auth)throw Error('Firebase is not configured. Add the Firebase settings to config.js and enable Email/Password sign-in in Firebase Authentication.');if(action==='signup'){var cred=await auth.createUserWithEmailAndPassword(email,password);await cred.user.updateProfile({displayName:name});await cred.user.sendEmailVerification();await auth.signOut();return}if(action==='login'){var login=await auth.signInWithEmailAndPassword(email,password);if(!login.user.emailVerified){await auth.signOut();throw Error('Please verify your email using the link sent to your inbox, then sign in.')}try{var endpoint=String((window.SVYS_CONFIG||{}).APPS_SCRIPT_URL||'').trim();if(!endpoint)throw Error('Apps Script URL is missing in config.js.');var idToken=await login.user.getIdToken();var auditResponse=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'logLogin',idToken:idToken,method:(login.user.providerData[0]&&login.user.providerData[0].providerId)||'password'})});var auditText=await auditResponse.text();var auditData;try{auditData=JSON.parse(auditText)}catch(parseErr){throw Error('Apps Script returned a non-JSON response. Check that the Web App deployment is updated and accessible.')}if(!auditResponse.ok||!auditData.ok)throw Error(auditData.error||('Apps Script HTTP '+auditResponse.status));window.__svysLoginAuditError='';window.__svysLoginAuditSaved=true}catch(logErr){window.__svysLoginAuditSaved=false;window.__svysLoginAuditError=logErr.message||String(logErr);console.error('Login audit event could not be saved:',logErr)}return login.user}if(action==='reset'){await auth.sendPasswordResetEmail(email)}}
byId('svysSignupForm').addEventListener('submit',async function(e){e.preventDefault();var f=e.currentTarget,n=byId('svysSignupName').value.trim(),id=byId('svysSignupId').value.trim(),p=byId('svysSignupPassword').value,cp=byId('svysSignupConfirm').value;feedback('svysSignupFeedback','',false);if(p.length<8){feedback('svysSignupFeedback','Use at least 8 characters for your password.',false);return}if(p!==cp){feedback('svysSignupFeedback','Passwords do not match.',false);return}if(!id.includes('@')){feedback('svysSignupFeedback','Mobile registration is not enabled yet. It requires Firebase Phone Authentication and SMS verification.',false);return}var b=f.querySelector('[type=submit]');b.disabled=true;try{await emailAction('signup',id,p,n);feedback('svysSignupFeedback','Account created. Verify your email, then log in.',true);f.reset();show('login');feedback('svysLoginFeedback','A verification link has been sent to your email.',true)}catch(err){feedback('svysSignupFeedback',err.message,false)}finally{b.disabled=false}});
byId('svysLoginForm').addEventListener('submit',async function(e){e.preventDefault();var f=e.currentTarget,id=byId('svysLoginId').value.trim(),p=byId('svysLoginPassword').value;feedback('svysLoginFeedback','',false);if(!id.includes('@')){feedback('svysLoginFeedback','Mobile sign-in is not enabled yet. It requires Firebase Phone Authentication and SMS verification.',false);return}var b=f.querySelector('[type=submit]');b.disabled=true;try{var u=await emailAction('login',id,p);finishLogin(u);if(window.__svysLoginAuditSaved){feedback('svysLoginFeedback','Signed in successfully. Login activity was saved.',true)}else if(window.__svysLoginAuditError){feedback('svysLoginFeedback','Signed in, but login activity was NOT saved: '+window.__svysLoginAuditError,false);alert('Signed in, but login activity was not saved: '+window.__svysLoginAuditError)}}catch(err){feedback('svysLoginFeedback',err.message,false)}finally{b.disabled=false}});
byId('svysResetForm').addEventListener('submit',async function(e){e.preventDefault();var f=e.currentTarget,id=byId('svysResetId').value.trim();feedback('svysResetFeedback','',false);if(!id.includes('@')){feedback('svysResetFeedback','Mobile recovery is not enabled yet. It requires an SMS OTP recovery flow.',false);return}var b=f.querySelector('[type=submit]');b.disabled=true;try{await emailAction('reset',id);feedback('svysResetFeedback','Password reset link sent. Check your email inbox.',true)}catch(err){feedback('svysResetFeedback',err.message,false)}finally{b.disabled=false}});
window.svysBypassAuthGate=function(){var gate=byId('authGate');if(gate)gate.classList.add('auth-hidden');document.body.style.overflow='';localStorage.setItem('SVYS_GUEST_BYPASS','true');if(typeof window.svysLoadTrackerData==='function'){window.svysLoadTrackerData();}};

window.addEventListener('load',function(){
  var isApp = isDownloadedApp();

  if(localStorage.getItem('SVYS_GUEST_BYPASS')==='true'){
    var g=byId('authGate');if(g)g.classList.add('auth-hidden');document.body.style.overflow='';
  }
  var a=authService();if(!a){feedback('svysLoginFeedback','Setup required: configure Firebase in config.js to enable sign-in.',false);return}

  if (isApp) {
    // ----------------------------------------------------
    // DOWNLOADED MOBILE APP MODE (STANDALONE PWA)
    // ----------------------------------------------------
    // Permanent login persistence! Never ask for password/email again unless they tap Sign Out!
    a.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(function(){
      a.onAuthStateChanged(function(user){
        if(user&&user.emailVerified){
          finishLogin(user);
        } else {
          if(localStorage.getItem('SVYS_GUEST_BYPASS')==='true'){
            var g=byId('authGate');if(g)g.classList.add('auth-hidden');document.body.style.overflow='';
          } else {
            byId('authGate').classList.remove('auth-hidden');document.body.style.overflow='hidden';
          }
        }
      });
    }).catch(function(err){
      console.warn('Local auth persistence warning:',err);
      a.onAuthStateChanged(function(user){
        if(user&&user.emailVerified) finishLogin(user);
        else {
          byId('authGate').classList.remove('auth-hidden');document.body.style.overflow='hidden';
        }
      });
    });
  } else {
    // ----------------------------------------------------
    // REGULAR BROWSER MODE (CHROME / SAFARI / EDGE TABS)
    // ----------------------------------------------------
    // Always ask for email and password for every fresh browser visit!
    var hasBrowserSession = sessionStorage.getItem('SVYS_BROWSER_SESSION_AUTHENTICATED') === 'true';

    a.setPersistence(firebase.auth.Auth.Persistence.SESSION).then(function(){
      a.onAuthStateChanged(function(user){
        if(user && user.emailVerified && hasBrowserSession){
          finishLogin(user);
        } else {
          if(localStorage.getItem('SVYS_GUEST_BYPASS')==='true'){
            var g=byId('authGate');if(g)g.classList.add('auth-hidden');document.body.style.overflow='';
          } else {
            byId('authGate').classList.remove('auth-hidden');document.body.style.overflow='hidden';
          }
        }
      });
    }).catch(function(err){
      console.warn('Browser session setup note:',err);
      byId('authGate').classList.remove('auth-hidden');document.body.style.overflow='hidden';
    });
  }
});
})();
