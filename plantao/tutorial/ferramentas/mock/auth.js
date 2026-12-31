const U = { uid: 'mockuid1', email: 'teste@exemplo.com', displayName: 'Teste', emailVerified: true, providerData: [{ providerId: 'google.com' }], getIdToken: async () => 'x' };
const cbs = [];
function cur() { return sessionStorage.getItem('mock_user') ? U : null; }
let KEY = null;
const auth = { get currentUser() { return cur(); }, setPersistence: async () => {} };
function pegaApp(app) { if (app && app.options && app.options.apiKey) KEY = 'firebase:authUser:' + app.options.apiKey + ':' + app.name; }
export function getAuth(app) { pegaApp(app); return auth; }
export function initializeAuth(app) { pegaApp(app); return auth; }
export const browserSessionPersistence = {}; export const browserLocalPersistence = {}; export const browserPopupRedirectResolver = {};
export function onAuthStateChanged(a, cb) { cbs.push(cb); setTimeout(() => cb(cur()), 30); return () => {}; }
export class GoogleAuthProvider { setCustomParameters() {} addScope() {} }
function login() { sessionStorage.setItem('mock_user', '1'); if (KEY) sessionStorage.setItem(KEY, JSON.stringify({ uid: U.uid, email: U.email })); cbs.forEach(cb => setTimeout(() => cb(U), 10)); return { user: U }; }
export async function signInWithPopup() { return login(); }
export async function signInWithRedirect() { login(); }
export async function getRedirectResult() { return null; }
export async function signInWithEmailAndPassword() { return login(); }
export async function createUserWithEmailAndPassword() { return login(); }
export async function sendPasswordResetEmail() {}
export async function signOut() { sessionStorage.removeItem('mock_user'); cbs.forEach(cb => setTimeout(() => cb(null), 10)); }
