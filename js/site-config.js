// ═══════════════════════════════════════════════════════════════
//  CONFIGURAÇÃO DO SITE PÚBLICO (index.html)
//  Datas e contactos que aparecem no site. Formato das datas: AAAA-MM-DDTHH:MM:SS+00:00
//  (Portugal continental no inverno = +00:00).
// ═══════════════════════════════════════════════════════════════
window.SITE_CONFIG = {
  // Arranque da Academia (contagem decrescente)
  inicio: '2027-03-01T00:00:00+00:00',

  // O "modo Natal" (neve, cartão de boas festas, barrete no logo) desliga-se sozinho
  // depois desta data (Dia de Reis, 6 de janeiro, até ao fim do dia).
  natalAte: '2027-01-06T23:59:59+00:00',

  // Contactos públicos
  email: 'gestao.vizelgolfe@gmail.com',
  telefone: '962013432',

  // Endereço do site (usado nas partilhas)
  url: 'https://academiavizelgolfe.org/',

  // Email automático de confirmação (Google Apps Script — ver APPS-SCRIPT/LEIA-ME.txt).
  // Cole aqui o endereço "Web app" que termina em /exec. Vazio = sem email automático.
  emailAviso: 'https://script.google.com/macros/s/AKfycbygBD7dlHNgrElgfSUlAojga6-GYFVNsOVvAYalD8C8_Q4IHkmLrBzHsxN9vp6Bj_fldg/exec',

  // Pré-inscrições: true = formulário aberto
  preinscricoesAbertas: true
};
