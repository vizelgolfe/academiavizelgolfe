import { CONFIG } from './config.js';
import { getBackend } from './get-backend.js';
import { TIPOS, ICONES, el, $, $$, fmtData, fmtDataHora, fmtNasc, idadeDe, slugId, erroPT, toast } from './common.js';

const app = $('#app');
const hdr = $('#hdr-actions');
let B = null, me = null;
let users = [], turmas = [], pre = [];
let filtroPre = 'ativas';
let filtroGrupo = '';
let turmaAberta = null;
let tab = 'pedidos';
let ultimoAprovado = null;
let filtroFam = 'aprovado';
let turmaConteudos = 'geral';
const MAX_BYTES = 10 * 1024 * 1024;

init();

async function init() {
  try { B = await getBackend(); } catch (e) { B = null; }
  if (!B) return setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '🛠️'), el('h1', {}, 'Ainda não configurado'),
    el('p', { class: 'lead' }, 'Preenche o ficheiro js/config.js com os dados do projeto Firebase (ver guia de instalação).')));
  B.onAuth(async u => { me = u; await route(); });
}

function setApp(...n) { app.replaceChildren(...n.flat().filter(Boolean)); }
const nota = (t, ...c) => el('div', { class: 'note ' + t, role: t === 'warn' ? 'alert' : null }, ...c);

async function route() {
  hdr.replaceChildren(...(me ? [el('span', { class: 'hdr-user' }, me.email), el('button', { class: 'btn onDark sm', onclick: () => B.signOut() }, 'Sair')] : []));
  if (!me) return renderLogin();
  if (!me.isAdmin) return setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '⛔'), el('h1', {}, 'Sem permissão'),
    el('p', { class: 'lead' }, 'Esta conta (' + me.email + ') não é a de administração. Sai e entra com a conta ' + CONFIG.adminEmail + '.'),
    el('button', { class: 'btn', onclick: () => B.signOut() }, 'Sair')));
  setApp(el('div', { class: 'spinner', role: 'status' }));
  try { await carregar(); } catch (e) { return setApp(nota('warn', 'Erro ao carregar: ' + erroPT(e) + ' Verifica as regras de segurança do Firebase (guia, passo 8).')); }
  desenhar();
}

function renderLogin() {
  const msg = el('div');
  const btn = el('button', { class: 'btn btn-google block', onclick: async () => {
    msg.replaceChildren(); btn.disabled = true;
    try { await B.signInGoogle(); } catch (e) { msg.replaceChildren(nota('warn', erroPT(e))); btn.disabled = false; }
  } }, 'Continuar com Google');
  setApp(el('div', { class: 'card narrow center' },
    el('div', { class: 'big-icon' }, '🛡️'), el('h1', {}, 'Administração'),
    el('p', { class: 'lead' }, 'Entra com a conta de gestão da Academia (', el('strong', {}, CONFIG.adminEmail), ').'),
    msg, btn));
}

async function carregar() {
  [users, turmas, pre] = await Promise.all([B.adminListUsers(), B.adminListTurmas(), B.adminListPreinscricoes()]);
}
async function recarregar(manterScroll = true) {
  const y = window.scrollY;
  try { await carregar(); } catch (e) { toast(erroPT(e), 'err'); }
  desenhar();
  if (manterScroll) window.scrollTo({ top: y });
}

const pendentes = () => users.filter(u => u.estado === 'pendente');

function desenhar() {
  const tabs = el('div', { class: 'tabs', role: 'tablist' });
  const defs = [['pedidos', 'Pedidos', pendentes().length], ['preinsc', 'Pré-inscrições', pre.filter(p => p.estado === 'novo').length], ['familias', 'Famílias', 0], ['turmas', 'Turmas', 0], ['conteudos', 'Conteúdos', 0]];
  defs.forEach(([k, l, n]) => tabs.append(el('button', { class: 'tab', role: 'tab', 'aria-selected': String(tab === k), onclick: () => { tab = k; turmaAberta = null; desenhar(); } },
    l, n ? el('span', { class: 'badge' }, String(n)) : null)));
  const corpo = tab === 'pedidos' ? vPedidos() : tab === 'preinsc' ? vPreinsc() : tab === 'familias' ? vFamilias() : tab === 'turmas' ? vTurmas() : vConteudos();
  setApp(el('h1', {}, 'Painel de administração'), tabs, corpo);
}

// ── Pedidos ───────────────────────────────────────────────────
function turmasEscolhiveis() { return turmas.filter(t => t.id !== 'geral'); }

function vPedidos() {
  const box = el('div');
  if (ultimoAprovado) {
    const u = ultimoAprovado;
    const subj = encodeURIComponent('Academia Vizelgolfe – acesso aprovado');
    const body = encodeURIComponent('Olá ' + u.nome + ',\n\nO seu acesso à área reservada da Academia Vizelgolfe foi aprovado.\nEntre em https://academiavizelgolfe.org/area-reservada.html com o email e a palavra-passe que escolheu.\n\nCom os melhores cumprimentos,\nAcademia Vizelgolfe');
    box.append(nota('ok', el('strong', {}, 'Acesso aprovado: ' + u.nome + '. '),
      el('a', { href: 'mailto:' + u.email + '?subject=' + subj + '&body=' + body }, 'Enviar email de aviso'), ' · ',
      el('a', { href: '#', onclick: e => { e.preventDefault(); ultimoAprovado = null; desenhar(); } }, 'fechar')));
  }
  if (!turmasEscolhiveis().length) box.append(nota('warn', el('strong', {}, 'Ainda não há turmas. '), 'Cria primeiro uma turma no separador "Turmas" para poderes aprovar pedidos.'));
  const lst = pendentes();
  if (!lst.length) { box.append(el('div', { class: 'empty' }, 'Sem pedidos pendentes.')); return box; }
  const list = el('div', { class: 'list' });
  lst.forEach(u => list.append(cartaoPedido(u)));
  box.append(list);
  return box;
}

const GRUPO_TURMA = { I: 'grupo-i-descoberta', II: 'grupo-ii-iniciacao', III: 'grupo-iii-desenvolvimento', IV: 'grupo-iv-performance' };
const grupoPorIdade = i => isNaN(i) ? null : i <= 9 ? 'I' : i <= 12 ? 'II' : i <= 14 ? 'III' : 'IV';
const mesmoEmail = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

function cartaoPedido(u) {
  const preDele = pre.filter(p => mesmoEmail(p.email, u.email) && p.estado !== 'arquivado');
  const sugeridas = new Set();
  preDele.forEach(p => { if (GRUPO_TURMA[p.grupo]) sugeridas.add(GRUPO_TURMA[p.grupo]); });
  (u.filhos || []).forEach(f => { const g = grupoPorIdade(idadeDe(f.nascimento)); if (g) sugeridas.add(GRUPO_TURMA[g]); });
  const checks = el('div', { class: 'checks' }, turmasEscolhiveis().map(t =>
    el('label', {}, el('input', { type: 'checkbox', value: t.id, checked: sugeridas.has(t.id) }), t.nome || t.id)));
  const filhos = (u.filhos || []).map(f => {
    const i = idadeDe(f.nascimento);
    return el('div', {}, '⛳ ', el('strong', {}, f.nome), ' · ' + fmtNasc(f.nascimento) + (isNaN(i) ? '' : ' (' + i + ' anos)'));
  });
  const c = u.consentimento || {};
  const btnOk = el('button', { class: 'btn sm', onclick: async () => {
    const sel = $$('input:checked', checks).map(i => i.value);
    if (!sel.length && !confirm('Não escolheste nenhuma turma: só vai ver a turma Geral. Continuar?')) return;
    if (!u.emailVerificado && !confirm('Este email ainda não foi confirmado pelo encarregado. Aprovar mesmo assim? (Só terá acesso depois de confirmar o email.)')) return;
    btnOk.disabled = true;
    try {
      await B.adminUpdateUser(u.id, { estado: 'aprovado', turmas: sel, aprovadoEm: Date.now() });
      ultimoAprovado = { nome: u.nome, email: u.email };
      toast('Pedido aprovado.');
      await recarregar(false);
    } catch (e) { toast(erroPT(e), 'err'); btnOk.disabled = false; }
  } }, 'Aprovar');
  const btnNo = el('button', { class: 'btn danger sm', onclick: async () => {
    if (!confirm('Recusar o pedido de ' + u.nome + '?')) return;
    try { await B.adminUpdateUser(u.id, { estado: 'recusado' }); toast('Pedido recusado.'); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
  } }, 'Recusar');
  return el('div', { class: 'item' },
    el('div', {},
      el('h3', {}, u.nome, el('span', { class: 'tag ' + (u.perfil === 'treinador' ? 'warn' : 'info'), style: 'margin-left:8px' }, u.perfil === 'treinador' ? 'Treinador' : 'Encarregado de educação')),
      el('div', { class: 'meta' }, u.email + ' · ' + (u.telefone || 'sem telemóvel') + ' · pedido em ' + fmtDataHora(u.criadoEm)),
      el('div', { style: 'margin:8px 0' },
        el('span', { class: 'tag ' + (u.emailVerificado ? 'ok' : 'warn') }, u.emailVerificado ? 'Email confirmado' : 'Email por confirmar'),
        el('span', { class: 'tag ' + (c.fotos ? 'ok' : 'info') }, c.fotos ? 'Fotos autorizadas' : 'Fotos NÃO autorizadas'),
        el('span', { class: 'tag info' }, 'Consentimento v' + (c.versao || '—') + ' · ' + fmtData(c.aceiteEm))),
      el('div', {}, filhos),
      preDele.length ? el('div', { style: 'margin:8px 0' }, preDele.map(p => el('span', { class: 'tag ok', style: 'margin-right:6px' },
        'Pré-inscrição VG-' + (String(p.id) + 'XXXXXX').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() + ' · ' + p.idade + ' anos · ' + (GRUPOS_NOME[p.grupo] || p.grupo)))) : null,
      el('div', { class: 'lbl', style: 'margin-top:12px' }, 'Atribuir à(s) turma(s)' + (sugeridas.size ? ' (já sugerida pela idade — confirma)' : '')),
      checks),
    el('div', { class: 'acts' }, btnOk, btnNo));
}

// ── Pré-inscrições (formulário público do site) ───────────────
const ESTADOS_PRE = { novo: 'Nova', contactado: 'Contactada', confirmado: 'Confirmada', arquivado: 'Arquivada' };
const GRUPOS_NOME = { I: 'Grupo I — Descoberta (7–9)', II: 'Grupo II — Iniciação (10–12)', III: 'Grupo III — Desenvolvimento (13–14)', IV: 'Grupo IV — Performance (15–16)' };

function vPreinsc() {
  const box = el('div');
  box.append(nota('info', el('strong', {}, 'Pré-inscrições vindas do site. '),
    'Só têm o nome do encarregado, email, telemóvel e a idade do jovem. A vaga só fica confirmada depois de falares com a família e de estarem cumpridas as condições da Academia (credenciação da equipa técnica e validações institucionais).'));
  const filtros = el('div', { class: 'pills' });
  [['ativas', 'Por tratar'], ['todas', 'Todas'], ['arquivado', 'Arquivadas']].forEach(([k, l]) =>
    filtros.append(el('button', { class: 'pill', 'aria-pressed': String(filtroPre === k), onclick: () => { filtroPre = k; desenhar(); } }, l)));
  const ativas = pre.filter(p => p.estado !== 'arquivado');
  const gf = el('div', { class: 'pills' });
  [['', 'Todos os grupos (' + ativas.length + ')']].concat(['I', 'II', 'III', 'IV'].map(g => [g, 'Grupo ' + g + ' (' + ativas.filter(p => p.grupo === g).length + ')'])).forEach(([k, l]) =>
    gf.append(el('button', { class: 'pill', 'aria-pressed': String(filtroGrupo === k), onclick: () => { filtroGrupo = k; desenhar(); } }, l)));
  box.append(gf);
  const exp = el('button', { class: 'btn ghost sm', onclick: exportarPreinsc }, 'Exportar CSV');
  box.append(el('div', { class: 'toolbar' }, filtros, exp));
  let lst = pre;
  if (filtroPre === 'ativas') lst = pre.filter(p => p.estado === 'novo' || p.estado === 'contactado');
  else if (filtroPre === 'arquivado') lst = pre.filter(p => p.estado === 'arquivado');
  if (filtroGrupo) lst = lst.filter(p => p.grupo === filtroGrupo);
  if (!lst.length) { box.append(el('div', { class: 'empty' }, 'Sem pré-inscrições nesta vista.')); return box; }
  const list = el('div', { class: 'list' });
  lst.forEach(p => list.append(cartaoPre(p)));
  box.append(list);
  return box;
}

function cartaoPre(p) {
  const subj = encodeURIComponent('Academia Vizelgolfe – a sua pré-inscrição');
  const body = encodeURIComponent('Olá ' + p.nome + ',\n\nObrigado pela pré-inscrição na Academia Vizelgolfe. A Academia arranca em 1 de março de 2027 e vamos contactá-lo(a) para os próximos passos.\n\nCom os melhores cumprimentos,\nAcademia Vizelgolfe');
  const mudar = (estado, msg) => async () => {
    try { await B.adminUpdatePreinscricao(p.id, { estado }); toast(msg); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
  };
  const acts = el('div', { class: 'acts' },
    el('a', { class: 'btn ghost sm', href: 'mailto:' + p.email + '?subject=' + subj + '&body=' + body }, 'Responder por email'),
    p.estado === 'novo' ? el('button', { class: 'btn sm', onclick: mudar('contactado', 'Marcada como contactada.') }, 'Marcar contactada') : null,
    p.estado !== 'confirmado' && p.estado !== 'arquivado' ? el('button', { class: 'btn ghost sm', onclick: mudar('confirmado', 'Marcada como confirmada.') }, 'Confirmar vaga') : null,
    p.estado !== 'arquivado' ? el('button', { class: 'btn ghost sm', onclick: mudar('arquivado', 'Arquivada.') }, 'Arquivar') : el('button', { class: 'btn ghost sm', onclick: mudar('novo', 'Reaberta.') }, 'Reabrir'),
    el('button', { class: 'btn danger sm', onclick: async () => {
      if (!confirm('Apagar definitivamente a pré-inscrição de ' + p.nome + '?')) return;
      try { await B.adminDeletePreinscricao(p.id); toast('Apagada.'); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
    } }, 'Apagar'));
  return el('div', { class: 'item' },
    el('div', {}, el('h3', {}, p.nome),
      el('div', { class: 'meta' }, 'VG-' + (String(p.id) + 'XXXXXX').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() + ' · ' + p.email + ' · ' + p.telefone + ' · ' + fmtDataHora(p.criadoEm)),
      el('div', { style: 'margin-top:8px' },
        el('span', { class: 'tag info' }, 'Jovem com ' + p.idade + ' anos'),
        el('span', { class: 'tag info' }, GRUPOS_NOME[p.grupo] || ('Grupo ' + p.grupo)),
        el('span', { class: 'tag ' + (p.estado === 'novo' ? 'warn' : 'ok') }, ESTADOS_PRE[p.estado] || p.estado))),
    acts);
}

function exportarPreinsc() {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const linhas = [['Data', 'Encarregado', 'Email', 'Telemóvel', 'Idade do jovem', 'Grupo', 'Estado'].map(q).join(';')]
    .concat(pre.map(p => [fmtDataHora(p.criadoEm), p.nome, p.email, p.telefone, p.idade, p.grupo, ESTADOS_PRE[p.estado] || p.estado].map(q).join(';')));
  const blob = new Blob(['\ufeff' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = el('a', { href: URL.createObjectURL(blob), download: 'preinscricoes-academia-vizelgolfe.csv' });
  document.body.append(a); a.click(); a.remove();
}

// ── Famílias ──────────────────────────────────────────────────
function vFamilias() {
  const box = el('div');
  const pills = el('div', { class: 'pills' }, [['aprovado', 'Aprovadas'], ['suspenso', 'Suspensas'], ['recusado', 'Recusadas']].map(([k, l]) =>
    el('button', { class: 'pill', 'aria-pressed': String(filtroFam === k), onclick: () => { filtroFam = k; desenhar(); } }, l + ' (' + users.filter(u => u.estado === k).length + ')')));
  box.append(pills);
  const lst = users.filter(u => u.estado === filtroFam);
  if (!lst.length) { box.append(el('div', { class: 'empty' }, 'Sem famílias neste estado.')); return box; }
  const list = el('div', { class: 'list' });
  lst.forEach(u => {
    const checks = el('div', { class: 'checks' }, turmasEscolhiveis().map(t =>
      el('label', {}, el('input', { type: 'checkbox', value: t.id, checked: (u.turmas || []).includes(t.id) ? true : null }), t.nome || t.id)));
    const c = u.consentimento || {};
    const acts = el('div', { class: 'acts' });
    if (u.estado === 'aprovado') {
      acts.append(el('button', { class: 'btn sm', onclick: async () => {
        const sel = $$('input:checked', checks).map(i => i.value);
        try { await B.adminUpdateUser(u.id, { turmas: sel }); toast('Turmas atualizadas.'); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
      } }, 'Guardar turmas'));
      acts.append(el('button', { class: 'btn ghost sm', onclick: async () => {
        if (!confirm('Suspender o acesso de ' + u.nome + '?')) return;
        try { await B.adminUpdateUser(u.id, { estado: 'suspenso' }); toast('Acesso suspenso.'); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
      } }, 'Suspender'));
    } else {
      acts.append(el('button', { class: 'btn sm', onclick: async () => {
        try { await B.adminUpdateUser(u.id, { estado: 'pendente' }); toast('Voltou para os pedidos pendentes.'); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
      } }, 'Reabrir pedido'));
    }
    acts.append(el('button', { class: 'btn danger sm', onclick: async () => {
      if (!confirm('APAGAR os dados de ' + u.nome + '? Esta ação é definitiva (direito ao apagamento RGPD).')) return;
      try { await B.adminDeleteUser(u.id); toast('Dados apagados. Falta apagar a conta em Firebase → Authentication (ver guia).'); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
    } }, 'Apagar dados'));
    list.append(el('div', { class: 'item' },
      el('div', {},
        el('h3', {}, u.nome, el('span', { class: 'tag ' + (u.perfil === 'treinador' ? 'warn' : 'info'), style: 'margin-left:8px' }, u.perfil === 'treinador' ? 'Treinador' : 'Encarregado de educação')),
        el('div', { class: 'meta' }, u.email + ' · ' + (u.telefone || '—')),
        el('div', { style: 'margin:6px 0' },
          el('span', { class: 'tag ' + (c.fotos ? 'ok' : 'info') }, c.fotos ? 'Fotos autorizadas' : 'Fotos NÃO autorizadas')),
        el('div', {}, (u.filhos || []).map(f => el('div', {}, '⛳ ' + f.nome + ' · ' + fmtNasc(f.nascimento)))),
        u.estado === 'aprovado' ? el('div', {}, el('div', { class: 'lbl', style: 'margin-top:10px' }, 'Turmas'), checks) : null),
      acts));
  });
  box.append(list);
  return box;
}

// ── Turmas ────────────────────────────────────────────────────
function vAlunosTurma(t) {
  const box = el('div');
  const grupo = Object.keys(GRUPO_TURMA).find(g => GRUPO_TURMA[g] === t.id) || null;
  const fam = users.filter(u => u.estado === 'aprovado' && (t.id === 'geral' || (u.turmas || []).includes(t.id)));
  const pais = fam.filter(u => u.perfil !== 'treinador');
  const trein = fam.filter(u => u.perfil === 'treinador');
  const comConta = new Set(fam.map(u => String(u.email || '').trim().toLowerCase()));
  const semConta = grupo ? pre.filter(p => p.grupo === grupo && p.estado !== 'arquivado' && !comConta.has(String(p.email || '').trim().toLowerCase())) : [];
  const nAlunos = pais.reduce((n, u) => n + Math.max((u.filhos || []).length, 1), 0);
  const refPre = p => 'VG-' + (String(p.id) + 'XXXXXX').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase();

  const exp = el('button', { class: 'btn ghost sm', onclick: () => {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const L = [['Turma', 'Aluno', 'Idade', 'Encarregado', 'Email', 'Telemóvel', 'Situação'].map(q).join(';')];
    pais.forEach(u => (u.filhos && u.filhos.length ? u.filhos : [{ nome: '(educando não indicado)' }]).forEach(f =>
      L.push([t.nome || t.id, f.nome, f.nascimento ? idadeDe(f.nascimento) : '', u.nome, u.email, u.telefone || '', 'Com conta'].map(q).join(';'))));
    semConta.forEach(p => L.push([t.nome || t.id, '(pré-inscrição ' + refPre(p) + ')', p.idade, p.nome, p.email, p.telefone, 'Só pré-inscrição'].map(q).join(';')));
    const blob = new Blob(['\ufeff' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = el('a', { href: URL.createObjectURL(blob), download: 'turma-' + t.id + '.csv' });
    document.body.append(a); a.click(); a.remove();
  } }, 'Exportar lista (CSV)');
  box.append(el('div', { class: 'toolbar' }, el('button', { class: 'btn ghost sm', onclick: () => { turmaAberta = null; desenhar(); } }, '← Voltar às turmas'), exp));
  box.append(el('h2', { style: 'margin:8px 0' }, t.nome || t.id),
    el('div', { class: 'meta', style: 'margin-bottom:12px' }, [t.escalao, t.horario, t.local, t.treinador].filter(Boolean).join(' · ')));

  const secao = (tit, n) => el('div', { class: 'lbl', style: 'margin:16px 0 8px' }, tit + ' (' + n + ')');
  box.append(secao('Alunos com conta aprovada', nAlunos));
  if (!pais.length) box.append(el('div', { class: 'empty' }, 'Ainda não há famílias aprovadas nesta turma.'));
  const l1 = el('div', { class: 'list' });
  pais.forEach(u => {
    const fl = u.filhos && u.filhos.length ? u.filhos : [null];
    fl.forEach(f => {
      const i = f ? idadeDe(f.nascimento) : NaN;
      l1.append(el('div', { class: 'item' },
        el('div', {}, el('h3', {}, f ? ('⛳ ' + f.nome) : '⛳ (educando ainda não indicado)'),
          el('div', { class: 'meta' }, (isNaN(i) ? '' : i + ' anos · ') + 'Encarregado: ' + u.nome + ' · ' + u.email + ' · ' + (u.telefone || 'sem telemóvel'))),
        t.id === 'geral' ? null : el('div', { class: 'acts' }, el('button', { class: 'btn danger sm', onclick: async () => {
          if (!confirm('Tirar a família de ' + u.nome + ' da turma ' + (t.nome || t.id) + '?')) return;
          try { await B.adminUpdateUser(u.id, { turmas: (u.turmas || []).filter(x => x !== t.id) }); toast('Retirada da turma.'); await recarregar(false); } catch (e) { toast(erroPT(e), 'err'); }
        } }, 'Tirar da turma'))));
    });
  });
  box.append(l1);
  if (grupo) {
    box.append(secao('Pré-inscritos deste grupo, ainda sem conta', semConta.length));
    box.append(nota('info', 'São os jovens que se pré-inscreveram com idade deste grupo. Quando o encarregado criar conta com o mesmo email, aprovas em Pedidos e passam para a lista acima.'));
    const l2 = el('div', { class: 'list' });
    semConta.forEach(p => l2.append(el('div', { class: 'item' }, el('div', {},
      el('h3', {}, 'Jovem com ' + p.idade + ' anos'),
      el('div', { class: 'meta' }, refPre(p) + ' · Encarregado: ' + p.nome + ' · ' + p.email + ' · ' + p.telefone),
      el('div', { style: 'margin-top:6px' }, el('span', { class: 'tag ' + (p.estado === 'confirmado' ? 'ok' : 'warn') }, ESTADOS_PRE[p.estado] || p.estado))))));
    box.append(l2);
  }
  if (trein.length) {
    box.append(secao('Treinadores com acesso', trein.length));
    const l3 = el('div', { class: 'list' });
    trein.forEach(u => l3.append(el('div', { class: 'item' }, el('div', {}, el('h3', {}, u.nome), el('div', { class: 'meta' }, u.email + ' · ' + (u.telefone || 'sem telemóvel'))))));
    box.append(l3);
  }
  return box;
}

function vTurmas() {
  if (turmaAberta) { const tt = turmas.find(x => x.id === turmaAberta); if (tt) return vAlunosTurma(tt); turmaAberta = null; }
  const box = el('div');
  if (!turmas.some(t => t.id === 'geral')) {
    box.append(nota('info', el('strong', {}, 'Falta a turma "Geral". '), 'É a secção visível a todas as famílias aprovadas (avisos, regras, documentos RGPD). ',
      el('button', { class: 'btn sm', style: 'margin-left:8px', onclick: async () => {
        try { await B.adminSaveTurma('geral', { nome: 'Geral', descricao: 'Informação para todas as famílias da Academia.', criadoEm: Date.now() }); toast('Turma Geral criada.'); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
      } }, 'Criar turma Geral')));
  }
  const formHolder = el('div');
  const GRUPOS = [
    ['grupo-i-descoberta', 'Grupo I — Descoberta', 'Descoberta (7–9 anos)', 'Motricidade, coordenação e amor pelo jogo.'],
    ['grupo-ii-iniciacao', 'Grupo II — Iniciação', 'Iniciação (10–12 anos)', 'Fundamentos técnicos: grip, postura e swing básico.'],
    ['grupo-iii-desenvolvimento', 'Grupo III — Desenvolvimento', 'Desenvolvimento (13–14 anos)', 'Consistência, leitura de pista e primeiras competições.'],
    ['grupo-iv-performance', 'Grupo IV — Performance', 'Performance (15–16 anos)', 'Alto rendimento, estratégia avançada e competição federada.']
  ];
  const faltam = GRUPOS.filter(g => !turmas.some(t => t.id === g[0]));
  const btnGrupos = faltam.length ? el('button', { class: 'btn ghost', onclick: async () => {
    try {
      for (const g of faltam) await B.adminSaveTurma(g[0], { nome: g[1], escalao: g[2], descricao: g[3], criadoEm: Date.now() });
      toast('Grupos criados.'); await recarregar();
    } catch (e) { toast(erroPT(e), 'err'); }
  } }, 'Criar os 4 grupos (I a IV)') : null;
  box.append(el('div', { class: 'toolbar' }, el('button', { class: 'btn', onclick: () => formHolder.replaceChildren(formTurma(null, formHolder)) }, '+ Nova turma'), btnGrupos), formHolder);
  const nA = t => {
    const g = Object.keys(GRUPO_TURMA).find(k => GRUPO_TURMA[k] === t.id);
    const fam = users.filter(u => u.estado === 'aprovado' && u.perfil !== 'treinador' && (t.id === 'geral' || (u.turmas || []).includes(t.id)));
    const em = new Set(fam.map(u => String(u.email || '').trim().toLowerCase()));
    return fam.reduce((n, u) => n + Math.max((u.filhos || []).length, 1), 0) + (g ? pre.filter(p => p.grupo === g && p.estado !== 'arquivado' && !em.has(String(p.email || '').trim().toLowerCase())).length : 0);
  };
  const list = el('div', { class: 'list' });
  turmas.forEach(t => {
    const n = users.filter(u => u.estado === 'aprovado' && (t.id === 'geral' || (u.turmas || []).includes(t.id))).length;
    list.append(el('div', { class: 'item' },
      el('div', {}, el('h3', {}, t.nome || t.id),
        el('div', { class: 'meta' }, [t.escalao, t.horario, t.local, t.treinador].filter(Boolean).join(' · ') || 'Sem detalhes'),
        el('div', { class: 'meta' }, n + ' família(s) com acesso · id: ' + t.id)),
      el('div', { class: 'acts' },
        el('button', { class: 'btn sm', onclick: () => { turmaAberta = t.id; desenhar(); window.scrollTo({ top: 0 }); } }, 'Ver alunos (' + nA(t) + ')'),
        el('button', { class: 'btn ghost sm', onclick: () => { formHolder.replaceChildren(formTurma(t, formHolder)); formHolder.scrollIntoView({ behavior: 'smooth' }); } }, 'Editar'),
        el('button', { class: 'btn danger sm', onclick: async () => {
          if (!confirm('Apagar a turma "' + (t.nome || t.id) + '" e TODOS os seus conteúdos e ficheiros?')) return;
          try { await B.adminDeleteTurma(t.id); toast('Turma apagada.'); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
        } }, 'Apagar'))));
  });
  box.append(list);
  return box;
}

function formTurma(t, holder) {
  const campo = (id, label, val, extra = {}) => el('div', { class: 'field' }, el('label', { for: id }, label), el('input', { id, type: 'text', value: val || '', maxlength: 160, ...extra }));
  const nome = campo('t-nome', 'Nome da turma', t && t.nome);
  const esc = campo('t-esc', 'Escalão', t && t.escalao, { placeholder: 'Ex.: Iniciação (7–10 anos)' });
  const hor = campo('t-hor', 'Horário', t && t.horario, { placeholder: 'Ex.: Sábados 10:00–11:30' });
  const loc = campo('t-loc', 'Local', t && t.local);
  const tre = campo('t-tre', 'Treinador(es)', t && t.treinador);
  const desc = el('textarea', { id: 't-desc', maxlength: 1500 }); desc.value = (t && t.descricao) || '';
  const f = el('form', { class: 'panel', novalidate: true },
    el('h2', {}, t ? 'Editar turma' : 'Nova turma'),
    el('div', { class: 'field' }, el('label', { for: 't-nome' }, 'Nome da turma'), nome.querySelector('input')),
    el('div', { class: 'row2' }, esc, hor), el('div', { class: 'row2' }, loc, tre),
    el('div', { class: 'field' }, el('label', { for: 't-desc' }, 'Descrição'), desc),
    el('div', { style: 'display:flex;gap:10px' }, el('button', { class: 'btn', type: 'submit' }, 'Guardar'),
      el('button', { class: 'btn ghost', type: 'button', onclick: () => holder.replaceChildren() }, 'Cancelar')));
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    const nm = $('#t-nome', f).value.trim();
    if (nm.length < 2) { toast('Indica o nome da turma.', 'err'); return; }
    const id = t ? t.id : slugId(nm);
    if (!id || id === 'geral' && !t) { toast('Nome inválido para a turma (o id "geral" é reservado).', 'err'); return; }
    if (!t && turmas.some(x => x.id === id)) { toast('Já existe uma turma com esse nome.', 'err'); return; }
    const data = { nome: nm, escalao: $('#t-esc', f).value.trim(), horario: $('#t-hor', f).value.trim(), local: $('#t-loc', f).value.trim(), treinador: $('#t-tre', f).value.trim(), descricao: desc.value.trim() };
    if (!t) data.criadoEm = Date.now();
    try { await B.adminSaveTurma(id, data); toast('Turma guardada.'); holder.replaceChildren(); await recarregar(); } catch (e) { toast(erroPT(e), 'err'); }
  });
  return f;
}

// ── Conteúdos ─────────────────────────────────────────────────
// Publica os conteúdos iniciais (regras, direitos, código de conduta, etc.) na turma "Geral", visível a todas as famílias aprovadas.
// Cada conteúdo tem uma chave fixa: carregar outra vez atualiza o mesmo conteúdo em vez de o duplicar.
function botaoImportar() {
  return el('button', { class: 'btn ghost', type: 'button', onclick: async () => {
    try {
      const { CONTEUDOS_INICIAIS: todos } = await import('./conteudos-iniciais.js');
      // Cada conteúdo vai para a sua turma ("geral" se não indicar nenhuma). Turmas que não existem são saltadas (menos a Geral, que é criada).
      const existe = id => id === 'geral' || turmas.some(t => t.id === id);
      const lista = todos.filter(c => existe(c.turma || 'geral'));
      const saltados = [...new Set(todos.filter(c => !existe(c.turma || 'geral')).map(c => c.turma))];
      const nTurmas = new Set(lista.map(c => c.turma || 'geral')).size;
      if (!confirm('Vais publicar ' + lista.length + ' conteúdos em ' + nTurmas + ' turma(s). Os que já existirem são atualizados, não duplicados. Continuar?')) return;
      if (!turmas.some(t => t.id === 'geral')) await B.adminSaveTurma('geral', { nome: 'Geral', descricao: 'Informação para todas as famílias da Academia.', criadoEm: Date.now() });
      const base = Date.now(); const idx = {};
      for (const c of lista) {
        const tid = c.turma || 'geral'; idx[tid] = (idx[tid] || 0) + 1;
        await B.adminImportConteudo(tid, 'ini-' + c.chave, { tipo: c.tipo, titulo: c.titulo, texto: c.texto, ficheiros: [], criadoEm: base - idx[tid] * 1000, atualizadoEm: base });
      }
      turmaConteudos = 'geral';
      toast(lista.length + ' conteúdos publicados em ' + nTurmas + ' turma(s).' + (saltados.length ? ' Turmas não encontradas: ' + saltados.join(', ') + '.' : '')); await recarregar();
    } catch (e) { toast(erroPT(e), 'err'); }
  } }, 'Carregar conteúdos iniciais');
}

function vConteudos() {
  const box = el('div');
  if (!turmas.length) { box.append(nota('warn', 'Cria primeiro uma turma (separador "Turmas"), ou carrega já os conteúdos iniciais: '), el('div', { class: 'toolbar' }, botaoImportar())); return box; }
  if (!turmas.some(t => t.id === turmaConteudos)) turmaConteudos = turmas[0].id;
  const sel = el('select', { 'aria-label': 'Turma', onchange: () => { turmaConteudos = sel.value; desenhar(); } },
    turmas.map(t => el('option', { value: t.id, selected: t.id === turmaConteudos ? true : null }, t.nome || t.id)));
  const formHolder = el('div'); const lista = el('div', { class: 'list' }, el('div', { class: 'spinner', role: 'status' }));
  box.append(el('div', { class: 'toolbar' }, el('div', { class: 'field', style: 'margin:0;min-width:220px' }, sel), el('div', { class: 'grow' }), botaoImportar(),
    el('button', { class: 'btn', onclick: () => formHolder.replaceChildren(formConteudo(null, formHolder)) }, '+ Novo conteúdo')), formHolder, lista);
  B.listConteudos(turmaConteudos).then(cs => {
    if (!cs.length) { lista.replaceChildren(el('div', { class: 'empty' }, 'Esta turma ainda não tem conteúdos.')); return; }
    lista.replaceChildren(...cs.map(c => el('div', { class: 'item' },
      el('div', {}, el('div', { class: 'meta' }, (ICONES[c.tipo] || '') + ' ' + (TIPOS[c.tipo] || c.tipo) + ' · ' + fmtData(c.criadoEm)),
        el('h3', {}, c.titulo), c.texto ? el('div', { class: 'meta', style: 'white-space:pre-wrap' }, c.texto.length > 160 ? c.texto.slice(0, 160) + '…' : c.texto) : null,
        (c.ficheiros || []).length ? el('div', { class: 'meta' }, '📎 ' + c.ficheiros.length + ' ficheiro(s)') : null),
      el('div', { class: 'acts' },
        el('button', { class: 'btn ghost sm', onclick: () => { formHolder.replaceChildren(formConteudo(c, formHolder)); formHolder.scrollIntoView({ behavior: 'smooth' }); } }, 'Editar'),
        el('button', { class: 'btn danger sm', onclick: async () => {
          if (!confirm('Apagar "' + c.titulo + '" e os seus ficheiros?')) return;
          try { await B.adminDeleteConteudo(turmaConteudos, c.id, c.ficheiros || []); toast('Conteúdo apagado.'); desenhar(); } catch (e) { toast(erroPT(e), 'err'); }
        } }, 'Apagar')))));
  }).catch(e => lista.replaceChildren(nota('warn', erroPT(e))));
  return box;
}

function familiasSemFotos(turmaId) {
  return users.filter(u => u.estado === 'aprovado' && !(u.consentimento && u.consentimento.fotos) && (turmaId === 'geral' || (u.turmas || []).includes(turmaId)));
}

function formConteudo(c, holder) {
  const tipo = el('select', { id: 'c-tipo' }, Object.entries(TIPOS).map(([k, l]) => el('option', { value: k, selected: c && c.tipo === k ? true : null }, ICONES[k] + ' ' + l)));
  const titulo = el('input', { id: 'c-tit', type: 'text', maxlength: 160, value: (c && c.titulo) || '' });
  const texto = el('textarea', { id: 'c-txt', maxlength: 8000 }); texto.value = (c && c.texto) || '';
  const fich = el('input', { id: 'c-files', type: 'file', multiple: true, accept: 'image/jpeg,image/png,image/webp,image/gif,application/pdf' });
  const manter = (c && c.ficheiros ? [...c.ficheiros] : []);
  const removidos = new Set();
  const listaF = el('ul', { class: 'filelist' }, manter.map(f => {
    const li = el('li', {}, el('span', {}, '📎 ' + f.nome), el('button', { type: 'button', class: 'btn danger sm', onclick: () => { removidos.add(f.path); li.remove(); } }, 'Remover'));
    return li;
  }));
  const aviso = el('div');
  const upd = () => {
    aviso.replaceChildren();
    if (tipo.value === 'foto' || tipo.value === 'rgpd') {
      const sem = familiasSemFotos(turmaConteudos);
      if (tipo.value === 'foto' && sem.length) aviso.append(nota('warn', el('strong', {}, 'Atenção RGPD: '), sem.length + ' família(s) desta turma NÃO autorizaram fotografias (' + sem.map(u => (u.filhos || []).map(f => f.nome).join(', ')).join('; ') + '). Não publiques fotos dessas crianças.'));
      if (tipo.value === 'rgpd') aviso.append(nota('info', 'Usa este tipo para modelos de consentimento e declarações RGPD (PDF).'));
    }
  };
  tipo.addEventListener('change', upd); upd();
  const prog = el('div', { class: 'muted' });
  const btn = el('button', { class: 'btn', type: 'submit' }, 'Guardar');
  const f = el('form', { class: 'panel', novalidate: true },
    el('h2', {}, c ? 'Editar conteúdo' : 'Novo conteúdo'),
    el('div', { class: 'field' }, el('label', { for: 'c-tipo' }, 'Tipo'), tipo), aviso,
    el('div', { class: 'field' }, el('label', { for: 'c-tit' }, 'Título'), titulo),
    el('div', { class: 'field' }, el('label', { for: 'c-txt' }, 'Texto'), texto),
    el('div', { class: 'field' }, el('label', { for: 'c-files' }, 'Adicionar ficheiros (fotos JPG/PNG/WEBP ou PDF, máx. 10 MB cada)'), fich),
    manter.length ? listaF : null, prog,
    el('div', { style: 'display:flex;gap:10px;margin-top:10px' }, btn, el('button', { class: 'btn ghost', type: 'button', onclick: () => holder.replaceChildren() }, 'Cancelar')));
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (titulo.value.trim().length < 2) { toast('Indica o título.', 'err'); return; }
    const novos = [...fich.files];
    for (const n of novos) {
      if (n.size > MAX_BYTES) { toast('"' + n.name + '" excede 10 MB.', 'err'); return; }
      if (!/^(image\/(jpeg|png|webp|gif)|application\/pdf)$/.test(n.type)) { toast('"' + n.name + '": só são aceites fotos JPG, PNG, WEBP, GIF ou PDF.', 'err'); return; }
    }
    btn.disabled = true;
    const enviados = [];
    try {
      for (let i = 0; i < novos.length; i++) {
        prog.textContent = 'A enviar ficheiro ' + (i + 1) + ' de ' + novos.length + '…';
        enviados.push(await B.adminUpload(turmaConteudos, novos[i]));
      }
      const ficheiros = [...manter.filter(x => !removidos.has(x.path)), ...enviados];
      await B.adminSaveConteudo(turmaConteudos, c ? c.id : null, { tipo: tipo.value, titulo: titulo.value.trim(), texto: texto.value.trim(), ficheiros });
      for (const p of removidos) await B.adminDeleteFile(p);
      toast('Conteúdo guardado.');
      holder.replaceChildren(); desenhar();
    } catch (e) {
      for (const x of enviados) await B.adminDeleteFile(x.path);
      toast(erroPT(e), 'err'); btn.disabled = false; prog.textContent = '';
    }
  });
  return f;
}
