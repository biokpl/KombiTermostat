// Google ile giriş (Firebase Authentication). Veritabanını yalnız onaylı hesap (sahip) okuyup yazabilir;
// her istekte bu oturumun kimlik jetonu (?auth=) gider. Kombi ünitesi kendi gizli anahtarıyla bağlanır.
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
let auth = null, fa = null;
export const oturum = { user: null, token: null, hazir: false, hata: '' };

// Açılışta Firebase'in girişi doğrulaması beklenmez: telefonda kayıtlı oturumun jetonu hemen kullanılır (süresi dolduysa yenilenir).
// Jeton geçersizse sunucu reddeder; doğrulama bitince zaten SDK'nın jetonuna geçilir.
let hazirOl, kayitli = null;
const hazirSoz = new Promise((r) => { hazirOl = r; });
const kayitliOturum = () => new Promise((ok) => {
  const i = indexedDB.open('firebaseLocalStorageDb');
  i.onupgradeneeded = () => i.transaction.abort();           // hiç giriş yapılmamış: boş veritabanı bırakma
  i.onerror = () => ok(null);
  i.onsuccess = () => {
    const db = i.result;
    try {
      const o = db.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').get(`firebase:authUser:${firebaseConfig.apiKey}:[DEFAULT]`);
      o.onsuccess = () => { db.close(); ok(o.result?.value?.stsTokenManager || null); };
      o.onerror = () => { db.close(); ok(null); };
    } catch { db.close(); ok(null); }
  };
});
async function kayitliJeton() {
  try {
    const k = await kayitliOturum();
    if (!k) return null;
    if (k.accessToken && k.expirationTime - Date.now() > 60000) return k.accessToken;
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${firebaseConfig.apiKey}`, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: k.refreshToken }) });
    return r.ok ? (await r.json()).id_token : null;
  } catch { return null; }
}

export async function authBaslat(onDegisti) {
  try {
    const [appM, authM] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`)]);
    fa = authM;
    // getAuth() telefonda her açılışta Google giriş çerçevesini yükleyip onu bekliyor; o parça burada yalnız giriş yaparken verilir
    auth = fa.initializeAuth(appM.initializeApp(firebaseConfig), { persistence: [fa.indexedDBLocalPersistence, fa.browserLocalPersistence, fa.browserSessionPersistence] });
    // yönlendirmeli giriş yalnız istenmişse sorulur (sormak her açılışta ayrı bir giriş çerçevesi yükletip açılışı yavaşlatıyordu)
    if (sessionStorage.getItem('yonlendirme')) { sessionStorage.removeItem('yonlendirme'); fa.getRedirectResult(auth, fa.browserPopupRedirectResolver).catch((e) => { oturum.hata = e.code || String(e); }); }
  } catch {
    oturum.hata = 'Giriş servisine ulaşılamadı';
    oturum.hazir = true; hazirOl();
    return;
  }
  await new Promise((tamam) => {
    let ilk = true;
    fa.onIdTokenChanged(auth, async (u) => {
      oturum.user = u;
      oturum.token = u ? await u.getIdToken() : null;
      oturum.hazir = true; hazirOl();
      if (ilk) { ilk = false; tamam(); } else onDegisti?.();
    });
  });
}

// Süresi dolmak üzereyse SDK yeniler
export async function jeton() {
  if (!oturum.hazir) {
    const t = await Promise.race([kayitli ||= kayitliJeton(), hazirSoz]);
    if (t && !oturum.hazir) return t;
    await hazirSoz;
  }
  if (!oturum.user) return null;
  try { oturum.token = await oturum.user.getIdToken(); } catch { /* çevrimdışı: eldeki jeton */ }
  return oturum.token;
}

export async function girisYap() {
  if (!fa) throw new Error('Giriş servisine ulaşılamadı');
  const p = new fa.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try {
    await fa.signInWithPopup(auth, p, fa.browserPopupRedirectResolver);
  } catch (e) {
    if (/popup-blocked|operation-not-supported/.test(e.code || '')) { sessionStorage.setItem('yonlendirme', '1'); await fa.signInWithRedirect(auth, p, fa.browserPopupRedirectResolver); }
    else if (!/popup-closed|cancelled-popup/.test(e.code || '')) throw e;
  }
}

export async function cikisYap() { if (fa) await fa.signOut(auth); }

// Sayfa içi Google düğmesi (Google Identity Services): açılır pencere/yönlendirme yok, Chrome'un
// çerez bölümlemesine takılmaz. Gelen kimlik jetonu Firebase'e verilir.
// İstemci kimliği gizli değil; Google Cloud'da bu sitenin adresi (https://biokpl.github.io) yetkili olmalı.
export const ISTEMCI = '857338509815-7q2vh1t8aoamap5gjlpvsvg9bdrq1i1r.apps.googleusercontent.com';
let gisYuk = null;
const gisYukle = () => gisYuk ||= new Promise((ok, hata) => {
  if (window.google?.accounts?.id) return ok();
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => ok(); s.onerror = () => { gisYuk = null; hata(new Error('Google girişi yüklenemedi')); };
  document.head.appendChild(s);
});
export async function googleDugmesi(kap, onHata) {
  await gisYukle();
  google.accounts.id.initialize({
    client_id: ISTEMCI,
    callback: async (r) => {
      try { await fa.signInWithCredential(auth, fa.GoogleAuthProvider.credential(r.credential)); }
      catch (e) { onHata?.(e.code || e.message || String(e)); }
    },
    use_fedcm_for_prompt: true,
    auto_select: true,
  });
  google.accounts.id.renderButton(kap, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', locale: 'tr', width: 260 });
  google.accounts.id.prompt();
}
