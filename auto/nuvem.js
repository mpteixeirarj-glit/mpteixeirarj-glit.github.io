/* Vigia Auto — nuvem no projeto ÚNICO da Família Vigia ("familia-vigia"), desde a v1.4.0.
 * Login compartilhado com o HUB e os outros Vigias (../firebase/nuvem-base.js).
 * Dados em usuarios/{uid}/autovigia/dados → { v, json, atualizadoEm } (mesmo formato de antes),
 * onde json é o texto de { vehicle, maintenances, apagados }. Regras: ../firebase/firestore.rules. */
import { db, usuarioAtual, entrarGoogle, sair, mensagem } from '../firebase/nuvem-base.js';
import { doc, getDoc, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

export { usuarioAtual, entrarGoogle, sair, mensagem };
function ref(uid) { return doc(db, 'usuarios', uid, 'autovigia', 'dados'); }
/** Texto JSON guardado na nuvem, ou null se ainda não há nada. */
export async function baixar(uid) {
  const s = await getDoc(ref(uid));
  return s.exists() ? (s.data().json || null) : null;
}
export function gravar(uid, json) {
  return setDoc(ref(uid), { v: 1, json, atualizadoEm: serverTimestamp() });
}
