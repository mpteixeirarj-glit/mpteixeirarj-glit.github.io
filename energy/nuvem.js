/* Vigia Energy — nuvem no projeto ÚNICO da Família Vigia ("familia-vigia"), desde a v2.14.0.
 * Login compartilhado com o HUB e os outros Vigias (/firebase/nuvem-base.js): sessão que acaba ao
 * fechar o app. Carregado sob demanda por auth.js; sem rede o app segue 100% local.
 * Dados em usuarios/{uid}/energia/{mês} (mesmo formato de antes). Regras: /firebase/firestore.rules. */
import {
  db, usuarioAtual, entrarGoogle as googleBase, entrarEmail, criarConta, esqueciSenha, sair, mensagem as msgBase
} from '/firebase/nuvem-base.js';
import { doc, setDoc, getDocs, collection, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const COL = 'energia';
export { usuarioAtual, criarConta, sair };
export const entrar = entrarEmail;
export const redefinirSenha = esqueciSenha;
export async function resultadoRedirect() { return null; }   // só popup (redirect falha em silêncio no github.io)

export function mensagem(e) {
  if (e && e.code === 'auth/email-already-in-use')
    return 'Este e-mail já tem conta na Família Vigia (talvez criada com Google). Use "Entrar com Google" ou "Esqueci minha senha".';
  if (e && e.code === 'auth/operation-not-allowed') return 'Este método de login não está ativado no Firebase.';
  return msgBase(e);
}
export function credencialInvalida(e) {
  return /invalid-credential|invalid-login-credentials|user-not-found|wrong-password/.test((e && e.code) || '');
}
export async function entrarGoogle() {
  try { return await googleBase(); }
  catch (e) {
    if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(e.code || ''))
      throw Object.assign(new Error('O login com Google não abre neste modo. Use e-mail e senha, ou abra o Vigia pelo navegador.'), { code: 'google-indisponivel' });
    throw e;
  }
}

/** Todos os documentos de usuarios/{uid}/energia como {id: dados}. */
export async function baixar(uid) {
  const snap = await getDocs(collection(db, 'usuarios', uid, COL));
  const out = {};
  snap.forEach((d) => { out[d.id] = d.data(); });
  return out;
}
/** Grava um documento (o conteúdo vai como JSON em texto: sem pegadinhas de tipos do Firestore). */
export function gravar(uid, id, json) {
  return setDoc(doc(db, 'usuarios', uid, COL, id), { v: 1, json, atualizadoEm: serverTimestamp() });
}
