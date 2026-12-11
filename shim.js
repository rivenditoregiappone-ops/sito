/* Collegamento tra la pagina e Firebase (sostituisce le funzioni di Claude: database, utente, foto) */
(function(){
const FB = window.FIREBASE_CONFIG, CL = window.CLOUDINARY_CONFIG || {};
if(!FB||!FB.apiKey){document.addEventListener('DOMContentLoaded',()=>{document.body.insertAdjacentHTML('afterbegin','<p style="padding:20px">Configurazione mancante: compila config.js</p>')});return}
firebase.initializeApp(FB);
const auth=firebase.auth(), fs=firebase.firestore();
fs.settings({ignoreUndefinedProperties:true,experimentalAutoDetectLongPolling:true});
auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(()=>{});

/* ---------- schermata di accesso ---------- */
const css=document.createElement('style');css.textContent=`
#lgBox{position:fixed;inset:0;z-index:99999;background:#fdf1ad;display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit;overflow:auto}
#lgBox .c{background:#fff;border:1px solid rgba(26,34,51,.18);border-radius:18px;padding:26px 22px;width:min(420px,100%);box-shadow:0 8px 30px rgba(26,34,51,.12)}
#lgBox h1{margin:0 0 6px;font-size:1.6rem;color:#1a2233}#lgBox p{margin:0 0 14px;color:#5b6577;line-height:1.45}
#lgBox label{display:block;margin:10px 0 4px;font-weight:600;color:#1a2233}
#lgBox input{width:100%;box-sizing:border-box;padding:12px;border:1px solid rgba(26,34,51,.25);border-radius:10px;font-size:1rem}
#lgBox button{width:100%;margin-top:14px;padding:13px;border:0;border-radius:12px;background:#1a2233;color:#fff;font-weight:700;font-size:1rem;cursor:pointer}
#lgBox button.g{background:#fff;color:#1a2233;border:1px solid rgba(26,34,51,.25)}
#lgBox .l{background:none;border:0;color:#1a2233;text-decoration:underline;font-weight:500;margin-top:10px;padding:6px}
#lgBox .e{color:#b3261e;margin-top:10px;min-height:1.2em;font-size:.92rem}`;
document.head.appendChild(css);
let mode='in';
function box(){let b=document.getElementById('lgBox');if(b)return b;b=document.createElement('div');b.id='lgBox';document.body.appendChild(b);return b}
const IT={'auth/invalid-email':'Email non valida.','auth/user-not-found':'Account non trovato.','auth/wrong-password':'Password sbagliata.','auth/invalid-credential':'Email o password sbagliate.','auth/email-already-in-use':'Questa email è già registrata: accedi.','auth/weak-password':'Password troppo corta (almeno 6 caratteri).','auth/too-many-requests':'Troppi tentativi: riprova tra qualche minuto.','auth/network-request-failed':'Connessione assente.'};
function paint(msg){
  const b=box(),reg=mode==='up';
  b.innerHTML=`<div class="c"><h1>${(window.SITE_NAME||'Rivenditore Giappone')}</h1><p>${reg?'Crea il tuo account per vedere le carte, partecipare alle aste e prenotare.':'Accedi per vedere le carte, partecipare alle aste e prenotare.'}</p>
  <form id="lgF" novalidate><label>Email<input name="e" type="email" autocomplete="email" required></label>
  <label>Password<input name="p" type="password" autocomplete="${reg?'new-password':'current-password'}" required></label>
  <button type="submit">${reg?'Crea account':'Accedi'}</button></form>
  <div class="e" id="lgE">${msg||''}</div>
  <button class="l" type="button" id="lgM">${reg?'Hai già un account? Accedi':'Non hai un account? Registrati'}</button>
  ${reg?'':'<button class="l" type="button" id="lgR">Password dimenticata?</button>'}</div>`;
  b.querySelector('#lgF').onsubmit=async ev=>{ev.preventDefault();const f=ev.target,e=f.e.value.trim(),p=f.p.value;const er=b.querySelector('#lgE');er.textContent='';
    if(!e||!p){er.textContent='Scrivi email e password.';return}
    try{if(reg)await auth.createUserWithEmailAndPassword(e,p);else await auth.signInWithEmailAndPassword(e,p)}catch(x){er.textContent=IT[x.code]||('Errore: '+(x.code||x.message))}};
  b.querySelector('#lgM').onclick=()=>{mode=reg?'in':'up';paint()};
  const r=b.querySelector('#lgR');if(r)r.onclick=async()=>{const e=b.querySelector('input[name=e]').value.trim();if(!e){paint('Scrivi la tua email e tocca di nuovo.');return}try{await auth.sendPasswordResetEmail(e);paint('Ti abbiamo mandato un’email per scegliere una nuova password.')}catch(x){paint(IT[x.code]||'Non riesco a inviare l’email.')}}
}
const ready=new Promise(res=>{auth.onAuthStateChanged(u=>{const b=document.getElementById('lgBox');if(u){if(b)b.remove();res(u)}else{const go=()=>paint();if(document.body)go();else document.addEventListener('DOMContentLoaded',go)}})});

/* ---------- foto (Cloudinary, caricamento senza chiave segreta) ---------- */
async function upload(file){
  if(!CL.cloudName||!CL.uploadPreset)throw new Error('cloudinary-non-configurato');
  const fd=new FormData();fd.append('file',file);fd.append('upload_preset',CL.uploadPreset);
  const r=await fetch('https://api.cloudinary.com/v1_1/'+CL.cloudName+'/image/upload',{method:'POST',body:fd});
  const j=await r.json();if(!r.ok||!j.secure_url)throw new Error((j.error&&j.error.message)||'upload-fallito');
  return {url:j.secure_url,id:j.public_id};
}

const api={
  async db(){await ready;return fs},
  async user(){const u=await ready;return {
    id:async()=>u.uid,
    isOwner:async()=>{try{const d=await fs.doc('admins/'+u.uid).get();return d.exists}catch(e){return false}}
  }},
  async assets(){await ready;return {upload,delete:async()=>{}}},
  async downloads(){return {save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}}}
};
window.claude={use:async n=>api[n]?api[n]():null,signOut:()=>auth.signOut()};
})();
