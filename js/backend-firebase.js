// Implementação Firebase (SDK modular, fixado em 10.12.2).
// A interface é a mesma do mock usado nos testes.
import { CONFIG } from './config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signInWithPopup, GoogleAuthProvider, signOut, sendEmailVerification, sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs,
  query, orderBy, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {
  getStorage, ref, uploadBytes, getDownloadURL, deleteObject
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';

const app = initializeApp(CONFIG.firebase);
const auth = getAuth(app);
auth.languageCode = 'pt';
const db = getFirestore(app);
const storage = getStorage(app);
const CLOUDINARY_CLOUD = 'zupgt8we', CLOUDINARY_PRESET = 'Academia';

// Converte Timestamps do Firestore em milissegundos (recursivo)
function plain(v) {
  if (v && typeof v === 'object') {
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (Array.isArray(v)) return v.map(plain);
    const o = {};
    for (const k of Object.keys(v)) o[k] = plain(v[k]);
    return o;
  }
  return v;
}
const snapToObj = d => ({ id: d.id, ...plain(d.data()) });

function mapUser(u) {
  if (!u) return null;
  const google = (u.providerData || []).some(p => p.providerId === 'google.com');
  return {
    uid: u.uid,
    email: u.email,
    emailVerified: !!u.emailVerified,
    isAdmin: !!(u.email && u.email.toLowerCase() === CONFIG.adminEmail.toLowerCase() && u.emailVerified && google)
  };
}

const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'ficheiro';

export const backend = {
  kind: 'firebase',

  // ── Autenticação ──────────────────────────────────────────
  onAuth(cb) { return onAuthStateChanged(auth, u => cb(mapUser(u))); },
  currentUser() { return mapUser(auth.currentUser); },
  async signUp(email, password) {
    const c = await createUserWithEmailAndPassword(auth, email, password);
    try { await sendEmailVerification(c.user); } catch (e) { /* reenviável depois */ }
    return mapUser(c.user);
  },
  async signIn(email, password) {
    const c = await signInWithEmailAndPassword(auth, email, password);
    return mapUser(c.user);
  },
  async signInGoogle() {
    const p = new GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    const c = await signInWithPopup(auth, p);
    return mapUser(c.user);
  },
  async signOut() { await signOut(auth); },
  async resetPassword(email) { await sendPasswordResetEmail(auth, email); },
  async resendVerification() {
    if (!auth.currentUser) throw new Error('sem sessão');
    await sendEmailVerification(auth.currentUser);
  },
  // Recarrega o utilizador e força novo token (depois de confirmar o email)
  async refreshUser() {
    if (!auth.currentUser) return null;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    return mapUser(auth.currentUser);
  },

  // ── Encarregado de educação ───────────────────────────────
  async getMyProfile() {
    const u = auth.currentUser; if (!u) return null;
    const s = await getDoc(doc(db, 'users', u.uid));
    return s.exists() ? { id: s.id, ...plain(s.data()) } : null;
  },
  async createRequest(p) {
    const u = auth.currentUser; if (!u) throw new Error('sem sessão');
    await setDoc(doc(db, 'users', u.uid), {
      nome: p.nome,
      email: u.email,
      telefone: p.telefone || '',
      perfil: p.perfil === 'treinador' ? 'treinador' : 'encarregado',
      filhos: p.filhos || [],
      estado: 'pendente',
      turmas: [],
      emailVerificado: false,
      consentimento: {
        versao: CONFIG.consentVersion,
        aceiteEm: serverTimestamp(),
        tratamentoDados: true,
        fotos: !!p.fotos
      },
      criadoEm: serverTimestamp()
    });
  },
  // Pré-inscrição pública (sem login): só dados mínimos do encarregado + idade do jovem.
  async createPreinscricao(p) {
    const ref = await addDoc(collection(db, 'preinscricoes'), {
      nome: p.nome,
      email: p.email,
      telefone: p.telefone,
      idade: p.idade,
      grupo: p.grupo,
      estado: 'novo',
      consentimento: { versao: CONFIG.consentVersion, aceiteEm: serverTimestamp(), tratamentoDados: true },
      criadoEm: serverTimestamp()
    });
    return ref.id;
  },
  async markEmailVerified() {
    const u = auth.currentUser; if (!u) return;
    await updateDoc(doc(db, 'users', u.uid), { emailVerificado: true });
  },
  async updateMyPhone(telefone) {
    const u = auth.currentUser; if (!u) return;
    await updateDoc(doc(db, 'users', u.uid), { telefone });
  },
  async getTurma(id) {
    const s = await getDoc(doc(db, 'turmas', id));
    return s.exists() ? snapToObj(s) : null;
  },
  async listConteudos(turmaId) {
    const q = query(collection(db, 'turmas', turmaId, 'conteudos'), orderBy('criadoEm', 'desc'));
    return (await getDocs(q)).docs.map(snapToObj);
  },
  async fileUrl(path) { if (/^https:\/\//.test(path)) return path; return getDownloadURL(ref(storage, path)); },

  // ── Administração ─────────────────────────────────────────
  async adminListUsers() {
    const q = query(collection(db, 'users'), orderBy('criadoEm', 'desc'));
    return (await getDocs(q)).docs.map(snapToObj);
  },
  async adminUpdateUser(uid, patch) { await updateDoc(doc(db, 'users', uid), patch); },
  async adminDeleteUser(uid) { await deleteDoc(doc(db, 'users', uid)); },
  async adminListPreinscricoes() {
    const q = query(collection(db, 'preinscricoes'), orderBy('criadoEm', 'desc'));
    return (await getDocs(q)).docs.map(snapToObj);
  },
  async adminUpdatePreinscricao(id, patch) { await updateDoc(doc(db, 'preinscricoes', id), patch); },
  async adminDeletePreinscricao(id) { await deleteDoc(doc(db, 'preinscricoes', id)); },
  async adminListTurmas() {
    return (await getDocs(collection(db, 'turmas'))).docs.map(snapToObj)
      .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt'));
  },
  async adminSaveTurma(id, data) { await setDoc(doc(db, 'turmas', id), data, { merge: true }); },
  async adminDeleteTurma(id) {
    const cs = await this.listConteudos(id);
    for (const c of cs) await this.adminDeleteConteudo(id, c.id, c.ficheiros || []);
    await deleteDoc(doc(db, 'turmas', id));
  },
  async adminSaveConteudo(turmaId, id, data) {
    const now = Date.now();
    if (id) {
      await updateDoc(doc(db, 'turmas', turmaId, 'conteudos', id), { ...data, atualizadoEm: now });
      return id;
    }
    const r = await addDoc(collection(db, 'turmas', turmaId, 'conteudos'), { ...data, criadoEm: now, atualizadoEm: now });
    return r.id;
  },
  // Importação de conteúdos com identificador fixo (voltar a importar atualiza, não duplica).
  async adminImportConteudo(turmaId, id, data) {
    await setDoc(doc(db, 'turmas', turmaId, 'conteudos', id), data, { merge: true });
    return id;
  },
  async adminDeleteConteudo(turmaId, id, ficheiros) {
    for (const f of (ficheiros || [])) { try { if (!/^https:\/\//.test(f.path)) await deleteObject(ref(storage, f.path)); } catch (e) { /* já não existe */ } }
    await deleteDoc(doc(db, 'turmas', turmaId, 'conteudos', id));
  },
  // Ficheiros vão para o Cloudinary (gratuito, sem cartão). Guarda-se o endereço https como "path".
  async adminUpload(turmaId, file) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('upload_preset', CLOUDINARY_PRESET);
    let r, j = null;
    try { r = await fetch('https://api.cloudinary.com/v1_1/' + CLOUDINARY_CLOUD + '/auto/upload', { method: 'POST', body: fd }); }
    catch (e) { throw new Error('Falha no envio: sem ligação à internet.'); }
    try { j = await r.json(); } catch (e) { /* sem corpo */ }
    if (!r.ok || !j || !j.secure_url) throw new Error('Falha no envio do ficheiro' + (j && j.error && j.error.message ? ': ' + j.error.message : '.'));
    return { path: j.secure_url, nome: file.name, tipo: file.type, tamanho: file.size };
  },
  async adminDeleteFile(path) { try { if (!/^https:\/\//.test(path)) await deleteObject(ref(storage, path)); } catch (e) { /* ignorar */ } }
};
