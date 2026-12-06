/* ============================================================
   cidade.js — o que TODA página de cidade faz.
   Usa as funções de comum.js (carregado antes).

   A página diz qual é a cidade na tag <body>:
     <body class="cidade-roma" data-cidade="Roma">
   e este arquivo procura essa cidade na lista VIAGEM.
   ============================================================ */

const cidade = VIAGEM.cidades.find(c => c.nome === document.body.dataset.cidade);


/* ---------- 1. DIA DE HOJE E ATIVIDADE DE AGORA ----------
   Cada dia da página tem um id com a data: id="dia-2026-12-30".
   Se existir um dia com a data de hoje, ele ganha destaque,
   o botão "📍 Hoje" aparece, e a linha do tempo mostra o que
   já passou e o que está acontecendo agora. */
const botaoHoje = document.querySelector('.botao-hoje');

function atualizarHoje() {
  const hoje = dataEm(cidade.fuso);
  const agora = horaEm(cidade.fuso);            // ex.: "13:30"
  const diaDeHoje = document.getElementById('dia-' + hoje);

  // Tira os destaques antigos (caso a página fique aberta de um dia para o outro).
  document.querySelectorAll('.hoje').forEach(el => el.classList.remove('hoje'));

  if (!diaDeHoje) {                             // hoje não é dia desta cidade
    botaoHoje.hidden = true;
    return;
  }
  diaDeHoje.classList.add('hoje');
  botaoHoje.hidden = false;
  botaoHoje.href = '#dia-' + hoje;

  // Marca cada atividade do dia (só as que têm horário).
  diaDeHoje.querySelectorAll('.momento[data-inicio]').forEach(m => {
    const comecou = agora >= m.dataset.inicio;
    const acabou = agora >= m.dataset.fim;
    m.classList.toggle('passou', acabou);
    m.classList.toggle('agora', comecou && !acabou);
  });
}
atualizarHoje();
setInterval(atualizarHoje, 60000);              // confere de novo a cada minuto

// Ao clicar em "Hoje", vai direto para a atividade de agora (se houver).
botaoHoje.addEventListener('click', evento => {
  const atual = document.querySelector('.hoje .momento.agora');
  if (atual) {
    evento.preventDefault();
    atual.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
});


/* ---------- 2. CHECKLISTS ----------
   Toda lista com class="checklist" e um id vira um checklist
   que lembra as marcações. A "gaveta" tem o nome da cidade
   para não misturar com as listas de outras páginas. */
document.querySelectorAll('.checklist[id]').forEach(lista => {
  ativarChecklist(lista.id, 'eurotrip27-' + cidade.nome + '-' + lista.id);
});


/* ---------- 3. RADAR ---------- */
// Cartão do tempo: previsão para os dias da cidade.
const cartaoTempo = document.getElementById('radar-tempo');
if (cartaoTempo) {
  previsaoDaCidade(cidade).then(resultado => {
    cartaoTempo.querySelector('.radar-texto').textContent = resultado.texto;
    cartaoTempo.querySelector('.radar-estado').textContent = resultado.previsao
      ? 'Previsão Open-Meteo · sujeita a mudanças'
      : 'Média típica da época · a previsão aparece uns 16 dias antes';
  });
}

// Botões ‹ e › fazem a faixa do radar andar um cartão.
const faixa = document.querySelector('.radar-faixa');
document.querySelectorAll('[data-radar]').forEach(botao => {
  botao.onclick = () => {
    const largura = faixa.firstElementChild.getBoundingClientRect().width + 10;
    faixa.scrollBy({ left: Number(botao.dataset.radar) * largura, behavior: 'smooth' });
  };
});


/* ---------- 4. NOTÍCIAS DO RADAR ----------
   Cada cartão com data-busca="..." recebe as notícias daquele
   assunto. Um único pedido ao Apps Script leva TODOS os assuntos
   da página (é mais rápido do que um pedido por cartão). */
const cartoesNoticias = [...document.querySelectorAll('.radar-cartao[data-busca]')];
if (cartoesNoticias.length) carregarNoticias();

async function carregarNoticias() {
  // URLSearchParams monta o "?tipo=radar&idioma=it&q=...&q=..."
  // e já troca espaços e acentos pelos códigos certos.
  const parametros = new URLSearchParams({ tipo: 'radar', idioma: cidade.idioma });
  cartoesNoticias.forEach(cartao => parametros.append('q', cartao.dataset.busca));
  escreverEstado('Buscando notícias…');

  try {
    const resposta = await fetch(ENDERECO_APPS_SCRIPT + '?' + parametros);
    const dados = await resposta.json();
    if (!dados.ok) throw new Error(dados.erro);
    cartoesNoticias.forEach(cartao => mostrarNoticias(cartao, dados.noticias[cartao.dataset.busca] || []));
  } catch (erro) {
    escreverEstado('Notícias indisponíveis agora · use "Ver notícias"');
    console.error(erro);
  }
}

function escreverEstado(texto) {
  cartoesNoticias.forEach(cartao => cartao.querySelector('.radar-estado').textContent = texto);
}

// Troca o texto fixo do cartão por uma lista de até 3 manchetes.
// Como no diário, tudo entra com textContent (texto puro).
function mostrarNoticias(cartao, noticias) {
  const estado = cartao.querySelector('.radar-estado');
  const validas = noticias.filter(n => /^https:\/\//.test(n.link));   // só links seguros
  if (!validas.length) {
    estado.textContent = 'Nada recente sobre isso · use "Ver notícias"';
    return;
  }

  const lista = document.createElement('ul');
  lista.className = 'radar-noticias';
  for (const n of validas) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = n.link;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = n.titulo;
    const detalhe = document.createElement('small');
    detalhe.textContent = n.fonte + (n.data ? ' · ' + diaMes(n.data.slice(0, 10)) : '');
    item.append(link, detalhe);
    lista.append(item);
  }
  // A lista entra no lugar do parágrafo de descrição.
  cartao.querySelector('.radar-texto').replaceWith(lista);
  estado.textContent = cidade.idioma === 'pt'
    ? 'Google Notícias · atualiza a cada 3 horas'
    : 'Google Notícias · títulos traduzidos automaticamente';
}
