// Escolhe o backend: o dos testes (window.__BACKEND__) ou o Firebase real.
import { firebaseConfigurado } from './config.js';
export async function getBackend() {
  if (window.__BACKEND__) return window.__BACKEND__;
  if (!firebaseConfigurado()) return null;
  const m = await import('./backend-firebase.js');
  return m.backend;
}
