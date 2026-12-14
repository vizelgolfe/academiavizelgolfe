import { CONFIG } from './config.js';
import { getBackend } from './get-backend.js';
import { TIPOS, ICONES, el, $, $$, fmtData, fmtDataHora, fmtNasc, idadeDe, emailValido, erroPT, toast } from './common.js';

const app = $('#app');
const hdr = $('#hdr-actions');
let B = null, me = null, profile = null, busy = false, estadoDash = null;

init();

async function init() {
  try { B = await getBackend(); } catch (e) { B = null; }
  if (!B) return renderNaoConfigurado();
  B.onAuth(async u => { me = u; if (!busy) await route(); });
  window.addEventListener('hashchange', () => { if (!me && !busy) route(); });
}

function setApp(...nodes) { app.replaceChildren(...nodes.flat().filter(Boolean)); window.scrollTo({ top: 0 }); }
function setHeader() {
  const nodes = [];
  if (me) {
    nodes.push(el('span', { class: 'hdr-user' }, me.email));
    nodes.push(el('button', { class: 'btn onDark sm', onclick: async () => { history.replaceState(null, '', location.pathname); await B.signOut(); } }, 'Sair'));
  }
  hdr.replaceChildren(...nodes);
}

function renderNaoConfigurado() {
  setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '🛠️'),
    el('h1', {}, 'Área reservada em preparação'),
    el('p', { class: 'lead' }, 'Esta área abre com o arranque da Academia. Volta em breve ou contacta-nos.'),
    el('a', { class: 'btn', href: 'mailto:' + CONFIG.contactoPublico }, 'Contactar a Academia')));
}

// ── Roteamento por estado ─────────────────────────────────────
async function route() {
  setHeader();
  if (!me) { profile = null; return renderEntrada(location.hash === '#pedir' ? 'pedir' : 'entrar'); }
  if (me.isAdmin) return renderAdminAviso();
  if (!me.emailVerified) return renderVerificar();
  setApp(el('div', { class: 'spinner', role: 'status' }));
  try { profile = await B.getMyProfile(); }
  catch (e) { return renderErroGrave(e); }
  if (!profile) return renderPedido({ comConta: false });
  if (profile.emailVerificado !== true) { try { await B.markEmailVerified(); profile.emailVerificado = true; } catch (e) { /* não crítico */ } }
  switch (profile.estado) {
    case 'aprovado': return renderPainel();
    case 'recusado': return renderBloqueado('O pedido de acesso não foi aprovado.', 'Se achas que se trata de um engano, contacta a Academia.');
    case 'suspenso': return renderBloqueado('O acesso desta conta está suspenso.', 'Contacta a Academia para mais informações.');
    default: return renderPendente();
  }
}

function renderErroGrave(e) {
  setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '⚠️'), el('h1', {}, 'Não foi possível carregar'),
    el('p', { class: 'lead' }, erroPT(e)),
    el('button', { class: 'btn', onclick: route }, 'Tentar de novo')));
}

function renderAdminAviso() {
  setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '🛡️'), el('h1', {}, 'Sessão de administrador'),
    el('p', { class: 'lead' }, 'Estás com a conta de administração. O painel de gestão está noutra página.'),
    el('a', { class: 'btn', href: 'admin.html' }, 'Abrir painel de administração')));
}

// ── Entrada: entrar / pedir acesso ────────────────────────────
function renderEntrada(tab) {
  const tabs = el('div', { class: 'tabs', role: 'tablist' });
  const holder = el('div');
  const defs = CONFIG.pedidosAbertos ? [['entrar', 'Entrar'], ['pedir', 'Pedir acesso']] : [['entrar', 'Entrar']];
  if (!CONFIG.pedidosAbertos) tab = 'entrar';
  function show(t) {
    $$('.tab', tabs).forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)));
    holder.replaceChildren(t === 'entrar' ? formEntrar() : formPedirConta());
  }
  defs.forEach(([k, label]) => tabs.append(el('button', { class: 'tab', role: 'tab', 'data-t': k, onclick: () => show(k) }, label)));
  setApp(el('div', { class: 'narrow' },
    el('span', { class: 'eyebrow' }, 'Encarregados de educação e treinadores'),
    el('h1', {}, 'Área reservada'),
    el('p', { class: 'lead' }, 'Turmas, métodos, técnicas, regras, mapas de circuitos, fotos e documentos da Academia. O acesso é aprovado pela Academia.'),
    el('p', { class: 'muted', style: 'margin:-4px 0 12px' }, 'Equipa da administração? ', el('a', { href: 'admin.html' }, 'Entrar no painel de administração'), '.'),
    !CONFIG.pedidosAbertos ? nota('info', 'Os pedidos de acesso estão fechados de momento. Se já tens conta, entra abaixo; caso contrário contacta ', el('a', { href: 'mailto:' + CONFIG.contactoPublico }, CONFIG.contactoPublico), '.') : null,
    el('div', { class: 'card' }, tabs, holder)));
  show(tab);
}

function formEntrar() {
  const email = el('input', { id: 'l-email', type: 'email', autocomplete: 'username', required: true });
  const pass = el('input', { id: 'l-pass', type: 'password', autocomplete: 'current-password', required: true });
  const msg = el('div');
  const btn = el('button', { class: 'btn block', type: 'submit' }, 'Entrar');
  const f = el('form', { novalidate: true },
    el('div', { class: 'field' }, el('label', { for: 'l-email' }, 'Email'), email),
    el('div', { class: 'field' }, el('label', { for: 'l-pass' }, 'Palavra-passe'), pass),
    msg, btn,
    el('p', { class: 'muted center', style: 'margin-top:14px' },
      el('a', { href: '#', onclick: async ev => {
        ev.preventDefault();
        if (!emailValido(email.value.trim())) { msg.replaceChildren(nota('warn', 'Escreve primeiro o teu email no campo acima.')); return; }
        try { await B.resetPassword(email.value.trim()); } catch (e) { /* resposta genérica de propósito */ }
        msg.replaceChildren(nota('info', 'Se existir uma conta com este email, enviámos uma ligação para criares nova palavra-passe.'));
      } }, 'Esqueci a palavra-passe')));
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    msg.replaceChildren();
    if (!emailValido(email.value.trim()) || !pass.value) { msg.replaceChildren(nota('warn', 'Preenche o email e a palavra-passe.')); return; }
    btn.disabled = true; btn.textContent = 'A entrar…';
    try { await B.signIn(email.value.trim(), pass.value); }
    catch (e) { msg.replaceChildren(nota('warn', erroPT(e))); btn.disabled = false; btn.textContent = 'Entrar'; }
  });
  return f;
}

function nota(tipo, ...c) { return el('div', { class: 'note ' + tipo, role: tipo === 'warn' ? 'alert' : null }, ...c); }

function formPedirConta() { return construirPedido({ comConta: true }); }

// Pedido de acesso (com criação de conta, ou só completar perfil se já há sessão)
function renderPedido({ comConta }) {
  setApp(el('div', { class: 'narrow' },
    el('span', { class: 'eyebrow' }, 'Quase lá'),
    el('h1', {}, 'Completar pedido de acesso'),
    el('p', { class: 'lead' }, 'A tua conta já existe, falta indicar quem és e os teus dados para a Academia aprovar o acesso.'),
    el('div', { class: 'card' }, construirPedido({ comConta }))));
}

function construirPedido({ comConta }) {
  const nome = el('input', { id: 'p-nome', type: 'text', autocomplete: 'name', maxlength: 120 });
  const email = el('input', { id: 'p-email', type: 'email', autocomplete: 'email', value: me ? me.email : '', readonly: !!me });
  const tel = el('input', { id: 'p-tel', type: 'tel', autocomplete: 'tel', placeholder: '9xx xxx xxx', maxlength: 30 });
  const pass = el('input', { id: 'p-pass', type: 'password', autocomplete: 'new-password', minlength: 8 });
  const pass2 = el('input', { id: 'p-pass2', type: 'password', autocomplete: 'new-password' });
  const filhosBox = el('div');
  const msg = el('div');
  let perfil = 'encarregado';
  const rEnc = el('input', { type: 'radio', name: 'perfil', value: 'encarregado', checked: true });
  const rTre = el('input', { type: 'radio', name: 'perfil', value: 'treinador' });
  const cTr = el('input', { type: 'checkbox', id: 'c-tr' });
  const cConsent = el('input', { type: 'checkbox', id: 'c-dados' });
  const cEnc = el('input', { type: 'checkbox', id: 'c-enc' });
  const cFotos = el('input', { type: 'checkbox', id: 'c-fotos' });
  const btn = el('button', { class: 'btn block', type: 'submit' }, comConta ? 'Criar conta e pedir acesso' : 'Enviar pedido de acesso');

  function addFilho() {
    if ($$('.child', filhosBox).length >= CONFIG.maxFilhos) return;
    const idx = $$('.child', filhosBox).length + 1;
    const n = el('input', { type: 'text', 'data-f': 'nome', maxlength: 120, autocomplete: 'off' });
    const d = el('input', { type: 'date', 'data-f': 'nasc' });
    const box = el('div', { class: 'child' },
      el('div', { class: 'child-head' }, el('strong', {}, 'Educando ' + idx),
        el('button', { type: 'button', class: 'btn danger sm', onclick: () => { box.remove(); renumerar(); } }, 'Remover')),
      el('div', { class: 'row2' },
        el('div', { class: 'field' }, el('label', {}, 'Nome completo'), n),
        el('div', { class: 'field' }, el('label', {}, 'Data de nascimento'), d)));
    filhosBox.append(box);
  }
  function renumerar() { $$('.child', filhosBox).forEach((c, i) => c.querySelector('strong').textContent = 'Educando ' + (i + 1)); }
  // O educando é opcional: pode indicar-se já ou mais tarde, em contacto com a Academia.
  const blocoEnc = el('div', {},
    el('h3', { style: 'margin-top:10px' }, 'Educando(s) (opcional)'),
    el('p', { class: 'muted', style: 'margin:0 0 8px' }, 'Se já tens um educando a inscrever, indica-o aqui. Se não, deixa em branco: a Academia associa-o mais tarde.'),
    filhosBox,
    el('button', { type: 'button', class: 'btn ghost sm', onclick: addFilho }, '+ Adicionar educando'));
  const lblEnc = el('label', { class: 'check' }, cEnc, el('span', {}, 'Declaro que sou o encarregado de educação do(s) menor(es) indicado(s) e que os dados prestados são verdadeiros.'));
  const lblTr = el('label', { class: 'check hidden' }, cTr, el('span', {}, 'Declaro que sou treinador ou monitor da Academia Vizelgolfe e que os dados prestados são verdadeiros.'));
  const lblFotos = el('label', { class: 'check' }, cFotos, el('span', {}, el('em', {}, '(Opcional)'), ' Autorizo que o meu educando apareça em fotografias e vídeos da Academia partilhados nesta área reservada. Posso retirar esta autorização a qualquer momento.'));
  const nomeLbl = el('label', { for: 'p-nome' }, 'Nome do encarregado de educação');
  function mudarPerfil(v) {
    perfil = v; const tr = v === 'treinador';
    blocoEnc.classList.toggle('hidden', tr); lblEnc.classList.toggle('hidden', tr); lblFotos.classList.toggle('hidden', tr); lblTr.classList.toggle('hidden', !tr);
    nomeLbl.textContent = tr ? 'O teu nome completo' : 'Nome do encarregado de educação';
  }
  rEnc.addEventListener('change', () => mudarPerfil('encarregado')); rTre.addEventListener('change', () => mudarPerfil('treinador'));

  const f = el('form', { novalidate: true },
    el('h3', { style: 'margin-top:0' }, 'Quem és?'),
    el('div', { class: 'row2' },
      el('label', { class: 'check' }, rEnc, el('span', {}, el('strong', {}, 'Encarregado de educação'))),
      el('label', { class: 'check' }, rTre, el('span', {}, el('strong', {}, 'Treinador / monitor')))),
    el('div', { class: 'field' }, nomeLbl, nome),
    el('div', { class: 'row2' },
      el('div', { class: 'field' }, el('label', { for: 'p-email' }, 'Email'), email),
      el('div', { class: 'field' }, el('label', { for: 'p-tel' }, 'Telemóvel'), tel)),
    comConta ? el('div', { class: 'row2' },
      el('div', { class: 'field' }, el('label', { for: 'p-pass' }, 'Palavra-passe'), pass, el('span', { class: 'hint' }, 'Mínimo 8 caracteres.')),
      el('div', { class: 'field' }, el('label', { for: 'p-pass2' }, 'Repetir palavra-passe'), pass2)) : null,
    blocoEnc,
    el('h3', { style: 'margin-top:22px' }, 'Consentimentos'),
    lblEnc, lblTr,
    el('label', { class: 'check' }, cConsent, el('span', {}, 'Li a ', el('a', { href: 'privacidade.html', target: '_blank', rel: 'noopener' }, 'Política de Privacidade'), ' e consinto no tratamento dos dados pessoais meus e do(s) meu(s) educando(s) para efeitos de inscrição e funcionamento da Academia.')),
    lblFotos,
    msg, btn,
    el('p', { class: 'muted', style: 'margin-top:12px' }, 'Depois de enviares o pedido, a Academia analisa-o e aprova o acesso.'));

  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    msg.replaceChildren();
    const erro = validar();
    if (erro) { msg.replaceChildren(nota('warn', erro)); msg.scrollIntoView({ block: 'center' }); return; }
    const dados = {
      nome: nome.value.trim().replace(/\s+/g, ' '),
      telefone: tel.value.trim(),
      perfil,
      filhos: perfil === 'treinador' ? [] : $$('.child', filhosBox).map(c => ({
        nome: $('[data-f=nome]', c).value.trim().replace(/\s+/g, ' '),
        nascimento: $('[data-f=nasc]', c).value
      })),
      fotos: perfil === 'treinador' ? false : cFotos.checked
    };
    btn.disabled = true; btn.textContent = 'A enviar…';
    busy = true;
    try {
      if (comConta) await B.signUp(email.value.trim(), pass.value);
      await B.createRequest(dados);
      toast('Pedido enviado. Confirma agora o teu email.');
    } catch (e) {
      msg.replaceChildren(nota('warn', erroPT(e)));
      toast(erroPT(e), 'err');
      btn.disabled = false; btn.textContent = comConta ? 'Criar conta e pedir acesso' : 'Enviar pedido de acesso';
    } finally {
      busy = false;
      if (B.currentUser && B.currentUser()) { me = B.currentUser(); await route(); }
    }
  });

  function validar() {
    if (nome.value.trim().length < 3) return perfil === 'treinador' ? 'Indica o teu nome completo.' : 'Indica o nome completo do encarregado de educação.';
    if (!emailValido(email.value.trim())) return 'O email não é válido.';
    if (tel.value.replace(/\D/g, '').length < 9) return 'Indica um número de telemóvel válido (pelo menos 9 dígitos).';
    if (comConta) {
      if (pass.value.length < 8) return 'A palavra-passe tem de ter pelo menos 8 caracteres.';
      if (pass.value !== pass2.value) return 'As palavras-passe não coincidem.';
    }
    const kids = perfil === 'treinador' ? [] : $$('.child', filhosBox);
    for (let i = 0; i < kids.length; i++) {
      const n = $('[data-f=nome]', kids[i]).value.trim();
      const d = $('[data-f=nasc]', kids[i]).value;
      if (n.length < 3) return `Educando ${i + 1}: indica o nome completo.`;
      if (!d) return `Educando ${i + 1}: indica a data de nascimento.`;
      const idade = idadeDe(d);
      if (!(idade >= 0)) return `Educando ${i + 1}: data de nascimento inválida.`;
      if (idade < CONFIG.idadeMin || idade > CONFIG.idadeMax) return `Educando ${i + 1}: a Academia é para idades entre 7 e 16 anos (idade indicada: ${idade}).`;
    }
    if (perfil === 'treinador' && !cTr.checked) return 'Tens de declarar que és treinador ou monitor da Academia.';
    if (perfil === 'encarregado' && kids.length && !cEnc.checked) return 'Tens de declarar que és o encarregado de educação.';
    if (!cConsent.checked) return 'Para continuar é necessário consentir no tratamento dos dados (Política de Privacidade).';
    return '';
  }
  return f;
}

// ── Verificação de email ──────────────────────────────────────
function renderVerificar() {
  const msg = el('div');
  setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '✉️'),
    el('h1', {}, 'Confirma o teu email'),
    el('p', { class: 'lead' }, 'Enviámos uma ligação de confirmação para ', el('strong', {}, me.email), '. Abre o email, clica na ligação e volta aqui. Vê também a pasta de spam.'),
    msg,
    el('div', { style: 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap' },
      el('button', { class: 'btn', onclick: async ev => {
        ev.target.disabled = true;
        try { const u = await B.refreshUser(); me = u; } catch (e) { /* ignorar */ }
        if (me && !me.emailVerified) { msg.replaceChildren(nota('warn', 'Ainda não detetámos a confirmação. Clica na ligação do email e tenta de novo.')); ev.target.disabled = false; return; }
        await route();
      } }, 'Já confirmei'),
      el('button', { class: 'btn ghost', onclick: async () => {
        try { await B.resendVerification(); msg.replaceChildren(nota('ok', 'Email reenviado.')); }
        catch (e) { msg.replaceChildren(nota('warn', erroPT(e))); }
      } }, 'Reenviar email'))));
}

function renderPendente() {
  setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '⏳'),
    el('h1', {}, 'Pedido a aguardar aprovação'),
    el('p', { class: 'lead' }, 'Recebemos o teu pedido, ', el('strong', {}, profile.nome), '. A Academia vai analisá-lo e dar-te acesso.'),
    nota('info', 'Quando o acesso for aprovado, basta voltares a entrar nesta página. Podemos também contactar-te por email.'),
    el('div', { style: 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px' },
      el('button', { class: 'btn', onclick: route }, 'Verificar estado'),
      el('a', { class: 'btn ghost', href: 'mailto:' + CONFIG.contactoPublico }, 'Contactar a Academia'))));
}

function renderBloqueado(t, s) {
  setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '🔒'), el('h1', {}, t), el('p', { class: 'lead' }, s),
    el('a', { class: 'btn', href: 'mailto:' + CONFIG.contactoPublico }, 'Contactar a Academia')));
}

// ── Painel do encarregado de educação ─────────────────────────
async function renderPainel() {
  const ids = [...new Set(['geral', ...(Array.isArray(profile.turmas) ? profile.turmas : [])])];
  setApp(el('div', { class: 'spinner', role: 'status' }));
  const turmas = [];
  for (const id of ids) {
    try { const t = await B.getTurma(id); if (t) turmas.push(t); } catch (e) { /* sem acesso/inexistente */ }
  }
  estadoDash = { turmas, turma: (turmas.find(t => t.id !== 'geral') || turmas[0] || {}).id, tipo: 'todos' };
  desenharPainel();
}

function desenharPainel() {
  const s = estadoDash;
  const kids = (profile.filhos || []).map(f => el('span', { class: 'chip' }, '⛳ ' + f.nome + (f.nascimento ? ' · ' + fmtNasc(f.nascimento) : '')));
  const cab = el('div', { class: 'welcome' },
    el('span', { class: 'eyebrow' }, 'Área reservada'),
    el('h1', {}, 'Olá, ' + (profile.nome || '').split(' ')[0]),
    el('p', {}, profile.perfil === 'treinador' ? 'Conteúdos da Academia para as tuas turmas.' : 'Conteúdos da Academia para o(s) teu(s) educando(s).'),
    profile.perfil === 'treinador' ? el('div', { class: 'kids' }, el('span', { class: 'chip' }, '🧑‍🏫 Treinador')) : el('div', { class: 'kids' }, kids));

  if (!s.turmas.length) {
    setApp(cab, el('div', { class: 'empty' }, 'Ainda não há turmas disponíveis para a tua conta. A Academia irá associar-te às turmas certas.'), blocoDados());
    return;
  }
  const turma = s.turmas.find(t => t.id === s.turma) || s.turmas[0];
  const pills = el('div', { class: 'pills', role: 'group', 'aria-label': 'Turmas' },
    s.turmas.map(t => el('button', { class: 'pill', 'aria-pressed': String(t.id === turma.id), onclick: () => { s.turma = t.id; s.tipo = 'todos'; desenharPainel(); } }, t.id === 'geral' ? 'Geral' : (t.nome || t.id))));
  const info = el('div', { class: 'turma-info' },
    turma.escalao ? el('span', {}, '🏷️ ' + turma.escalao) : null,
    turma.horario ? el('span', {}, '🕒 ' + turma.horario) : null,
    turma.local ? el('span', {}, '📍 ' + turma.local) : null,
    turma.treinador ? el('span', {}, '🧑‍🏫 ' + turma.treinador) : null);
  const descr = turma.descricao ? el('p', { class: 'lead' }, turma.descricao) : null;
  const lista = el('div', { class: 'spinner', role: 'status' });
  const filtros = el('div', { class: 'pills', role: 'group', 'aria-label': 'Tipo de conteúdo' });
  setApp(cab, el('div', { class: 'card' }, pills, descr, info, filtros, lista), blocoDados());

  B.listConteudos(turma.id).then(conts => {
    const tiposPresentes = Object.keys(TIPOS).filter(t => conts.some(c => c.tipo === t));
    const mk = (k, label) => el('button', { class: 'pill type', 'aria-pressed': String(s.tipo === k), onclick: () => { s.tipo = k; desenharPainel(); } }, label);
    filtros.replaceChildren(mk('todos', 'Tudo (' + conts.length + ')'), ...tiposPresentes.map(t => mk(t, ICONES[t] + ' ' + TIPOS[t])));
    const vis = conts.filter(c => s.tipo === 'todos' || c.tipo === s.tipo);
    if (!vis.length) { lista.replaceWith(el('div', { class: 'empty' }, 'Ainda não há conteúdos nesta secção.')); return; }
    lista.replaceWith(el('div', { class: 'grid' }, vis.map(cartaoConteudo)));
  }).catch(e => lista.replaceWith(nota('warn', erroPT(e))));
}

function cartaoConteudo(c) {
  const imgs = (c.ficheiros || []).filter(f => (f.tipo || '').startsWith('image/'));
  const outros = (c.ficheiros || []).filter(f => !(f.tipo || '').startsWith('image/'));
  const thumbs = imgs.length ? el('div', { class: 'thumbs' }) : null;
  imgs.forEach(f => {
    const img = el('img', { alt: f.nome || 'Fotografia', loading: 'lazy' });
    const b = el('button', { type: 'button', 'aria-label': 'Ampliar ' + (f.nome || 'fotografia') }, img);
    thumbs.append(b);
    B.fileUrl(f.path).then(u => { img.src = u; b.onclick = () => lightbox(u, f.nome); }).catch(() => b.remove());
  });
  const files = outros.length ? el('div', { class: 'files' }) : null;
  outros.forEach(f => {
    const a = el('a', { class: 'filebtn', href: '#', target: '_blank', rel: 'noopener noreferrer' }, '📎 ' + (f.nome || 'Ficheiro'));
    files.append(a);
    B.fileUrl(f.path).then(u => { a.href = u; }).catch(() => a.remove());
  });
  return el('article', { class: 'cont' },
    el('div', { class: 'tipo' }, (ICONES[c.tipo] || '') + ' ' + (TIPOS[c.tipo] || 'Conteúdo')),
    el('h3', {}, c.titulo || '(sem título)'),
    c.texto ? el('div', { class: 'txt' }, c.texto) : null,
    thumbs, files,
    el('div', { class: 'data' }, 'Publicado em ' + fmtData(c.criadoEm)));
}

function lightbox(url, nome) {
  const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const box = el('div', { class: 'lightbox', role: 'dialog', 'aria-label': nome || 'Fotografia', onclick: close },
    el('button', { 'aria-label': 'Fechar', onclick: close }, '×'), el('img', { src: url, alt: nome || 'Fotografia' }));
  document.addEventListener('keydown', onKey);
  document.body.append(box);
}

function blocoDados() {
  const c = profile.consentimento || {};
  const mail = 'mailto:' + CONFIG.contactoPublico + '?subject=' + encodeURIComponent('Pedido RGPD – ' + (profile.nome || '')) +
    '&body=' + encodeURIComponent('Olá,\n\nPretendo exercer o direito de: (acesso / retificação / eliminação / retirar autorização de imagens).\n\nEmail da conta: ' + (me ? me.email : '') + '\n');
  return el('div', { class: 'card', style: 'margin-top:18px' },
    el('h2', {}, 'Os meus dados'),
    el('p', { class: 'muted' }, 'Consentimento registado em ' + fmtDataHora(c.aceiteEm) + ' (versão ' + (c.versao || '—') + '). Fotografias: ' + (c.fotos ? 'autorizadas' : 'não autorizadas') + '.'),
    el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;margin-top:10px' },
      el('a', { class: 'btn ghost sm', href: 'privacidade.html', target: '_blank', rel: 'noopener' }, 'Política de Privacidade'),
      el('a', { class: 'btn ghost sm', href: mail }, 'Exercer direitos RGPD')));
}
