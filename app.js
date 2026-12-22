// Painel de Orientação
// O código não contém nenhum dado de aluno. Os dados ficam em dados.json,
// num repositório PRIVADO, lidos e gravados pela API do GitHub.

const ARQUIVO = 'dados.json';
const API = 'https://api.github.com';
const NIVEIS = ['IC', 'Mestrado', 'Doutorado'];
const BOLSAS = ['FAPESP', 'CAPES', 'CNPq', 'Empresa', 'Sem bolsa'];
const STATUS = ['Não iniciada', 'Em andamento', 'Concluída'];
const GERAL = ['Atrasado', 'Prazo próximo', 'No prazo', 'Sem plano'];
const DIAS_AVISO = 30;
const CLASSE_ST = { 'Não iniciada': 'espera', 'Em andamento': 'perto', 'Concluída': 'ok' };

// Roteiro único dos planos: vale para o cadastro, a página do aluno e o Word.
const SECOES = [
  { id: 'objetivo', nome: 'Objetivo', dica: 'O que o projeto propõe e com o que será comparado.' },
  { id: 'dados', nome: 'Sistema de teste e dados', dica: 'Sistema simulado, bases de dados, representações de entrada.' },
  { id: 'metodo', nome: 'Método proposto', dica: 'Modelo ou técnica que o aluno vai desenvolver.' },
  { id: 'comparacao', nome: 'Métodos de comparação', dica: 'Métodos clássicos, baselines ou estratégias concorrentes.' },
  { id: 'experimentos', nome: 'Experimentos computacionais', dica: 'Cenários, número de seeds, métricas e tabelas.' },
  { id: 'referencias', nome: 'Referências', dica: 'Uma por linha.' }
];
const MODELOS = {
  IC: [['Revisão bibliográfica', ['Levantar os trabalhos relacionados.', 'Montar uma tabela com o que cada trabalho fez ou não fez.'], 'Tabela comparativa dos trabalhos.'], ['Preparação dos dados ou simulações', [], ''], ['Relatório parcial', ['Escrever o relatório com os resultados até o momento.'], 'Relatório parcial entregue.'], ['Implementação e testes', [], ''], ['Relatório final', ['Escrever o relatório final.'], 'Relatório final entregue.']],
  Mestrado: [['Revisão bibliográfica', ['Descrever em que cada método se baseia e quais dados de entrada usa.', 'Levantar como cada método foi validado e quais cenários foram testados.', 'Montar uma tabela com o que cada trabalho fez ou não fez.'], 'Tabela comparativa dos trabalhos.'], ['Modelagem e base de dados', [], ''], ['Implementação dos métodos de comparação', [], ''], ['Escrita da qualificação', ['Escrever o texto de qualificação com base nas atividades anteriores.'], 'Texto de qualificação.'], ['Exame de qualificação', ['Preparar a apresentação e realizar o exame.'], 'Exame realizado.'], ['Desenvolvimento do método proposto', [], ''], ['Escrita de artigo para journal', [], 'Artigo escrito para submissão.'], ['Escrita da dissertação', ['Complementar o texto da qualificação com as atividades posteriores.'], 'Texto da dissertação.'], ['Defesa da dissertação', ['Preparar a apresentação e realizar a defesa.'], 'Dissertação defendida.']]
};
MODELOS.Doutorado = MODELOS.Mestrado.map(m => m.map(x => typeof x === 'string' ? x.replace('dissertação', 'tese').replace('Dissertação', 'Tese') : x));

/* ---------- utilidades ---------- */

const $ = s => document.querySelector(s);

function h(tag, props, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat(9)) if (f != null && f !== false) e.append(f);
  return e;
}

const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ehData = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const dia = s => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d) / 864e5; };
const hoje = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const hojeISO = () => new Date(hoje() * 864e5).toISOString().slice(0, 10);
const fmt = s => ehData(s) ? s.split('-').reverse().join('/') : '';
const nDias = n => n + (n === 1 ? ' dia' : ' dias');
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- regras (as mesmas da planilha) ---------- */

function situacao(e) {
  if (e.status === 'Concluída') return { tipo: 'ok', texto: 'Concluída' };
  if (!e.nome || !ehData(e.fim)) return { tipo: 'nada', texto: 'Sem prazo' };
  const t = hoje(), fim = dia(e.fim);
  if (fim < t) return { tipo: 'ruim', texto: 'Atrasada há ' + nDias(t - fim) };
  if (ehData(e.inicio) && dia(e.inicio) > t) return { tipo: 'espera', texto: 'Começa em ' + nDias(dia(e.inicio) - t) };
  return { tipo: 'perto', texto: fim === t ? 'Vence hoje' : 'Vence em ' + nDias(fim - t) };
}

const numero = (a, e) => a.etapas.indexOf(e) + 1 + '. ' + (e.nome || 'Sem nome');
const etapaAtual = a => a.etapas.find(e => e.nome && e.status !== 'Concluída');

function statusGeral(a) {
  if (!a.etapas.length) return 'Sem plano';
  if (a.etapas.some(e => situacao(e).tipo === 'ruim')) return 'Atrasado';
  const at = etapaAtual(a);
  if (at && ehData(at.fim) && dia(at.fim) - hoje() <= DIAS_AVISO) return 'Prazo próximo';
  return 'No prazo';
}

function diasReuniao(a) {
  const ds = a.reunioes.map(r => r.data).filter(ehData).sort();
  return ds.length ? hoje() - dia(ds[ds.length - 1]) : null;
}

/* ---------- formato dos dados ---------- */

const texto = v => typeof v === 'string' ? v : '';
const data = v => ehData(v) ? v : '';
const lista = v => Array.isArray(v) ? v : [];

// O número da atividade vem da posição na lista, então sai do nome.
const limparEtapa = e => ({
  id: texto(e.id) || novoId('e'), nome: texto(e.nome).replace(/^\s*\d+\s*[.)]\s+/, ''), inicio: data(e.inicio), fim: data(e.fim),
  status: STATUS.includes(e.status) ? e.status : STATUS[0], descricao: texto(e.descricao),
  tarefas: lista(e.tarefas).map(t => typeof t === 'string' ? { texto: t } : t || {}).filter(t => texto(t.texto).trim()).map(t => ({ id: texto(t.id) || novoId('t'), texto: texto(t.texto).trim(), feita: t.feita === true })),
  resultado: texto(e.resultado), pergunta: texto(e.pergunta)
});
const limparPlano = p => Object.fromEntries(SECOES.map(s => [s.id, texto(p && p[s.id])]));

function limpar(d) {
  if (!d || !Array.isArray(d.alunos)) throw new Error('Este arquivo não tem o formato do painel: falta a lista de alunos.');
  return {
    ...d, versao: 1, orientador: texto(d.orientador), instituicao: texto(d.instituicao),
    alunos: d.alunos.map(a => ({
      ...a, id: texto(a.id) || novoId('a'), nome: texto(a.nome), nivel: texto(a.nivel), bolsa: texto(a.bolsa),
      tema: texto(a.tema), proximoMarco: texto(a.proximoMarco), dataMarco: data(a.dataMarco),
      qualificacao: data(a.qualificacao), defesa: data(a.defesa), observacoes: texto(a.observacoes),
      plano: limparPlano(a.plano), etapas: lista(a.etapas).map(limparEtapa),
      reunioes: lista(a.reunioes).map(r => ({
        id: texto(r.id) || novoId('r'), data: data(r.data), feito: texto(r.feito), travou: texto(r.travou),
        proximos: texto(r.proximos), decisoes: texto(r.decisoes)
      }))
    }))
  };
}

/* ---------- GitHub ---------- */

const CHAVE = 'orientacao.acesso';
let acesso = null, dados = null, sha = null, lidoEm = 0;

// A chave do GitHub só é gravada criptografada (AES-GCM) com uma senha que não fica
// guardada em lugar nenhum. A chave aberta existe apenas na memória desta aba.
const VOLTAS = 600000, SENHA_MIN = 10, OCIOSO_MIN = 20;
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const deb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));

async function derivar(senha, sal, voltas) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: voltas }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
function lerCofre() {
  try { const v = JSON.parse(localStorage.getItem(CHAVE)); return v && v.repo ? v : null; } catch { return null; }
}
async function fecharCofre(v, senha) {
  const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const cifra = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derivar(senha, sal, VOLTAS), new TextEncoder().encode(v.token));
  try { localStorage.setItem(CHAVE, JSON.stringify({ repo: v.repo, voltas: VOLTAS, sal: b64(sal), iv: b64(iv), cifra: b64(cifra) })); }
  catch { throw new Falha('Este navegador não deixou guardar a chave. Desmarque “Lembrar neste aparelho” para entrar mesmo assim.', 7); }
}
async function abrirCofre(c, senha) {
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deb64(c.iv) }, await derivar(senha, deb64(c.sal), c.voltas), deb64(c.cifra))); }
  catch { throw new Falha('Senha incorreta.', 8); }
}
function esquecer() { try { localStorage.removeItem(CHAVE); sessionStorage.removeItem(CHAVE); } catch {} }

const camposSenha = () => [
  campo('Senha do painel', entrada('senha', '', { type: 'password', autocomplete: 'new-password' })),
  campo('Repita a senha', entrada('senha2', '', { type: 'password', autocomplete: 'new-password' }))];
function conferirSenha(f) {
  const a = f.get('senha') || '', b = f.get('senha2') || '';
  if (a.length < SENHA_MIN) throw new Falha('A senha precisa ter pelo menos ' + SENHA_MIN + ' caracteres.', 5);
  if (a !== b) throw new Falha('As duas senhas não são iguais.', 5);
  return a;
}

// Recarregar a página apaga da memória a chave e os dados.
const bloquear = () => fila.finally(() => location.reload());

class Falha extends Error { constructor(m, codigo) { super(m); this.codigo = codigo; } }

async function gh(caminho, opcoes = {}) {
  let r;
  try {
    r = await fetch(API + caminho, {
      ...opcoes, cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + acesso.token, 'X-GitHub-Api-Version': '2022-11-28' }
    });
  } catch { throw new Falha('Sem conexão com o GitHub. Verifique a internet e tente de novo.', 0); }
  if (r.ok) return r.json();
  const m = {
    401: 'O GitHub recusou a chave: ela está errada, venceu ou foi apagada. Crie outra e entre de novo em Configurações.',
    403: 'A chave não tem permissão para isso, ou o limite de acessos do GitHub foi atingido. Confira se ela tem “Contents: Read and write”.',
    404: 'Não encontrado no GitHub.'
  };
  throw new Falha(m[r.status] || 'O GitHub respondeu com o erro ' + r.status + '. Tente de novo em instantes.', r.status);
}

const paraB64 = s => { let b = ''; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b); };
const deB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function conferirRepo() {
  let r;
  try { r = await gh('/repos/' + acesso.repo); }
  catch (e) {
    if (e.codigo === 404) throw new Falha('Repositório “' + acesso.repo + '” não encontrado. Confira o nome e se a chave dá acesso a ele.', 404);
    throw e;
  }
  if (r.private !== true) throw new Falha('O repositório “' + acesso.repo + '” é público. Para proteger os dados dos alunos, o painel só funciona com um repositório privado.', 1);
}

// Devolve false quando o arquivo ainda não existe.
async function carregar() {
  let c;
  try { c = await gh('/repos/' + acesso.repo + '/contents/' + ARQUIVO); }
  catch (e) { if (e.codigo === 404) { sha = null; dados = null; return false; } throw e; }
  if (c.encoding !== 'base64') c = { ...await gh('/repos/' + acesso.repo + '/git/blobs/' + c.sha), sha: c.sha };
  let lido;
  try { lido = JSON.parse(deB64(c.content)); }
  catch { throw new Falha('O arquivo ' + ARQUIVO + ' está corrompido. Recupere uma versão anterior pelo histórico do repositório.', 2); }
  dados = limpar(lido); sha = c.sha; lidoEm = Date.now();
  return true;
}

async function gravar(novo, mensagem) {
  const r = await gh('/repos/' + acesso.repo + '/contents/' + ARQUIVO, {
    method: 'PUT',
    body: JSON.stringify({ message: mensagem, content: paraB64(JSON.stringify(novo, null, 1) + '\n'), ...(sha ? { sha } : {}) })
  });
  dados = novo; sha = r.content.sha; lidoEm = Date.now();
}

// Toda alteração é uma função aplicada sobre a versão mais recente. Se outro
// aparelho gravou antes, o painel relê o arquivo e reaplica só esta alteração.
let fila = Promise.resolve();
function alterar(mensagem, fn) {
  const tarefa = async () => {
    for (let i = 0; ; i++) {
      const c = structuredClone(dados);
      fn(c);
      try { await gravar(c, mensagem); return; }
      catch (e) {
        if (!(e.codigo === 409 || e.codigo === 422) || i >= 3) throw e;
        if (!await carregar()) throw new Falha('O arquivo de dados foi apagado do repositório.', 3);
      }
    }
  };
  const p = fila.then(tarefa);
  fila = p.catch(() => {});
  return p;
}

const sumiu = () => new Falha('Este item foi apagado em outro aparelho. Recarregue a página.', 4);
const achar = (l, id) => { const x = l.find(v => v.id === id); if (!x) throw sumiu(); return x; };

/* ---------- avisos e janelas ---------- */

let tAviso;
function avisar(m, ruim) {
  const a = $('#aviso');
  a.textContent = m; a.className = 'visivel' + (ruim ? ' ruim' : '');
  clearTimeout(tAviso); tAviso = setTimeout(() => { a.className = ''; }, ruim ? 9000 : 2600);
}

function janela(titulo, corpo, rotulo, acao, extra = {}) {
  const erro = h('p', { class: 'erro', role: 'alert' });
  const ok = h('button', { type: 'submit', class: extra.perigo ? 'botao perigo' : 'botao cheio' }, rotulo);
  const cancelar = h('button', { type: 'button', class: 'botao', onclick: () => fechar() }, 'Cancelar');
  const form = h('form', { novalidate: true }, h('h2', {}, titulo), corpo, erro, h('div', { class: 'acoes' }, extra.esquerda, h('span', { class: 'folga' }), cancelar, ok));
  const d = h('dialog', {}, form);
  let ocupado = false, mexeu = false;
  const fechar = () => { if (!ocupado) d.close(); };
  form.addEventListener('input', () => { mexeu = true; });
  // Clique fora só fecha se nada foi digitado, para não perder texto.
  d.addEventListener('mousedown', ev => { if (ev.target === d && !mexeu) fechar(); });
  d.addEventListener('cancel', ev => { if (ocupado) ev.preventDefault(); });
  d.addEventListener('close', () => d.remove());
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (ocupado) return;
    erro.textContent = ''; ocupado = true; ok.disabled = true;
    const antes = ok.textContent; ok.textContent = extra.ocupado || 'Salvando…';
    try { await acao(new FormData(form)); ocupado = false; d.close(); }
    catch (e) { ocupado = false; erro.textContent = e.message; ok.disabled = false; ok.textContent = antes; }
  });
  document.body.append(d); d.showModal();
  return d;
}

const campo = (rotulo, controle, classe) => h('label', { class: 'campo ' + (classe || '') }, h('span', {}, rotulo), controle);
const entrada = (nome, valor, props) => h('input', { name: nome, value: valor || '', ...props });
const area = (nome, valor, linhas = 3) => h('textarea', { name: nome, rows: linhas, value: valor || '' });
function escolha(nome, valor, opcoes, vazio) {
  const s = h('select', { name: nome }, vazio && h('option', { value: '' }, vazio),
    (valor && !opcoes.includes(valor) ? [valor, ...opcoes] : opcoes).map(o => h('option', { value: o }, o)));
  s.value = valor || (vazio ? '' : opcoes[0]);
  return s;
}
const ler = (f, n) => (f.get(n) || '').toString().trim();

const baixar = (nome, obj) => baixarBlob(nome, new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }));
function baixarBlob(nome, blob) {
  const u = URL.createObjectURL(blob);
  const a = h('a', { href: u, download: nome }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

async function lerJSON(arquivo) {
  if (!arquivo || !arquivo.size) throw new Falha('Escolha um arquivo.', 5);
  try { return JSON.parse(await arquivo.text()); } catch { throw new Falha('Este arquivo não é um JSON válido.', 5); }
}

/* ---------- entrada ---------- */

function telaEntrar(mensagem) {
  $('#topo').hidden = true;
  const dono = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';
  const erro = h('p', { class: 'erro', role: 'alert' }, mensagem || '');
  const ok = h('button', { class: 'botao cheio', type: 'submit' }, 'Entrar');
  const lembrar = h('input', { type: 'checkbox', name: 'lembrar', checked: true });
  const comSenha = h('div', { class: 'senhas' }, h('p', {}, 'Crie a senha que você vai digitar para abrir o painel neste aparelho.'), camposSenha());
  lembrar.addEventListener('change', () => { comSenha.hidden = !lembrar.checked; });
  const form = h('form', { class: 'entrar', novalidate: true },
    h('h1', {}, 'Painel de Orientação'),
    h('p', {}, 'Os dados dos alunos ficam no seu repositório privado do GitHub. Informe onde eles estão e a chave de acesso.'),
    campo('Repositório dos dados', entrada('repo', (acesso && acesso.repo) || (dono ? dono + '/orientacao-dados' : ''), { placeholder: 'usuario/orientacao-dados', autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false' })),
    campo('Chave de acesso', entrada('token', '', { type: 'password', placeholder: 'github_pat_…', autocomplete: 'off' })),
    h('label', { class: 'marcar' }, lembrar, 'Lembrar neste aparelho, com senha'), comSenha,
    h('p', { class: 'nota' }, 'Em computador compartilhado, desmarque: nada fica guardado e a chave será pedida de novo.'),
    erro, ok);
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = new FormData(form);
    const repo = ler(f, 'repo').replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/*$/, '');
    const token = ler(f, 'token');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { erro.textContent = 'Escreva o repositório no formato usuario/nome.'; return; }
    if (!token) { erro.textContent = 'Cole a chave de acesso.'; return; }
    let senha = null;
    if (lembrar.checked) try { senha = conferirSenha(f); } catch (e) { erro.textContent = e.message; return; }
    ok.disabled = true; ok.textContent = 'Entrando…'; erro.textContent = '';
    acesso = { repo, token };
    try {
      await conferirRepo();
      const tem = await carregar();
      esquecer(); if (senha) await fecharCofre(acesso, senha);
      if (tem) desenhar(); else telaPrimeira();
    } catch (e) { erro.textContent = e.message; ok.disabled = false; ok.textContent = 'Entrar'; }
  });
  $('#tela').replaceChildren(form);
}

function telaSenha(cofre) {
  $('#topo').hidden = true;
  const erro = h('p', { class: 'erro', role: 'alert' }), ok = h('button', { class: 'botao cheio', type: 'submit' }, 'Abrir painel');
  const senha = entrada('senha', '', { type: 'password', autocomplete: 'current-password' });
  const form = h('form', { class: 'entrar', novalidate: true }, h('h1', {}, 'Painel de Orientação'), campo('Senha', senha), erro,
    h('div', { class: 'acoes' }, ok, h('button', { type: 'button', class: 'botao', onclick: () => janela('Entrar sem a senha', h('p', {}, 'A senha não pode ser recuperada. Este aparelho esquece a chave guardada, e você entra de novo com a chave do GitHub e cria outra senha. Os dados dos alunos não são afetados.'),
      'Entrar com a chave', async () => { esquecer(); acesso = { repo: cofre.repo, token: '' }; telaEntrar(); }) }, 'Esqueci a senha')));
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    ok.disabled = true; ok.textContent = 'Abrindo…'; erro.textContent = '';
    try { acesso = { repo: cofre.repo, token: await abrirCofre(cofre, senha.value) }; }
    catch (e) { erro.textContent = e.message; ok.disabled = false; ok.textContent = 'Abrir painel'; senha.select(); return; }
    await abrir();
  });
  $('#tela').replaceChildren(form); senha.focus();
}

// Quem usava a versão sem senha tinha a chave guardada aberta: cria a senha e troca.
function telaCriarSenha(antigo) {
  $('#topo').hidden = true;
  const erro = h('p', { class: 'erro', role: 'alert' }), ok = h('button', { class: 'botao cheio', type: 'submit' }, 'Criar senha e abrir');
  const form = h('form', { class: 'entrar', novalidate: true }, h('h1', {}, 'Crie uma senha para o painel'),
    h('p', {}, 'A partir de agora, este aparelho só abre os dados dos alunos com a senha.'), camposSenha(), erro, ok);
  form.addEventListener('submit', async ev => {
    ev.preventDefault(); erro.textContent = '';
    try { const p = conferirSenha(new FormData(form)); ok.disabled = true; esquecer(); await fecharCofre(antigo, p); acesso = { repo: antigo.repo, token: antigo.token }; }
    catch (e) { erro.textContent = e.message; ok.disabled = false; return; }
    await abrir();
  });
  $('#tela').replaceChildren(form);
}

function telaPrimeira() {
  $('#topo').hidden = true;
  const erro = h('p', { class: 'erro', role: 'alert' });
  const arq = h('input', { type: 'file', accept: '.json,application/json', name: 'arquivo' });
  const criar = async (obter, botao) => {
    erro.textContent = ''; botao.disabled = true;
    try { sha = null; await gravar(limpar(await obter()), 'Cria os dados do painel'); location.hash = '#/'; desenhar(); avisar('Dados gravados no repositório'); }
    catch (e) { erro.textContent = e.message; botao.disabled = false; }
  };
  $('#tela').replaceChildren(h('section', { class: 'entrar' },
    h('h1', {}, 'Conectado. Falta trazer os dados'),
    h('p', {}, 'O repositório ', h('b', {}, acesso.repo), ' ainda não tem o arquivo ' + ARQUIVO + '. Escolha o arquivo com os dados da planilha.'),
    campo('Arquivo de dados', arq), erro,
    h('div', { class: 'acoes' },
      h('button', { class: 'botao cheio', onclick: ev => criar(() => lerJSON(arq.files[0]), ev.currentTarget) }, 'Importar dados'),
      h('button', { class: 'botao', onclick: ev => criar(async () => ({ alunos: [] }), ev.currentTarget) }, 'Começar vazio'))));
}

/* ---------- painel ---------- */

const filtro = { busca: '', nivel: '', status: '' };
const CLASSE = { 'Atrasado': 'ruim', 'Prazo próximo': 'perto', 'No prazo': 'ok', 'Sem plano': 'nada' };
const selo = (tipo, t) => h('span', { class: 'selo ' + tipo }, t);

function telaPainel() {
  const corpo = h('tbody'), vazio = h('p', { class: 'vazio' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtrar por status' });

  const pintar = () => {
    const b = norm(filtro.busca);
    const base = dados.alunos.filter(a => (!filtro.nivel || a.nivel === filtro.nivel) && (!b || norm(a.nome + ' ' + a.tema).includes(b)));
    const ver = base.filter(a => !filtro.status || statusGeral(a) === filtro.status);
    chips.replaceChildren(...['', ...GERAL].map(s => {
      const n = s ? base.filter(a => statusGeral(a) === s).length : base.length;
      return h('button', { type: 'button', class: 'chip ' + (CLASSE[s] || ''), 'aria-pressed': String(filtro.status === s), onclick: () => { filtro.status = s; pintar(); } }, s || 'Todos', h('b', {}, n));
    }));
    corpo.replaceChildren(...ver.map(linha));
    vazio.textContent = ver.length ? '' : dados.alunos.length ? 'Nenhum aluno com esses filtros.' : 'Nenhum aluno ainda. Use “Novo aluno” para começar.';
  };

  const linha = a => {
    const s = statusGeral(a), at = etapaAtual(a), d = diasReuniao(a);
    const c = (rot, v, cl) => h('td', { 'data-r': rot, class: (cl || '') + (v === '' ? ' oco' : '') }, v);
    return h('tr', { onclick: ev => { if (!ev.target.closest('a')) location.hash = '#/aluno/' + a.id; } },
      h('th', { scope: 'row' }, h('a', { href: '#/aluno/' + a.id }, a.nome || 'Sem nome')),
      c('Nível', a.nivel), c('Bolsa', a.bolsa), c('Status', selo(CLASSE[s], s), 'st'),
      c('Atividade atual', at ? numero(a, at) : a.etapas.length ? 'Plano concluído' : '', 'etapa'),
      c('Prazo', at ? fmt(at.fim) : ''), c('Última reunião', d == null ? '' : d < 0 ? 'agendada' : d === 0 ? 'hoje' : 'há ' + nDias(d)),
      c(a.nivel === 'IC' ? 'Rel. parcial' : 'Qualificação', fmt(a.qualificacao)), c(a.nivel === 'IC' ? 'Rel. final' : 'Defesa', fmt(a.defesa)));
  };

  const nivel = escolha('nivel', filtro.nivel, NIVEIS, 'Todos os níveis');
  nivel.setAttribute('aria-label', 'Filtrar por nível');
  nivel.addEventListener('change', () => { filtro.nivel = nivel.value; pintar(); });
  const tela = [
    h('div', { class: 'cabeca' }, h('h1', {}, 'Alunos'), h('span', { class: 'folga' }),
      h('button', { class: 'botao cheio', onclick: () => editarFicha(null) }, 'Novo aluno')),
    h('div', { class: 'filtros' }, chips, h('span', { class: 'folga' }), nivel,
      h('input', { type: 'search', placeholder: 'Buscar nome ou tema', 'aria-label': 'Buscar nome ou tema', value: filtro.busca, oninput: ev => { filtro.busca = ev.target.value; pintar(); } })),
    h('div', { class: 'rolagem' }, h('table', { class: 'painel' },
      h('thead', {}, h('tr', {}, ['Aluno', 'Nível', 'Bolsa', 'Status', 'Atividade atual', 'Prazo da atividade', 'Última reunião', 'Qualificação ou rel. parcial', 'Defesa ou rel. final'].map(t => h('th', { scope: 'col' }, t)))), corpo)),
    vazio];
  pintar();
  return tela;
}

/* ---------- linha do tempo ---------- */

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const LARG = 46, ALT = 24;

function grafico(alunos, comNomes) {
  const ds = [hoje()];
  for (const a of alunos) {
    for (const e of a.etapas) for (const x of [e.inicio, e.fim]) if (ehData(x)) ds.push(dia(x));
    for (const x of [a.qualificacao, a.defesa]) if (ehData(x)) ds.push(dia(x));
  }
  const m0 = new Date(Math.min(...ds) * 864e5), m1 = new Date(Math.max(...ds) * 864e5);
  const ini = m0.getUTCFullYear() * 12 + m0.getUTCMonth(), n = m1.getUTCFullYear() * 12 + m1.getUTCMonth() - ini + 1;
  const x = d => { const t = new Date(d * 864e5), y = t.getUTCFullYear(), m = t.getUTCMonth(); return (y * 12 + m - ini + (t.getUTCDate() - 1) / new Date(Date.UTC(y, m + 1, 0)).getUTCDate()) * LARG; };
  const px = v => v.toFixed(1) + 'px';

  const meses = h('div', { class: 'meses' });
  for (let i = 0; i < n; i++) {
    const m = (ini + i) % 12, c = h('span', { class: m === 0 || i === 0 ? 'ano' : '' }, MESES[m], (m === 0 || i === 0) && h('b', {}, Math.floor((ini + i) / 12)));
    c.style.width = LARG + 'px'; meses.append(c);
  }
  meses.style.width = n * LARG + 'px';
  const g = h('div', { class: 'grafico' + (comNomes ? '' : ' so') }, h('div', { class: 'lin topo' }, comNomes && h('div', { class: 'quem' }), meses));

  for (const a of alunos) {
    const pista = h('div', { class: 'pista' }), fins = [];
    pista.style.width = n * LARG + 'px';
    for (const e of [...a.etapas].filter(e => ehData(e.fim)).sort((p, q) => (p.inicio || p.fim).localeCompare(q.inicio || q.fim))) {
      const i = dia(ehData(e.inicio) ? e.inicio : e.fim), f = Math.max(i, dia(e.fim)) + 1;
      let k = fins.findIndex(v => v <= i); if (k < 0) k = fins.length; fins[k] = f;
      const s = situacao(e), tipo = s.tipo === 'ruim' ? 'ruim' : CLASSE_ST[e.status];
      const dica = numero(a, e) + '\n' + fmt(e.inicio) + ' a ' + fmt(e.fim) + '\n' + e.status + (s.tipo === 'ok' ? '' : '. ' + s.texto);
      const b = h('a', { class: 'barra ' + tipo, href: '#/aluno/' + a.id, title: dica, 'aria-label': (comNomes ? a.nome + ': ' : '') + dica.replace(/\n/g, ', ') }, h('span', {}, numero(a, e)));
      b.style.left = px(x(i)); b.style.width = px(Math.max(6, x(f) - x(i) - 2)); b.style.top = 5 + k * ALT + 'px';
      pista.append(b);
    }
    const ic = a.nivel === 'IC';
    for (const [d, t] of [[a.qualificacao, ic ? 'Relatório parcial' : 'Qualificação'], [a.defesa, ic ? 'Relatório final' : 'Defesa']]) if (ehData(d)) {
      const m = h('span', { class: 'marco', role: 'img', title: t + ' em ' + fmt(d), 'aria-label': t + ' em ' + fmt(d) }, h('i', {}, t));
      m.style.left = px(x(dia(d))); m.style.top = 5 + fins.length * ALT + 'px'; pista.append(m);
    }
    const temMarco = ehData(a.qualificacao) || ehData(a.defesa);
    pista.style.minHeight = 10 + Math.max(1, fins.length + (temMarco ? 1 : 0)) * ALT + 'px';
    const risco = h('span', { class: 'hoje' }); risco.style.left = px(x(hoje())); pista.append(risco);
    g.append(h('div', { class: 'lin' }, comNomes && h('div', { class: 'quem' }, h('a', { href: '#/aluno/' + a.id }, a.nome), !a.etapas.length && h('small', {}, 'Sem plano')), pista));
  }
  const cx = h('div', { class: 'rolagem tempo', tabindex: '0', role: 'region', 'aria-label': 'Linha do tempo' }, g);
  requestAnimationFrame(() => { cx.scrollLeft = Math.max(0, x(hoje()) - LARG); });
  return cx;
}

const legenda = () => h('p', { class: 'legenda' },
  [['espera', 'Não iniciada'], ['perto', 'Em andamento'], ['ok', 'Concluída'], ['ruim', 'Atrasada']].map(([c, t]) => h('span', {}, h('i', { class: 'barra ' + c }), t)),
  h('span', {}, h('i', { class: 'marco' }), 'Qualificação, defesa ou relatório'), h('span', {}, h('i', { class: 'risco' }), 'Hoje'));

function telaLinha() {
  return [h('div', { class: 'cabeca' }, h('h1', {}, 'Linha do tempo')), legenda(),
    dados.alunos.length ? grafico(dados.alunos, true) : h('p', { class: 'vazio' }, 'Nenhum aluno ainda.')];
}

/* ---------- aluno ---------- */

const temPlano = a => a.etapas.length > 0 || SECOES.some(s => a.plano[s.id]);

function detalhes(a) {
  const ver = SECOES.filter(s => a.plano[s.id]);
  return ver.length ? h('details', { class: 'detalhes' }, h('summary', {}, 'Detalhes do projeto'),
    h('dl', {}, ver.map(s => h('div', {}, h('dt', {}, s.nome), h('dd', {}, a.plano[s.id]))))) : null;
}

const verStatus = {};
function porStatus(a, desenho) {
  const cx = h('div'), pintar = () => {
    const f = verStatus[a.id] || '', l = a.etapas.filter(e => !f || e.status === f);
    cx.replaceChildren(h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtrar atividades por status' }, ['', 'Em andamento', 'Não iniciada', 'Concluída'].map(s =>
      h('button', { type: 'button', class: 'chip', 'aria-pressed': String(f === s), onclick: () => { verStatus[a.id] = s; pintar(); } }, { '': 'Todas', 'Em andamento': 'Em andamento', 'Não iniciada': 'Não iniciadas', 'Concluída': 'Concluídas' }[s], h('b', {}, s ? a.etapas.filter(e => e.status === s).length : a.etapas.length)))),
      l.length ? h('ol', { class: 'etapas' }, l.map(desenho)) : h('p', { class: 'vazio' }, 'Nenhuma atividade com esse status.'));
  };
  pintar(); return cx;
}

/* ---------- planos ---------- */

let alunoPlanos = '';
const abertas = new Set();

function telaPlanos() {
  const quadro = h('div', { class: 'quadro' });
  const pintar = () => {
    const tudo = dados.alunos.filter(a => !alunoPlanos || a.id === alunoPlanos).flatMap(a => a.etapas.map(e => ({ a, e })));
    quadro.replaceChildren(...[['Em andamento', 'Em andamento'], ['Não iniciada', 'Não iniciadas'], ['Concluída', 'Concluídas']].map(([st, nome]) => {
      const chave = e => (st === 'Não iniciada' && e.inicio) || e.fim || '9';
      const v = tudo.filter(x => x.e.status === st).sort((p, q) => st === 'Concluída' ? q.e.fim.localeCompare(p.e.fim) : chave(p.e).localeCompare(chave(q.e)));
      const max = abertas.has(st) ? v.length : 8;
      return h('section', { class: 'coluna ' + CLASSE_ST[st] }, h('h3', {}, nome, h('b', {}, v.length)),
        h('ul', {}, v.slice(0, max).map(({ a, e }) => {
          const s = situacao(e), f = e.tarefas.filter(t => t.feita).length;
          return h('li', {}, h('a', { href: '#/aluno/' + a.id }, numero(a, e)), h('p', {}, a.nome), h('p', {}, st === 'Concluída' ? 'Prazo era ' + (fmt(e.fim) || 'indefinido') : h('span', { class: s.tipo === 'ruim' ? 'alerta' : '' }, s.texto), e.tarefas.length ? ', ' + f + ' de ' + e.tarefas.length + (e.tarefas.length === 1 ? ' tarefa' : ' tarefas') : ''));
        })),
        !v.length && h('p', { class: 'vazio' }, 'Nenhuma.'),
        v.length > max && h('button', { class: 'botao mini', onclick: () => { abertas.add(st); pintar(); } }, 'Mostrar mais ' + (v.length - max)));
    }));
  };
  const quem = h('select', { 'aria-label': 'Aluno' }, h('option', { value: '' }, 'Todos os alunos'), dados.alunos.filter(a => a.etapas.length).map(a => h('option', { value: a.id }, a.nome)));
  quem.value = alunoPlanos; if (quem.selectedIndex < 0) quem.value = alunoPlanos = '';
  quem.addEventListener('change', () => { alunoPlanos = quem.value; pintar(); });
  pintar();

  const linha = a => {
    const n = a.etapas.length, q = STATUS.map(s => a.etapas.filter(e => e.status === s).length), falta = pendencias(a);
    const barra = h('span', { class: 'progresso', role: 'img', 'aria-label': q[2] + ' concluídas, ' + q[1] + ' em andamento, ' + q[0] + ' não iniciadas' });
    for (const [k, c] of [[2, 'ok'], [1, 'perto'], [0, 'espera']]) if (q[k]) { const i = h('i', { class: c }); i.style.flexGrow = q[k]; barra.append(i); }
    return h('li', {}, h('div', { class: 'pl-n' }, h('a', { href: '#/aluno/' + a.id }, a.nome), h('small', {}, a.nivel)),
      h('div', { class: 'pl-p' }, n ? [barra, h('small', {}, q[2] + ' de ' + n + ' concluídas' + (falta.length ? '. Falta: ' + falta.join('; ') : ''))] : h('small', {}, 'Sem plano')),
      h('div', { class: 'acoes' }, h('a', { class: 'botao mini', href: '#/plano/' + a.id }, temPlano(a) ? 'Editar plano' : 'Cadastrar plano'), n > 0 && h('button', { class: 'botao mini', 'aria-label': 'Gerar Word de ' + a.nome, onclick: () => gerarWord(a) }, 'Gerar Word')));
  };
  return [h('div', { class: 'cabeca' }, h('h1', {}, 'Planos de trabalho')),
    h('section', {}, h('div', { class: 'cabeca' }, h('h2', {}, 'Atividades por status'), h('span', { class: 'folga' }), quem), quadro),
    h('section', {}, h('div', { class: 'cabeca' }, h('h2', {}, 'Plano de cada aluno')),
      dados.alunos.length ? h('ul', { class: 'planos' }, [...dados.alunos].sort((p, q) => (q.etapas.length > 0) - (p.etapas.length > 0)).map(linha)) : h('p', { class: 'vazio' }, 'Nenhum aluno ainda.'))];
}

// O que falta para o plano estar no padrão.
function pendencias(a) {
  const f = [], n = (q, um, varios) => { if (q) f.push(q === 1 ? '1 atividade ' + um : q + ' atividades ' + varios); };
  if (!a.tema) f.push('título'); if (!a.plano.objetivo) f.push('objetivo'); if (!a.plano.metodo) f.push('método proposto');
  n(a.etapas.filter(e => !e.inicio || !e.fim).length, 'sem datas', 'sem datas'); n(a.etapas.filter(e => !e.tarefas.length).length, 'sem tarefas', 'sem tarefas');
  return f;
}

function gerarWord(a) {
  const falta = pendencias(a);
  janela('Gerar plano em Word', [
    h('p', {}, 'Documento de ', h('b', {}, a.nome), ' com projeto, cronograma e tarefas de cada atividade. As observações da ficha e o diário de reuniões não entram.'),
    falta.length > 0 && h('p', { class: 'falta' }, 'Falta preencher: ' + falta.join('; ') + '. O documento pode ser gerado assim mesmo.'),
    h('div', { class: 'grade' }, campo('Orientador', entrada('orientador', dados.orientador)), campo('Instituição', entrada('instituicao', dados.instituicao))),
    h('label', { class: 'marcar' }, h('input', { type: 'checkbox', name: 'situacao' }), 'Mostrar o status atual e as tarefas já feitas')], 'Gerar Word', async f => {
    const orientador = ler(f, 'orientador'), instituicao = ler(f, 'instituicao');
    if (orientador !== dados.orientador || instituicao !== dados.instituicao) await alterar('Atualiza orientador e instituição', d => { d.orientador = orientador; d.instituicao = instituicao; });
    let m; try { m = await import('./word.js'); } catch { throw new Falha('Não foi possível carregar o gerador de Word. Verifique a internet e recarregue a página.', 6); }
    const blob = await m.gerarPlano(a, { orientador, instituicao, situacao: !!f.get('situacao'), secoes: SECOES, emissao: hojeISO() });
    baixarBlob('Plano de trabalho - ' + a.nome.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + '.docx', blob);
    avisar('Documento gerado');
  }, { ocupado: 'Gerando…' });
}

let sujo = false;

function telaEditarPlano(id) {
  const a = dados.alunos.find(v => v.id === id);
  if (!a) return [h('p', { class: 'vazio' }, 'Aluno não encontrado. ', h('a', { href: '#/planos' }, 'Voltar aos planos'))];
  const foto = x => JSON.stringify([x.tema, x.plano, x.etapas]), original = foto(a);
  const listaEl = h('ol', { class: 'cartoes' }), erro = h('p', { class: 'erro', role: 'alert' }), total = h('span', { class: 'nota' });
  const renumerar = () => { [...listaEl.children].forEach((c, i) => { c.querySelector('.num').textContent = 'Atividade ' + (i + 1); c.querySelector('[data-m="-1"]').disabled = i === 0; c.querySelector('[data-m="1"]').disabled = i === listaEl.children.length - 1; });
    total.textContent = listaEl.children.length ? '' : 'Nenhuma atividade ainda.'; modelo.hidden = listaEl.children.length > 0; };
  const mover = (li, n) => { const alvo = n < 0 ? li.previousElementSibling : li.nextElementSibling; if (!alvo) return; n < 0 ? alvo.before(li) : alvo.after(li); sujo = true; renumerar(); li.scrollIntoView({ block: 'nearest' }); };

  const cartao = e => {
    const li = h('li', {}, h('div', { class: 'ca-t' }, h('b', { class: 'num' }), h('span', { class: 'folga' }),
      h('button', { type: 'button', class: 'botao mini', 'data-m': '-1', onclick: () => mover(li, -1) }, 'Subir'), h('button', { type: 'button', class: 'botao mini', 'data-m': '1', onclick: () => mover(li, 1) }, 'Descer'),
      h('button', { type: 'button', class: 'botao mini perigo vazado', onclick: () => { li.remove(); sujo = true; renumerar(); } }, 'Retirar')),
      h('div', { class: 'grade tres' }, camposAtividade(e)));
    li.atividade = e; return li;
  };
  const adicionar = e => { listaEl.append(cartao(e)); renumerar(); };
  const modelo = h('button', { type: 'button', class: 'botao', onclick: () => { for (const [nome, t, r] of MODELOS[a.nivel] || MODELOS.Mestrado) adicionar(limparEtapa({ nome, tarefas: t, resultado: r })); sujo = true; } }, 'Começar pelo modelo de ' + (a.nivel || 'Mestrado'));

  const salvar = h('button', { type: 'submit', class: 'botao cheio' }, 'Salvar plano');
  const form = h('form', { class: 'plano', novalidate: true },
    h('section', { class: 'folha' }, h('h2', {}, 'Projeto'), campo('Título do trabalho', area('tema', a.tema, 2)),
      SECOES.map(s => h('label', { class: 'campo' }, h('span', {}, s.nome), h('small', {}, s.dica), area('s_' + s.id, a.plano[s.id], s.id === 'metodo' ? 3 : 4)))),
    h('section', {}, h('div', { class: 'cabeca' }, h('h2', {}, 'Atividades'), h('span', { class: 'folga' }), modelo), total, listaEl,
      h('button', { type: 'button', class: 'botao', onclick: () => { adicionar(limparEtapa({})); sujo = true; listaEl.lastChild.querySelector('input').focus(); } }, 'Adicionar atividade')),
    h('div', { class: 'rodape' }, erro, h('div', { class: 'acoes' }, h('span', { class: 'folga' }), h('a', { class: 'botao', href: '#/aluno/' + a.id }, 'Cancelar'), salvar)));
  a.etapas.forEach(adicionar); renumerar();
  form.addEventListener('input', () => { sujo = true; });
  form.addEventListener('submit', async ev => {
    ev.preventDefault(); erro.textContent = '';
    const f = new FormData(form), et = [];
    for (const [i, li] of [...listaEl.children].entries()) {
      try { et.push(lerAtividade(n => li.querySelector('[name="' + n + '"]').value.trim(), li.atividade)); }
      catch (e) { erro.textContent = 'Atividade ' + (i + 1) + ': ' + e.message; li.scrollIntoView({ block: 'center' }); return; }
    }
    const tema = ler(f, 'tema'), plano = Object.fromEntries(SECOES.map(s => [s.id, ler(f, 's_' + s.id)]));
    salvar.disabled = true; salvar.textContent = 'Salvando…';
    try {
      await alterar(a.nome + ': plano de trabalho atualizado', d => {
        const x = achar(d.alunos, a.id);
        if (foto(x) !== original) throw new Falha('Este plano foi alterado em outro aparelho depois que você abriu esta página. Copie o que escreveu, recarregue e refaça a alteração.', 4);
        Object.assign(x, { tema, plano, etapas: et });
      });
      sujo = false; location.hash = '#/aluno/' + a.id; avisar('Plano salvo');
    } catch (e) { erro.textContent = e.message; salvar.disabled = false; salvar.textContent = 'Salvar plano'; }
  });
  return [h('a', { class: 'voltar', href: '#/aluno/' + a.id }, a.nome), h('div', { class: 'cabeca' }, h('h1', {}, temPlano(a) ? 'Editar plano de trabalho' : 'Cadastrar plano de trabalho')), form];
}

// Os mesmos campos no cadastro do plano e na edição de uma atividade.
const camposAtividade = v => [
  campo('Nome da atividade', entrada('nome', v.nome), 'toda'), campo('Início', entrada('inicio', v.inicio, { type: 'date' })), campo('Fim', entrada('fim', v.fim, { type: 'date' })), campo('Status', escolha('status', v.status, STATUS)),
  h('label', { class: 'campo toda' }, h('span', {}, 'Tarefas a executar'), h('small', {}, 'Uma por linha.'), area('tarefas', (v.tarefas || []).map(t => t.texto).join('\n'), Math.min(10, Math.max(4, (v.tarefas || []).length + 1)))),
  campo('Resultado esperado', area('resultado', v.resultado, 2), 'toda'), campo('Pergunta a responder (opcional)', area('pergunta', v.pergunta, 2), 'toda'), campo('Orientações (opcional)', area('descricao', v.descricao, 2), 'toda')];

function lerAtividade(pega, antes) {
  const n = { id: antes.id || novoId('e') };
  for (const k of ['nome', 'inicio', 'fim', 'status', 'resultado', 'pergunta', 'descricao']) n[k] = pega(k);
  if (!n.nome) throw new Falha('Escreva o nome da atividade.', 5);
  if (n.inicio && n.fim && n.inicio > n.fim) throw new Falha('O fim está antes do início.', 5);
  const velhas = [...(antes.tarefas || [])];
  n.tarefas = pega('tarefas').split('\n').map(t => t.replace(/^\s*[-•*]\s+/, '').trim()).filter(Boolean).map(t => {
    const i = velhas.findIndex(v => v.texto === t); return i < 0 ? { id: novoId('t'), texto: t, feita: false } : velhas.splice(i, 1)[0];
  });
  return n;
}


function telaAluno(id) {
  const a = dados.alunos.find(v => v.id === id);
  if (!a) return [h('p', { class: 'vazio' }, 'Aluno não encontrado. ', h('a', { href: '#/' }, 'Voltar aos alunos'))];
  const ic = a.nivel === 'IC', s = statusGeral(a);
  const item = (t, v) => h('div', {}, h('dt', {}, t), h('dd', { class: v ? '' : 'oco' }, v || 'não informado'));

  const atividade = e => {
    const st = situacao(e), feitas = e.tarefas.filter(t => t.feita).length;
    const sel = escolha('', e.status, STATUS);
    sel.className = 'st-' + CLASSE_ST[e.status];
    sel.setAttribute('aria-label', 'Status de ' + e.nome);
    sel.addEventListener('change', async () => {
      const novo = sel.value; sel.disabled = true;
      try {
        await alterar(a.nome + ': ' + e.nome + ' marcada como ' + novo, d => { achar(achar(d.alunos, a.id).etapas, e.id).status = novo; });
        desenhar(true); avisar('Status salvo');
      } catch (x) { sel.value = e.status; sel.disabled = false; avisar(x.message, true); }
    });
    const tarefa = t => {
      const c = h('input', { type: 'checkbox', checked: t.feita });
      c.addEventListener('change', async () => {
        const v = c.checked; c.disabled = true;
        try {
          await alterar(a.nome + ': tarefa ' + (v ? 'feita' : 'reaberta') + ' em ' + e.nome, d => { achar(achar(achar(d.alunos, a.id).etapas, e.id).tarefas, t.id).feita = v; });
          desenhar(true); avisar(v ? 'Tarefa feita' : 'Tarefa reaberta');
        } catch (x) { c.checked = !v; c.disabled = false; avisar(x.message, true); }
      });
      return h('li', { class: t.feita ? 'feita' : '' }, h('label', {}, c, h('span', {}, t.texto)));
    };
    const extra = (r, v) => v && h('p', { class: 'desc' }, h('b', {}, r + ': '), v);
    return h('li', { class: 'etapa-l ' + st.tipo },
      h('div', { class: 'et-t' }, h('h3', {}, numero(a, e)), h('p', { class: 'datas' }, [fmt(e.inicio), fmt(e.fim)].filter(Boolean).join(' a ') || 'sem datas', e.tarefas.length ? ', ' + feitas + ' de ' + e.tarefas.length + (e.tarefas.length === 1 ? ' tarefa feita' : ' tarefas feitas') : '')),
      h('div', { class: 'et-s' }, st.tipo !== 'ok' && selo(st.tipo, st.texto), sel, h('button', { class: 'botao mini', 'aria-label': 'Editar ' + e.nome, onclick: () => editarEtapa(a, e) }, 'Editar')),
      e.tarefas.length ? h('ul', { class: 'tarefas' }, e.tarefas.map(tarefa)) : null,
      extra('Resultado esperado', e.resultado), extra('Pergunta a responder', e.pergunta), extra('Orientações', e.descricao));
  };

  const reuniao = r => h('li', {},
    h('div', { class: 'reu-t' }, h('h3', {}, fmt(r.data) || 'Sem data'), h('button', { class: 'botao mini', 'aria-label': 'Editar reunião de ' + fmt(r.data), onclick: () => editarReuniao(a, r) }, 'Editar')),
    h('dl', { class: 'reu' }, [['O que foi feito', r.feito], ['Onde travou', r.travou], ['Próximos passos', r.proximos], ['Decisões e combinados', r.decisoes]].filter(p => p[1]).map(p => h('div', {}, h('dt', {}, p[0]), h('dd', {}, p[1])))));

  return [
    h('a', { class: 'voltar', href: '#/' }, 'Todos os alunos'),
    h('div', { class: 'cabeca' }, h('h1', {}, a.nome || 'Sem nome'), selo(CLASSE[s], s), h('span', { class: 'folga' }), h('button', { class: 'botao', onclick: () => editarFicha(a) }, 'Editar ficha')),
    a.tema && h('p', { class: 'tema' }, a.tema),
    h('dl', { class: 'ficha' }, item('Nível', a.nivel), item('Bolsa', a.bolsa), item(ic ? 'Relatório parcial' : 'Qualificação', fmt(a.qualificacao)), item(ic ? 'Relatório final' : 'Defesa', fmt(a.defesa)),
      (a.proximoMarco || a.dataMarco) && item('Próximo marco', [a.proximoMarco, fmt(a.dataMarco)].filter(Boolean).join(', '))),
    a.observacoes && h('p', { class: 'obs' }, a.observacoes),
    h('section', {}, h('div', { class: 'cabeca' }, h('h2', {}, 'Plano de trabalho'), h('span', { class: 'folga' }),
      h('button', { class: 'botao', onclick: () => importarPlano(a) }, 'Importar plano'),
      a.etapas.length > 0 && h('button', { class: 'botao', onclick: () => gerarWord(a) }, 'Gerar Word'),
      h('a', { class: 'botao cheio', href: '#/plano/' + a.id }, temPlano(a) ? 'Editar plano' : 'Cadastrar plano')),
      detalhes(a),
      a.etapas.length ? [grafico([a], false), porStatus(a, atividade)] : h('p', { class: 'vazio' }, 'Nenhuma atividade cadastrada.')),
    h('section', {}, h('div', { class: 'cabeca' }, h('h2', {}, 'Diário de reuniões'), h('span', { class: 'folga' }), h('button', { class: 'botao cheio', onclick: () => editarReuniao(a, null) }, 'Nova reunião')),
      a.reunioes.length ? h('ol', { class: 'reunioes' }, [...a.reunioes].sort((p, q) => q.data.localeCompare(p.data)).map(reuniao)) : h('p', { class: 'vazio' }, 'Nenhuma reunião registrada.'))
  ];
}

function botaoApagar(rotulo, titulo, explica, mensagem, fn, depois) {
  return h('button', { type: 'button', class: 'botao perigo vazado', onclick: ev => {
    const pai = ev.target.closest('dialog');
    janela(titulo, h('p', {}, explica), 'Apagar', async () => {
      await alterar(mensagem, fn); pai.close(); if (depois) depois(); desenhar(true); avisar('Apagado');
    }, { perigo: true });
  } }, rotulo);
}

function editarFicha(a) {
  const v = a || { nivel: 'Mestrado' };
  janela(a ? 'Editar ficha' : 'Novo aluno', h('div', { class: 'grade' },
    campo('Nome', entrada('nome', v.nome), 'toda'), campo('Nível', escolha('nivel', v.nivel, NIVEIS)), campo('Bolsa', escolha('bolsa', v.bolsa, BOLSAS, 'Não informada')),
    campo('Tema', area('tema', v.tema, 2), 'toda'),
    campo('Qualificação ou relatório parcial', entrada('qualificacao', v.qualificacao, { type: 'date' })), campo('Defesa ou relatório final', entrada('defesa', v.defesa, { type: 'date' })),
    campo('Próximo marco', entrada('proximoMarco', v.proximoMarco)), campo('Data do marco', entrada('dataMarco', v.dataMarco, { type: 'date' })),
    campo('Observações', area('observacoes', v.observacoes), 'toda')), a ? 'Salvar ficha' : 'Adicionar aluno', async f => {
    const n = {}; for (const k of ['nome', 'nivel', 'bolsa', 'tema', 'qualificacao', 'defesa', 'proximoMarco', 'dataMarco', 'observacoes']) n[k] = ler(f, k);
    if (!n.nome) throw new Falha('Escreva o nome do aluno.', 5);
    const id = a ? a.id : novoId('a');
    await alterar(a ? n.nome + ': ficha atualizada' : 'Novo aluno: ' + n.nome, d => {
      if (a) Object.assign(achar(d.alunos, id), n); else if (!d.alunos.some(x => x.id === id)) d.alunos.push({ id, ...n, plano: limparPlano(), etapas: [], reunioes: [] });
    });
    if (a) desenhar(true); else location.hash = '#/aluno/' + id;
    avisar(a ? 'Ficha salva' : 'Aluno adicionado');
  }, a ? { esquerda: botaoApagar('Apagar aluno', 'Apagar ' + a.nome + '?', 'A ficha, o plano e o diário de reuniões saem do painel. A versão anterior continua no histórico do repositório.', 'Apaga aluno: ' + a.nome,
    d => { achar(d.alunos, a.id); d.alunos = d.alunos.filter(x => x.id !== a.id); }, () => { location.hash = '#/'; }) } : {});
}

function editarEtapa(a, e) {
  const onde = a.etapas.indexOf(e);
  const pos = h('select', { name: 'pos' }, a.etapas.map((_, i) => h('option', { value: String(i) }, (i + 1) + 'ª')));
  pos.value = String(onde);
  janela('Editar atividade', h('div', { class: 'grade' }, camposAtividade(e), campo('Posição no plano', pos)), 'Salvar atividade', async f => {
    const n = lerAtividade(k => ler(f, k), e), p = Number(ler(f, 'pos'));
    await alterar(a.nome + ': atividade ' + n.nome + ' atualizada', d => {
      const l = achar(d.alunos, a.id).etapas, x = achar(l, e.id);
      Object.assign(x, structuredClone(n));
      if (p !== onde) { l.splice(l.indexOf(x), 1); l.splice(p, 0, x); }
    });
    desenhar(true); avisar('Atividade salva');
  }, { esquerda: botaoApagar('Apagar', 'Apagar esta atividade?', e.nome, a.nome + ': apaga atividade ' + e.nome, d => { const x = achar(d.alunos, a.id); achar(x.etapas, e.id); x.etapas = x.etapas.filter(y => y.id !== e.id); }) });
}

function editarReuniao(a, r) {
  const v = r || { data: hojeISO() };
  janela(r ? 'Editar reunião' : 'Nova reunião', h('div', { class: 'grade' },
    campo('Data', entrada('data', v.data, { type: 'date' })), campo('O que foi feito', area('feito', v.feito), 'toda'), campo('Onde travou', area('travou', v.travou, 2), 'toda'),
    campo('Próximos passos', area('proximos', v.proximos), 'toda'), campo('Decisões e combinados', area('decisoes', v.decisoes, 2), 'toda')), 'Salvar reunião', async f => {
    const n = {}; for (const k of ['data', 'feito', 'travou', 'proximos', 'decisoes']) n[k] = ler(f, k);
    if (!n.data) throw new Falha('Escolha a data da reunião.', 5);
    const id = r ? r.id : novoId('r');
    await alterar(a.nome + ': reunião de ' + fmt(n.data), d => {
      const l = achar(d.alunos, a.id).reunioes;
      if (r) Object.assign(achar(l, id), n); else l.push({ id, ...n });
    });
    desenhar(true); avisar('Reunião salva');
  }, r ? { esquerda: botaoApagar('Apagar reunião', 'Apagar esta reunião?', 'Reunião de ' + fmt(r.data) + '.', a.nome + ': apaga reunião de ' + fmt(r.data), d => { const x = achar(d.alunos, a.id); achar(x.reunioes, r.id); x.reunioes = x.reunioes.filter(y => y.id !== r.id); }) } : {});
}

function importarPlano(a) {
  janela('Importar plano', [
    h('p', {}, a.etapas.length ? 'O plano atual de ' + a.nome + ' será substituído pelo do arquivo. O diário não é apagado.' : 'As atividades do arquivo entram no plano de ' + a.nome + '.'),
    campo('Arquivo do plano (.json)', h('input', { type: 'file', name: 'arquivo', accept: '.json,application/json' }))], a.etapas.length ? 'Substituir plano' : 'Importar plano', async f => {
    const p = await lerJSON(f.get('arquivo'));
    if (!Array.isArray(p.etapas) || !p.etapas.length) throw new Falha('Este arquivo não é um plano: falta a lista de atividades.', 5);
    if (p.aluno && norm(p.aluno) !== norm(a.nome)) throw new Falha('Este plano é de ' + p.aluno + ', não de ' + a.nome + '.', 5);
    const et = p.etapas.map(limparEtapa);
    await alterar(a.nome + ': plano de trabalho importado', d => {
      const x = achar(d.alunos, a.id); x.etapas = structuredClone(et); if (p.plano) x.plano = limparPlano(p.plano);
      for (const k of ['tema', 'observacoes']) if (typeof p[k] === 'string') x[k] = p[k];
      for (const k of ['qualificacao', 'defesa']) if (data(p[k])) x[k] = p[k];
    });
    desenhar(true); avisar('Plano importado');
  });
}

/* ---------- configurações ---------- */

function telaConfig() {
  return [h('div', { class: 'cabeca' }, h('h1', {}, 'Configurações')),
    h('section', { class: 'bloco' }, h('h2', {}, 'Dados'),
      h('p', {}, 'Os dados estão em ', h('a', { href: 'https://github.com/' + acesso.repo + '/commits/HEAD/' + ARQUIVO, target: '_blank', rel: 'noopener noreferrer' }, acesso.repo), '. Cada alteração fica no histórico, e dá para recuperar versões anteriores.'),
      h('div', { class: 'acoes' },
        h('button', { class: 'botao', onclick: () => baixar('orientacao-' + hojeISO() + '.json', dados) }, 'Baixar cópia'),
        h('button', { class: 'botao', onclick: () => janela('Restaurar de um arquivo', [h('p', {}, 'O conteúdo do arquivo substitui todos os alunos do painel. A versão atual continua no histórico do repositório.'),
          campo('Arquivo de dados (.json)', h('input', { type: 'file', name: 'arquivo', accept: '.json,application/json' }))], 'Substituir dados', async f => {
          const n = limpar(await lerJSON(f.get('arquivo')));
          await alterar('Restaura dados de um arquivo', d => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, structuredClone(n)); });
          desenhar(); avisar('Dados restaurados');
        }, { perigo: true }) }, 'Restaurar de um arquivo'))),
    h('section', { class: 'bloco' }, h('h2', {}, 'Acesso'),
      h('p', {}, lerCofre() ? 'Este aparelho abre com a sua senha. O painel se bloqueia sozinho após ' + OCIOSO_MIN + ' minutos sem uso, a não ser que haja um texto ainda não salvo.' : 'Nada está guardado neste aparelho. Ao fechar ou recarregar a página, a chave do GitHub será pedida de novo.'),
      h('div', { class: 'acoes' },
        lerCofre() && h('button', { class: 'botao', onclick: () => janela('Trocar senha', [campo('Senha atual', entrada('atual', '', { type: 'password', autocomplete: 'current-password' })), camposSenha()], 'Trocar senha', async f => {
          await abrirCofre(lerCofre(), f.get('atual') || ''); await fecharCofre(acesso, conferirSenha(f)); avisar('Senha trocada');
        }) }, 'Trocar senha'),
        h('button', { class: 'botao', onclick: () => { esquecer(); location.hash = '#/'; bloquear(); } }, 'Esquecer este aparelho')))];
}

/* ---------- navegação ---------- */

function desenhar(manter) {
  if (!dados) return;
  const y = window.scrollY, [, rota, id] = location.hash.split('/');
  sujo = false; hashAtual = location.hash;
  $('#topo').hidden = false;
  const conteudo = rota === 'linha' ? telaLinha() : rota === 'planos' ? telaPlanos() : rota === 'plano' ? telaEditarPlano(decodeURIComponent(id || '')) : rota === 'aluno' ? telaAluno(decodeURIComponent(id || '')) : rota === 'config' ? telaConfig() : telaPainel();
  $('#tela').replaceChildren(...conteudo.flat(9).filter(Boolean));
  for (const l of document.querySelectorAll('nav a')) {
    const r = l.getAttribute('href').split('/')[1];
    if (r === (rota === 'aluno' ? '' : rota === 'plano' ? 'planos' : rota || '')) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
  }
  window.scrollTo(0, manter ? y : 0);
}

let hashAtual = '';
window.addEventListener('hashchange', () => {
  if (!sujo || location.hash === hashAtual) return desenhar();
  // Plano com alterações não salvas: volta para ele e pergunta antes de sair.
  const alvo = location.hash;
  history.replaceState(null, '', hashAtual);
  if (!document.querySelector('dialog')) janela('Sair sem salvar?', h('p', {}, 'As alterações neste plano serão perdidas.'), 'Sair sem salvar', async () => { sujo = false; location.hash = alvo; }, { perigo: true });
});
window.addEventListener('beforeunload', ev => { if (sujo) ev.preventDefault(); });

// Ao voltar para o painel, busca o que foi gravado em outro aparelho.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !dados || location.hash.startsWith('#/plano/') || Date.now() - lidoEm < 30000 || document.querySelector('dialog')) return;
  const antes = sha;
  try { await fila; await carregar(); if (dados && sha !== antes && !document.querySelector('dialog')) desenhar(true); } catch {}
});

async function abrir() {
  try { await conferirRepo(); if (await carregar()) desenhar(); else telaPrimeira(); }
  catch (e) {
    if (e.codigo === 401 || e.codigo === 404 || e.codigo === 1) return telaEntrar(e.message);
    $('#tela').replaceChildren(h('section', { class: 'entrar' }, h('h1', {}, 'Não foi possível abrir os dados'), h('p', {}, e.message),
      h('div', { class: 'acoes' }, h('button', { class: 'botao cheio', onclick: abrir }, 'Tentar de novo'), h('button', { class: 'botao', onclick: () => telaEntrar() }, 'Trocar a chave'))));
  }
}

// Bloqueio por inatividade. Com texto não salvo na tela, espera.
let ultimoUso = Date.now();
for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(t, () => { ultimoUso = Date.now(); }, { passive: true, capture: true });
function vigiar() { if (dados && Date.now() - ultimoUso > OCIOSO_MIN * 60000 && !sujo && !document.querySelector('dialog')) { dados = null; $('#tela').replaceChildren(); bloquear(); } }
setInterval(vigiar, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) vigiar(); }, true);
$('#bloquear').addEventListener('click', () => bloquear());

(function iniciar() {
  let antigo = lerCofre();
  if (!antigo) try { antigo = JSON.parse(sessionStorage.getItem(CHAVE)); } catch {}
  if (antigo && antigo.cifra) return telaSenha(antigo);
  if (antigo && antigo.repo && antigo.token) return telaCriarSenha(antigo);
  telaEntrar();
})();
