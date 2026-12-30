/* Vigia Plantão — nuvem no projeto ÚNICO da Família Vigia ("familia-vigia").
 * Login compartilhado com o HUB e os outros Vigias (../firebase/nuvem-base.js).
 * Dados em usuarios/{uid}/plantao/dados → { v, json, atualizadoEm }, onde json é o texto de
 * { cfg, locais, plantoes, apagados }. Regras: ../firebase/firestore.rules (match /plantao/{doc}). */
import { db, usuarioAtual, sair, mensagem } from '../firebase/nuvem-base.js';
import { doc, getDoc, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

export { usuarioAtual, sair, mensagem };
function ref(uid) { return doc(db, 'usuarios', uid, 'plantao', 'dados'); }
/** Texto JSON guardado na nuvem, ou null se ainda não há nada. */
export async function baixar(uid) {
  const s = await getDoc(ref(uid));
  return s.exists() ? (s.data().json || null) : null;
}
export function gravar(uid, json) {
  return setDoc(ref(uid), { v: 1, json, atualizadoEm: serverTimestamp() });
}
