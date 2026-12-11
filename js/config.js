// ═══════════════════════════════════════════════════════════════
//  CONFIGURAÇÃO DA ACADEMIA VIZELGOLFE  —  único ficheiro a editar
// ═══════════════════════════════════════════════════════════════
//  1) Preencher o bloco "firebase" com os dados do projeto Firebase
//     (ver GUIA-INSTALACAO — Passo 6). Estes dados NÃO são segredos:
//     a segurança está nas regras do Firestore/Storage.
//  2) Rever o bloco "responsavel" (aparece na Política de Privacidade).
// ═══════════════════════════════════════════════════════════════
export const CONFIG = {
  firebase: {
    apiKey: 'AIzaSyAHA6hdkU6zrJg1bTX9PVeB3MXm7GMUCFQ',
    authDomain: 'academia-vizelgolfe.firebaseapp.com',
    projectId: 'academia-vizelgolfe',
    storageBucket: 'academia-vizelgolfe.firebasestorage.app',
    messagingSenderId: '264625314431',
    appId: '1:264625314431:web:8e588c85ccd28f318e3d4a'
  },

  // Único email com poderes de administrador (entra com "Continuar com Google").
  // TEM de ser igual ao email que está nas regras de segurança (firebase/*.rules).
  adminEmail: 'gestao.vizelgolfe@gmail.com',

  // Contacto público para pais (direitos RGPD, dúvidas)
  contactoPublico: 'gestao.vizelgolfe@gmail.com',
  telefonePublico: '962013432',

  // Responsável pelo tratamento de dados (texto da Política de Privacidade)
  responsavel: {
    nome: 'Academia Vizelgolfe (Rui Gonçalves)',
    morada: '',   // opcional — ex.: 'Vizela, Portugal'
    nif: ''       // opcional
  },

  // Versão do texto de consentimento. Mudar quando o texto da privacidade mudar.
  consentVersion: '2026-12-v2',

  // Idades aceites para os atletas (aviso, não bloqueio rígido fora deste intervalo)
  idadeMin: 7,
  idadeMax: 16,

  // Interruptor dos pedidos de acesso: true = pais podem pedir acesso; false = só entram quem já tem conta
  pedidosAbertos: true,

  // Quantos educandos por pedido
  maxFilhos: 6
};

export function firebaseConfigurado() {
  return !Object.values(CONFIG.firebase).some(v => !v || v === 'PREENCHER');
}
