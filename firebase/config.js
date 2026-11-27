/* Família Vigia — configuração do projeto Firebase ÚNICO ("familia-vigia"), usado pelos três apps
 * a partir da Fase 3. Não é segredo: quem protege os dados são as regras (firebase/firestore.rules)
 * e a restrição da chave por domínio (ver firebase/LEIA-ME.md).
 * Analytics NÃO é carregado de propósito (dados financeiros/pessoais; sem rastreamento). */
export const firebaseConfig = {
  apiKey: 'AIzaSyBgpVE0f7xxvj9PPjf2mHEDAEXZks53n7o',
  authDomain: 'familia-vigia.firebaseapp.com',
  projectId: 'familia-vigia',
  storageBucket: 'familia-vigia.firebasestorage.app',
  messagingSenderId: '1027552396580',
  appId: '1:1027552396580:web:331c6d52a15c067f5c1fb1'
};
/* Nome do app no SDK: o MESMO nos três apps e no HUB. A sessão de login fica guardada
 * por (apiKey + nome); nome igual = login único. Não trocar depois de publicado. */
export const NOME_APP = 'familia-vigia';
