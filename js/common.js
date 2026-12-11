// Utilitários partilhados pelas páginas da área reservada e do admin.
export const TIPOS = {
  aviso: 'Avisos', metodo: 'Métodos', tecnica: 'Técnicas', regra: 'Regras',
  circuito: 'Mapas de circuitos', foto: 'Fotos', rgpd: 'Declarações RGPD', documento: 'Documentos'
};
export const ICONES = {
  aviso: '📢', metodo: '🧭', tecnica: '🎯', regra: '📘', circuito: '🗺️', foto: '📷', rgpd: '🔒', documento: '📄'
};

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return n;
}

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function fmtData(ms) {
  if (!ms) return '—';
  const d = new Date(ms);
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
export function fmtDataHora(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function fmtNasc(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}
export function idadeDe(iso, ref = new Date()) {
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return NaN;
  let a = ref.getFullYear() - y;
  if (ref.getMonth() + 1 < m || (ref.getMonth() + 1 === m && ref.getDate() < d)) a--;
  return a;
}
export const emailValido = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
export const slugId = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

// Traduz erros do Firebase para português claro
export function erroPT(e) {
  const c = (e && (e.code || e.message)) || '';
  const m = {
    'auth/email-already-in-use': 'Este email já tem conta. Usa "Entrar" (ou "Esqueci a palavra-passe").',
    'auth/invalid-email': 'O email não é válido.',
    'auth/weak-password': 'A palavra-passe é fraca. Usa pelo menos 8 caracteres.',
    'auth/invalid-credential': 'Email ou palavra-passe incorretos.',
    'auth/wrong-password': 'Email ou palavra-passe incorretos.',
    'auth/user-not-found': 'Email ou palavra-passe incorretos.',
    'auth/too-many-requests': 'Demasiadas tentativas. Espera uns minutos e tenta de novo.',
    'auth/network-request-failed': 'Sem ligação à internet. Verifica a rede e tenta de novo.',
    'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de terminar.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permite pop-ups para este site.',
    'auth/unauthorized-domain': 'Este domínio ainda não está autorizado no Firebase (ver guia, passo de domínios autorizados).',
    'permission-denied': 'Sem permissão para esta operação.',
    'storage/unauthorized': 'Sem permissão para este ficheiro.'
  };
  for (const k of Object.keys(m)) if (c.includes(k)) return m[k];
  return 'Ocorreu um erro inesperado. Tenta de novo; se persistir, contacta a Academia.';
}

export function toast(msg, tipo = 'ok') {
  let box = document.getElementById('toasts');
  if (!box) { box = el('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
  const t = el('div', { class: 'toast ' + tipo, role: 'status' }, msg);
  box.append(t);
  setTimeout(() => t.classList.add('out'), 4200);
  setTimeout(() => t.remove(), 4800);
}
