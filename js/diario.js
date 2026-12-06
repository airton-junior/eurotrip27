/* ============================================================
   diario.js — busca as mensagens aprovadas no Apps Script
   e monta o diário na página.
   Usa do comum.js: ENDERECO_APPS_SCRIPT, VIAGEM, dataEm, diaMes.

   Sumário:
   1. Buscar as mensagens
   2. Filtros por cidade
   3. Montar a lista (divisórias dos dias + cartões)
   4. Um cartão de mensagem
   5. Fotos (mosaico) e tela cheia
   6. Pequenas ajudas (cores, datas, horas)
   ============================================================ */

const caixaPostagens = document.getElementById('postagens');
const caixaFiltros = document.getElementById('filtros');
const estado = document.getElementById('estado');
const FUSO_BRASIL = 'America/Sao_Paulo';

let todas = [];             // todas as mensagens recebidas
let filtroAtual = 'Todas';


/* ---------- 1. BUSCAR AS MENSAGENS ---------- */
async function carregarDiario() {
  try {
    const resposta = await fetch(ENDERECO_APPS_SCRIPT + '?tipo=diario');
    const dados = await resposta.json();
    if (!dados.ok) throw new Error(dados.erro);
    todas = dados.postagens;
    montarFiltros();
    mostrar();
  } catch (erro) {
    estado.textContent = 'Não foi possível carregar o diário agora. Verifique a internet e tente de novo.';
    console.error(erro);
  }
}


/* ---------- 2. FILTROS POR CIDADE ---------- */
function montarFiltros() {
  // "new Set" junta as cidades sem repetir.
  const cidades = ['Todas', ...new Set(todas.map(p => p.cidade))];
  caixaFiltros.replaceChildren();
  if (cidades.length <= 2) return;     // só uma cidade: não precisa de filtro

  for (const nome of cidades) {
    const botao = document.createElement('a');
    botao.href = '#';
    botao.textContent = nome;
    botao.className = nome === 'Todas' ? 'tom-inicio' : classeDaCor(nome);
    if (nome === filtroAtual) botao.setAttribute('aria-current', 'true');
    botao.onclick = evento => {
      evento.preventDefault();        // não pula para o topo da página
      filtroAtual = nome;
      montarFiltros();
      mostrar();
    };
    caixaFiltros.append(botao);
  }
}


/* ---------- 3. MONTAR A LISTA ----------
   As mensagens já chegam da mais nova para a mais antiga.
   Sempre que o dia muda, entra uma divisória ("HOJE · Quinta, 07/01"). */
function mostrar() {
  const lista = filtroAtual === 'Todas' ? todas : todas.filter(p => p.cidade === filtroAtual);
  caixaPostagens.replaceChildren();

  if (lista.length === 0) {
    estado.textContent = 'Ainda não há mensagens por aqui. Que tal deixar a primeira? ✍️';
    return;
  }
  const totalFotos = lista.reduce((soma, p) => soma + fotosValidas(p).length, 0);
  estado.textContent = contar(lista.length, 'mensagem', 'mensagens')
    + (totalFotos ? ' · ' + contar(totalFotos, 'foto', 'fotos') : '');

  let diaAnterior = '';
  for (const p of lista) {
    const fuso = fusoDaMensagem(p);
    const dia = dataNoFuso(p.data, fuso);          // ex.: "2027-01-07"
    if (dia && dia !== diaAnterior) {
      caixaPostagens.append(divisoriaDoDia(dia, fuso));
      diaAnterior = dia;
    }
    caixaPostagens.append(cartaoDaMensagem(p, fuso));
  }
}

function divisoriaDoDia(dia, fuso) {
  const titulo = document.createElement('h2');
  titulo.className = 'dia-diario';
  const destaque = document.createElement('b');
  const semana = diaDaSemana(dia);                 // ex.: "Quinta"

  // "Hoje" e "Ontem" ficam em destaque; os outros dias, o dia da semana.
  const hoje = dataEm(fuso);
  const ontem = new Date(Date.parse(hoje + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
  if (dia === hoje) destaque.textContent = 'Hoje';
  else if (dia === ontem) destaque.textContent = 'Ontem';
  else destaque.textContent = semana;

  const resto = destaque.textContent === semana ? diaMes(dia) : semana + ', ' + diaMes(dia);
  titulo.append(destaque, ' · ' + resto);
  return titulo;
}


/* ---------- 4. UM CARTÃO DE MENSAGEM ----------
   SEGURANÇA: qualquer pessoa pode escrever no formulário.
   Por isso o texto vindo da planilha entra SEMPRE com
   textContent (vira texto puro, nunca código). */
function cartaoDaMensagem(p, fuso) {
  const cartao = document.createElement('article');
  cartao.className = 'msg ' + classeDaCor(p.cidade);

  // Topo: bolinha com a inicial, nome, horário e etiqueta da cidade
  const topo = document.createElement('div');
  topo.className = 'msg-topo';

  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = ([...(p.nome || '?').trim()][0] || '?').toUpperCase();
  avatar.setAttribute('aria-hidden', 'true');

  const quem = document.createElement('div');
  quem.className = 'msg-quem';
  const nome = document.createElement('strong');
  nome.textContent = p.nome || 'Anônimo';
  const quando = document.createElement('small');
  const cidade = cidadeDaViagem(p.cidade);
  quando.textContent = horaNoFuso(p.data, fuso) + (cidade ? ' em ' + cidade.nome : ' (Brasília)');
  quem.append(nome, quando);

  const selo = document.createElement('span');
  selo.className = 'selo-cidade';
  selo.textContent = p.cidade;

  topo.append(avatar, quem, selo);
  cartao.append(topo);

  if (p.mensagem) {
    const texto = document.createElement('p');
    texto.className = 'msg-texto';
    texto.textContent = p.mensagem;
    cartao.append(texto);
  }

  const ids = fotosValidas(p);
  if (ids.length) cartao.append(mosaicoDeFotos(ids, p.nome));
  return cartao;
}


/* ---------- 5. FOTOS (MOSAICO) E TELA CHEIA ---------- */
const miniatura = (id, largura) => 'https://drive.google.com/thumbnail?id=' + id + '&sz=w' + largura;
const fotoGrande = id => 'https://lh3.googleusercontent.com/d/' + id + '=w2000';

// 1 foto = grande; 2 = lado a lado; 3 ou mais = mosaico com "+N".
function mosaicoDeFotos(ids, autor) {
  const caixa = document.createElement('div');
  caixa.className = 'msg-fotos f' + Math.min(ids.length, 3);
  const visiveis = ids.slice(0, 3);
  const legendas = ids.map((_, i) => 'Foto ' + (i + 1) + ' de ' + (autor || 'Anônimo'));

  visiveis.forEach((id, i) => {
    const img = document.createElement('img');
    img.src = miniatura(id, ids.length === 1 ? 1000 : 600);
    img.alt = legendas[i];
    img.loading = 'lazy';              // só baixa quando a foto aparece na tela
    img.onclick = () => abrirTelaCheia(ids, legendas, i);

    const sobram = ids.length - 3;
    if (i === 2 && sobram > 0) {       // a última miniatura mostra "+2", "+3"...
      const capa = document.createElement('span');
      capa.className = 'mais';
      capa.dataset.mais = '+' + sobram;
      capa.append(img);
      caixa.append(capa);
    } else {
      caixa.append(img);
    }
  });
  return caixa;
}

const tela = document.querySelector('.tela-foto');
const telaImg = tela.querySelector('img');
const telaLegenda = tela.querySelector('p');
let telaFotos = [], telaLegendas = [], telaAtual = 0;

function abrirTelaCheia(ids, legendas, posicao) {
  telaFotos = ids;
  telaLegendas = legendas;
  mostrarNaTela(posicao);
  tela.hidden = false;
}
function mostrarNaTela(posicao) {
  // O "%" faz dar a volta: depois da última, volta para a primeira.
  telaAtual = (posicao + telaFotos.length) % telaFotos.length;
  telaImg.src = fotoGrande(telaFotos[telaAtual]);
  telaImg.alt = telaLegendas[telaAtual];
  telaLegenda.textContent = telaLegendas[telaAtual]
    + (telaFotos.length > 1 ? ' · ' + (telaAtual + 1) + ' de ' + telaFotos.length : '');
  tela.querySelector('.ant').hidden = tela.querySelector('.prox').hidden = telaFotos.length < 2;
}
const fecharTela = () => { tela.hidden = true; telaImg.removeAttribute('src'); };

tela.querySelector('.fechar').onclick = fecharTela;
tela.querySelector('.ant').onclick = () => mostrarNaTela(telaAtual - 1);
tela.querySelector('.prox').onclick = () => mostrarNaTela(telaAtual + 1);
tela.onclick = evento => { if (evento.target === tela) fecharTela(); };   // tocar no fundo fecha
document.addEventListener('keydown', evento => {
  if (tela.hidden) return;
  if (evento.key === 'Escape') fecharTela();
  if (evento.key === 'ArrowLeft') mostrarNaTela(telaAtual - 1);
  if (evento.key === 'ArrowRight') mostrarNaTela(telaAtual + 1);
});


/* ---------- 6. PEQUENAS AJUDAS ---------- */

// Só aceita códigos de foto "limpos" (letras, números, _ e -).
const fotosValidas = p => (p.fotos || []).filter(id => /^[\w-]+$/.test(id));

const contar = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

// "Florença" → "florenca" (sem acento e em minúsculas)
const semAcento = texto => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Acha a cidade na lista VIAGEM ("Antes da viagem" não é cidade → null)
const cidadeDaViagem = nome => VIAGEM.cidades.find(c => semAcento(c.nome) === semAcento(nome || '')) || null;

// Classe de cor: "Roma" → "tom-roma"; o que não for cidade usa a cor do início.
function classeDaCor(nome) {
  const cidade = cidadeDaViagem(nome);
  return cidade ? 'tom-' + semAcento(cidade.nome) : 'tom-inicio';
}

// Mensagens de uma cidade usam o horário de lá; as outras, o de Brasília.
function fusoDaMensagem(p) {
  const cidade = cidadeDaViagem(p.cidade);
  return cidade ? cidade.fuso : FUSO_BRASIL;
}

// "2027-01-07T18:42:00Z" → "2027-01-07" (no fuso escolhido)
function dataNoFuso(iso, fuso) {
  const data = new Date(iso);
  return isNaN(data) ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(data);
}

// "2027-01-07T18:42:00Z" → "19:42" (no fuso escolhido)
function horaNoFuso(iso, fuso) {
  const data = new Date(iso);
  return isNaN(data) ? '' : new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(data);
}

// "2027-01-07" → "Quinta"
function diaDaSemana(dia) {
  const nome = new Date(dia + 'T12:00:00Z')
    .toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' })
    .split('-')[0];
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

carregarDiario();
