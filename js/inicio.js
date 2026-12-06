/* ============================================================
   inicio.js — o que só a página inicial faz.
   Usa as funções de comum.js (que é carregado antes).
   ============================================================ */


/* ---------- 1. ANTES, DURANTE OU DEPOIS DA VIAGEM? ---------- */
const hoje = dataEm('Europe/Rome');          // ex.: "2026-12-30"
const ultimaCidade = VIAGEM.cidades[VIAGEM.cidades.length - 1];
const cidadeDeHoje = cidadeDoDia(hoje);

if (cidadeDeHoje) {
  // DURANTE: mostra a cidade de hoje e o link para o dia certo.
  // Os dias, nas páginas das cidades, terão id="dia-2026-12-30".
  document.getElementById('durante').hidden = false;
  document.getElementById('hoje-data').textContent = 'Hoje · ' + diaMes(hoje);
  document.getElementById('hoje-cidade').textContent = cidadeDeHoje.nome;
  document.getElementById('hoje-link').href = cidadeDeHoje.pagina + '#dia-' + hoje;
} else if (hoje > ultimaCidade.fim) {
  // DEPOIS
  document.getElementById('depois').hidden = false;
} else {
  // ANTES: contagem regressiva, atualizada a cada segundo.
  document.getElementById('antes').hidden = false;
  const partida = Date.parse(VIAGEM.partida);

  function contar() {
    // Quantos segundos faltam (nunca menos que zero).
    const s = Math.max(0, Math.floor((partida - Date.now()) / 1000));
    const doisDigitos = n => String(n).padStart(2, '0');   // 7 → "07"
    document.getElementById('dias').textContent = doisDigitos(Math.floor(s / 86400));
    document.getElementById('horas').textContent = doisDigitos(Math.floor(s / 3600) % 24);
    document.getElementById('minutos').textContent = doisDigitos(Math.floor(s / 60) % 60);
    document.getElementById('segundos').textContent = doisDigitos(s % 60);
  }
  contar();
  setInterval(contar, 1000);
}


/* ---------- 2. RADAR: EURO, TEMPO E RELÓGIOS ---------- */
mostrarCotacaoEuro();
mostrarRelogios('relogios');

async function mostrarTempo() {
  const lista = document.getElementById('clima-lista');
  let algumaPrevisao = false;

  // Veneza fica de fora: é bate-volta e o tempo é parecido com o de Florença.
  for (const cidade of VIAGEM.cidades.filter(c => c.nome !== 'Veneza')) {
    const resultado = await previsaoDaCidade(cidade);
    if (resultado.previsao) algumaPrevisao = true;
    const p = document.createElement('p');
    p.innerHTML = '<strong>' + cidade.nome + '</strong> · <span class="discreto">'
      + diaMes(cidade.inicio) + ' a ' + diaMes(cidade.fim) + '</span><br>';
    // textContent (e não innerHTML) para o texto vindo da internet:
    // assim ele nunca é tratado como código.
    const texto = document.createElement('span');
    texto.textContent = resultado.texto;
    texto.style.whiteSpace = 'pre-line';
    p.append(texto);
    lista.append(p);
  }
  document.getElementById('clima-estado').textContent = algumaPrevisao
    ? 'Previsão Open-Meteo (sujeita a mudanças). Cidades sem previsão mostram a média da época.'
    : 'Média típica da época. A previsão aparece cerca de 16 dias antes de cada cidade.';
}
mostrarTempo();


/* ---------- 3. CHECKLISTS ---------- */
// Embarque: uma "gaveta" diferente para cada viajante.
const escolhaViajante = document.getElementById('viajante');
function checklistDoViajante() {
  ativarChecklist('lista-embarque', 'eurotrip27-embarque-' + escolhaViajante.value);
}
escolhaViajante.onchange = checklistDoViajante;
checklistDoViajante();

ativarChecklist('lista-preparativos', 'eurotrip27-preparativos');
