/* Família Vigia — login e banco ÚNICOS (projeto "familia-vigia"), compartilhados pelo HUB e pelos apps.
 *
 * Login único: o app do SDK tem o MESMO nome (NOME_APP) em todas as páginas, então quem entra
 * no HUB já está logado no Energy, no Financeiro e no Auto (mesma origem, mesma sessão).
 *
 * Sessão (decisão do dono, 27/11/2026): vale enquanto o app "Vigia" está aberto; fechou, pede
 * login de novo. Por isso initializeAuth com browserSessionPersistence em TODAS as páginas —
 * se uma página usasse getAuth() puro, o SDK passaria a sessão para o armazenamento permanente.
 *
 * Carregar sempre por import() dinâmico e com tratamento de erro: sem internet o gstatic não
 * responde e o app tem de seguir funcionando no aparelho. */
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {
  initializeAuth, getAuth, browserSessionPersistence, browserPopupRedirectResolver, onAuthStateChanged,
  GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { firebaseConfig, NOME_APP } from './config.js';

export const app = getApps().find((a) => a.name === NOME_APP) || initializeApp(firebaseConfig, NOME_APP);
export const auth = (() => {
  try { return initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver }); }
  catch (e) { return getAuth(app); }   // já inicializado nesta página
})();
export const db = getFirestore(app);

let pronto = null;
/** Usuário da sessão aberta (ou null). */
export function usuarioAtual() {
  if (!pronto) pronto = new Promise((res) => { const off = onAuthStateChanged(auth, () => { off(); res(); }); });
  return pronto.then(() => auth.currentUser);
}
export function aoMudarLogin(cb) { return onAuthStateChanged(auth, cb); }

const MSG = {
  'auth/popup-closed-by-user': 'Login cancelado.',
  'auth/cancelled-popup-request': 'Login cancelado.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Tente novamente.',
  'auth/unauthorized-domain': 'Domínio não autorizado no Firebase (Authentication → Configurações → Domínios autorizados).',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.',
  'auth/user-disabled': 'Esta conta foi desativada.',
  'auth/invalid-email': 'E-mail inválido.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/email-already-in-use': 'Este e-mail já tem conta. Use "Entrar" (ou "Entrar com Google", se foi assim que criou).',
  'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
  'auth/missing-password': 'Informe a senha.',
  'permission-denied': 'A nuvem recusou o acesso: confira as regras do Firestore (firebase/firestore.rules).'
};
export function mensagem(e) { return MSG[e && e.code] || (e && e.message) || 'Erro desconhecido.'; }

export async function entrarGoogle() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth, p)).user;
}
export async function entrarEmail(email, senha) { return (await signInWithEmailAndPassword(auth, email, senha)).user; }
export async function criarConta(email, senha) { return (await createUserWithEmailAndPassword(auth, email, senha)).user; }
export function esqueciSenha(email) { auth.languageCode = 'pt'; return sendPasswordResetEmail(auth, email); }
export function sair() { return signOut(auth); }
