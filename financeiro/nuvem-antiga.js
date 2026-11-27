/* PROJETO ANTIGO do Financeiro ("vigia-56137") — desde a v32.0 usado SÓ para a migração:
 * se a conta da Família Vigia ainda está vazia, a tela "Trazer seus dados" pode buscar aqui
 * o documento dados/principal, com um login que NÃO fica salvo (memória) e sai logo em seguida.
 * Não grava nada no projeto antigo. Pode ser apagado depois que o projeto antigo for desligado. */
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {
  initializeAuth, getAuth, inMemoryPersistence, browserPopupRedirectResolver,
  GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, signOut
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import { getFirestore, doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const cfg = {
  apiKey: 'AIzaSyCFCQaU8a96kos470rGh-0yLIQgAv4AiIM',
  authDomain: 'vigia-56137.firebaseapp.com',
  projectId: 'vigia-56137',
  storageBucket: 'vigia-56137.firebasestorage.app',
  messagingSenderId: '112371837401',
  appId: '1:112371837401:web:0dc5905e9217de6a4651c8'
};
const NOME = 'financeiro-antigo';
const app = getApps().find((a) => a.name === NOME) || initializeApp(cfg, NOME);
let auth;
try { auth = initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver }); }
catch (e) { auth = getAuth(app); }
const db = getFirestore(app);

/** Entra no projeto antigo (modo 'google' ou 'email'), lê dados/principal e sai.
 *  Devolve { email, dados } — dados = null se a conta não tinha nada lá. */
export async function buscar(modo, email, senha) {
  let u;
  if (modo === 'google') {
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    u = (await signInWithPopup(auth, p)).user;
  } else u = (await signInWithEmailAndPassword(auth, email, senha)).user;
  try {
    const s = await getDoc(doc(db, 'usuarios', u.uid, 'dados', 'principal'));
    return { email: u.email, dados: s.exists() ? s.data() : null };
  } finally { signOut(auth).catch(() => {}); }
}
