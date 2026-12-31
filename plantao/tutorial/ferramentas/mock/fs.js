export function getFirestore() { return {}; }
export function doc(...p) { return { path: p.filter(x => typeof x === 'string').join('/') }; }
export function collection(...p) { return { path: p.filter(x => typeof x === 'string').join('/') }; }
export async function getDoc() { return { exists: () => false, data: () => undefined, id: 'x' }; }
export async function setDoc() {}
export async function getDocs() { return { docs: [], empty: true, size: 0, forEach() {} }; }
export function serverTimestamp() { return null; }
