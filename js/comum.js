/* ============================================================
   comum.js — funções usadas por várias páginas do EuroTrip27.

   Este arquivo só DEFINE funções (receitas). Quem as USA são
   os arquivos de cada página (ex.: inicio.js). Por isso, no HTML,
   comum.js é sempre ligado ANTES do arquivo da página.

   Sumário:
   1. Dados da viagem (datas e cidades)
   2. Datas e horas em outro fuso horário
   3. Checklist que lembra as marcações
   4. Relógios das cidades
   5. Cotação do euro e conversor
   6. Previsão do tempo
   ============================================================ */


/* ---------- 1. DADOS DA VIAGEM ----------
   Um "array" (lista) de "objetos". Cada objeto descreve uma
   cidade: nome, página, datas (formato ano-mês-dia), fuso
   horário e coordenadas (para a previsão do tempo).
   Se alguma data mudar, basta corrigir aqui. */
// Endereço do "App da Web" do Apps Script (diário e notícias do radar).
// Se um dia você fizer uma implantação NOVA (outro endereço), troque só aqui.
const ENDERECO_APPS_SCRIPT = 'https://script.google.com/macros/s/AKfycbxJAZ_tMjvFbGVH5phltSeEwnxySYxoQn2jRbyXx0l8py3u8M33vn81jvTtMnPbAxKlpA/exec';

// "idioma" diz em que língua buscar as notícias de cada cidade.
const VIAGEM = {
  partida: '2026-12-28T20:25:00-03:00',   // chegada ao aeroporto de Natal
  cidades: [
    { nome: 'Roma',     pagina: 'roteiros/roma.html',     inicio: '2026-12-29', fim: '2027-01-02', fuso: 'Europe/Rome',   lat: 41.90, lon: 12.50, tipico: '4–13 °C', idioma: 'it' },
    { nome: 'Assis',    pagina: 'roteiros/assis.html',    inicio: '2027-01-02', fim: '2027-01-03', fuso: 'Europe/Rome',   lat: 43.07, lon: 12.62, tipico: '1–10 °C', idioma: 'it' },
    { nome: 'Florença', pagina: 'roteiros/florenca.html', inicio: '2027-01-03', fim: '2027-01-07', fuso: 'Europe/Rome',   lat: 43.77, lon: 11.26, tipico: '2–11 °C', idioma: 'it' },
    { nome: 'Veneza',   pagina: 'roteiros/veneza.html',   inicio: '2027-01-06', fim: '2027-01-06', fuso: 'Europe/Rome',   lat: 45.44, lon: 12.32, tipico: '0–7 °C', idioma: 'it' },
    { nome: 'Paris',    pagina: 'roteiros/paris.html',    inicio: '2027-01-07', fim: '2027-01-11', fuso: 'Europe/Paris',  lat: 48.86, lon: 2.35,  tipico: '3–8 °C', idioma: 'fr' },
    { nome: 'Lisboa',   pagina: 'roteiros/lisboa.html',   inicio: '2027-01-11', fim: '2027-01-16', fuso: 'Europe/Lisbon', lat: 38.72, lon: -9.14, tipico: '8–15 °C', idioma: 'pt' }
  ]
};


/* ---------- 2. DATAS E HORAS EM OUTRO FUSO ----------
   O celular pode estar no horário do Brasil, mas queremos saber
   que dia/hora é em Roma ou Lisboa. Intl.DateTimeFormat faz
   essa conversão. */

// Devolve a data de hoje num fuso, como texto "2026-12-30".
function dataEm(fuso) {
  // 'en-CA' é um truque: esse formato já escreve ano-mês-dia.
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(new Date());
}

// Devolve a hora atual num fuso, como texto "13:30".
function horaEm(fuso) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(new Date());
}

// Transforma "2026-12-30" em "30/12".
function diaMes(dataISO) {
  return dataISO.slice(8, 10) + '/' + dataISO.slice(5, 7);
}

// Diz em qual cidade estamos numa data. Em dia de viagem entre
// duas cidades, vale a cidade de destino (a última da lista).
// Veneza é bate-volta: aparece porque vem depois de Florença.
function cidadeDoDia(dataISO) {
  let encontrada = null;
  for (const cidade of VIAGEM.cidades) {
    if (dataISO >= cidade.inicio && dataISO <= cidade.fim) {
      encontrada = cidade;
    }
  }
  return encontrada;   // null = fora das datas da viagem
}


/* ---------- 3. CHECKLIST QUE LEMBRA AS MARCAÇÕES ----------
   localStorage é uma "gavetinha" do navegador: guarda dados que
   continuam lá mesmo depois de fechar a página. Cada aparelho
   tem a sua gaveta, então as marcações NÃO aparecem no celular
   dos outros viajantes.

   Como usar no HTML:
     <div id="minha-lista">
       <label><input type="checkbox"> Passaporte</label>
       ...
       <p data-contador></p>
       <progress></progress>
     </div>
   e no JavaScript:  ativarChecklist('minha-lista', 'nome-da-gaveta');
*/
function ativarChecklist(idDaLista, chave) {
  const lista = document.getElementById(idDaLista);
  const caixas = [...lista.querySelectorAll('input[type=checkbox]')];
  const contador = lista.querySelector('[data-contador]');
  const barra = lista.querySelector('progress');

  // Lê o que estava guardado (ou uma lista vazia).
  let marcadas = [];
  try {
    marcadas = JSON.parse(localStorage.getItem(chave)) || [];
  } catch (erro) {
    // Alguns navegadores bloqueiam o localStorage (modo anônimo).
  }

  function atualizarContagem() {
    const feitas = caixas.filter(c => c.checked).length;
    if (contador) contador.textContent = feitas + ' de ' + caixas.length + ' concluídos';
    if (barra) { barra.max = caixas.length; barra.value = feitas; }
  }

  caixas.forEach((caixa, posicao) => {
    // Se nada foi guardado para esta caixa, vale o que veio no HTML
    // (ex.: "Passagem adquirida" já vem marcada com "checked").
    if (marcadas[posicao] !== undefined && marcadas[posicao] !== null) {
      caixa.checked = Boolean(marcadas[posicao]);
    }
    // "onchange" roda toda vez que a caixa é marcada/desmarcada.
    caixa.onchange = () => {
      marcadas[posicao] = caixa.checked;
      try { localStorage.setItem(chave, JSON.stringify(marcadas)); } catch (erro) {}
      atualizarContagem();
    };
  });
  atualizarContagem();
}


/* ---------- 4. RELÓGIOS DAS CIDADES ---------- */
function mostrarRelogios(idDoElemento) {
  const lugares = [
    ['Natal', 'America/Fortaleza'],
    ['Lisboa', 'Europe/Lisbon'],
    ['Roma', 'Europe/Rome'],
    ['Paris', 'Europe/Paris']
  ];
  const elemento = document.getElementById(idDoElemento);

  function desenhar() {
    // Monta um pedaço de HTML para cada lugar e junta tudo.
    elemento.innerHTML = lugares.map(([nome, fuso]) =>
      '<div class="cartao"><span class="grande">' + horaEm(fuso) + '</span><br>' + nome + '</div>'
    ).join('');
  }
  desenhar();
  setInterval(desenhar, 30000);   // redesenha a cada 30 segundos
}


/* ---------- 5. COTAÇÃO DO EURO E CONVERSOR ----------
   "fetch" pede dados a outro site pela internet. O Frankfurter é
   um serviço gratuito que informa a cotação do Banco Central
   Europeu. "async/await" faz o código ESPERAR a resposta. */
const emReais = valor => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

async function mostrarCotacaoEuro() {
  const campoCotacao = document.getElementById('cotacao');
  const campoValor = document.getElementById('valor-euros');
  const resultado = document.getElementById('valor-reais');

  function converter() {
    const cotacao = Number(campoCotacao.value);
    const euros = Number(campoValor.value);
    resultado.textContent = (cotacao > 0 && euros >= 0) ? emReais(cotacao * euros) : '—';
  }
  campoCotacao.oninput = converter;   // recalcula a cada tecla
  campoValor.oninput = converter;

  try {
    const resposta = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=BRL');
    if (!resposta.ok) throw new Error('resposta inválida');
    const dados = await resposta.json();
    const valor = dados.rates.BRL;
    document.getElementById('euro-hoje').textContent = '€ 1 = ' + emReais(valor);
    document.getElementById('euro-estado').textContent =
      'Banco Central Europeu · ' + dados.date.split('-').reverse().join('/') + ' · sem IOF e tarifas';
    if (!campoCotacao.value) campoCotacao.value = valor.toFixed(4);
  } catch (erro) {
    document.getElementById('euro-hoje').textContent = 'Indisponível';
    document.getElementById('euro-estado').textContent = 'Sem conexão. Digite a cotação manualmente.';
  }
  converter();
}


/* ---------- 6. PREVISÃO DO TEMPO ----------
   O Open-Meteo dá a previsão de até 16 dias à frente. Antes disso,
   mostramos a temperatura típica da época (guardada em VIAGEM). */
async function previsaoDaCidade(cidade) {
  const url = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + cidade.lat + '&longitude=' + cidade.lon
    + '&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max'
    + '&timezone=' + encodeURIComponent(cidade.fuso) + '&forecast_days=16';
  try {
    const resposta = await fetch(url);
    if (!resposta.ok) throw new Error('resposta inválida');
    const dia = (await resposta.json()).daily;

    // Procura, entre os 16 dias, os que caem na estadia da cidade.
    const linhas = [];
    dia.time.forEach((data, i) => {
      if (data >= cidade.inicio && data <= cidade.fim && dia.temperature_2m_max[i] != null) {
        linhas.push(diaMes(data) + ': ' + Math.round(dia.temperature_2m_min[i]) + '–'
          + Math.round(dia.temperature_2m_max[i]) + ' °C · chuva '
          + (dia.precipitation_probability_max[i] ?? '—') + '%');
      }
    });
    if (linhas.length) return { texto: linhas.join('\n'), previsao: true };
  } catch (erro) {
    // Sem internet: cai na referência típica abaixo.
  }
  return { texto: cidade.tipico, previsao: false };
}
