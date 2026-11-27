/* Vigia Energy — desde a v2.14.0 a nuvem é o projeto ÚNICO da Família Vigia ("familia-vigia"),
 * configurado em /firebase/config.js e usado via /firebase/nuvem-base.js (login único com o HUB).
 * Este arquivo só diz ao auth.js que a nuvem está ligada (null = modo só local).
 * O projeto antigo ("vigia-energy") fica em nuvem-antiga.js, lido uma vez na migração. */
self.VE_FIREBASE_CONFIG = { apiKey: 'AIzaSyBgpVE0f7xxvj9PPjf2mHEDAEXZks53n7o', projectId: 'familia-vigia' };
