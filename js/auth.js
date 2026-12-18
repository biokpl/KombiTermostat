// Google ile giriş (Firebase Authentication). Veritabanını yalnız onaylı hesap (sahip) okuyup yazabilir;
// her istekte bu oturumun kimlik jetonu (?auth=) gider. Kombi ünitesi kendi gizli anahtarıyla bağlanır.
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
let auth = null, fa = null;
export const oturum = { user: null, token: null, hazir: false, hata: '' };

export async function authBaslat(onDegisti) {
  try {
    const [appM, authM] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`)]);
    fa = authM;
    auth = fa.getAuth(appM.initializeApp(firebaseConfig));
    fa.getRedirectResult(auth).catch((e) => { oturum.hata = e.code || String(e); });
  } catch {
    oturum.hata = 'Giriş servisine ulaşılamadı';
    oturum.hazir = true;
    return;
  }
  await new Promise((tamam) => {
    let ilk = true;
    fa.onIdTokenChanged(auth, async (u) => {
      oturum.user = u;
      oturum.token = u ? await u.getIdToken() : null;
      oturum.hazir = true;
      if (ilk) { ilk = false; tamam(); } else onDegisti?.();
    });
  });
}

// Süresi dolmak üzereyse SDK yeniler
export async function jeton() {
  if (!oturum.user) return null;
  try { oturum.token = await oturum.user.getIdToken(); } catch { /* çevrimdışı: eldeki jeton */ }
  return oturum.token;
}

export async function girisYap() {
  if (!fa) throw new Error('Giriş servisine ulaşılamadı');
  const p = new fa.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try {
    await fa.signInWithPopup(auth, p);
  } catch (e) {
    if (/popup-blocked|operation-not-supported/.test(e.code || '')) await fa.signInWithRedirect(auth, p);
    else if (!/popup-closed|cancelled-popup/.test(e.code || '')) throw e;
  }
}

export async function cikisYap() { if (fa) await fa.signOut(auth); }
