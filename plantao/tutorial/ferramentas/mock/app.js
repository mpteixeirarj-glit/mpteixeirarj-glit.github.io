export function initializeApp(cfg, name) { return { name: name || '[DEFAULT]', options: cfg }; }
export function getApps() { return []; }
export function getApp() { return { name: '[DEFAULT]' }; }
