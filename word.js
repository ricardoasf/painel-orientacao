// Monta o plano de trabalho em Word, no próprio navegador. Nada é enviado para fora.
// Não entram no documento: observações da ficha e diário de reuniões.
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType, BorderStyle, HeadingLevel, LevelFormat, Footer, PageNumber, VerticalAlign, TableLayoutType, TabStopType } from './word-biblioteca.js';

const VERDE = '123F3A', CLARO = 'E4EEE8', CINZA = '4C645F', FONTE = 'Calibri';
const LARGURA = 9638; // A4 com margens de 2 cm
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const fmt = s => s ? s.split('-').reverse().join('/') : '';
const periodo = e => e.inicio && e.fim ? fmt(e.inicio) + ' a ' + fmt(e.fim) : e.fim ? 'até ' + fmt(e.fim) : e.inicio ? 'a partir de ' + fmt(e.inicio) : 'a definir';
const t = (text, o) => new TextRun({ text, ...o });
const p = (filhos, o) => new Paragraph({ children: typeof filhos === 'string' ? [t(filhos)] : filhos, ...o });
const linhas = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
const topico = s => p(s, { numbering: { reference: 'topicos', level: 0 }, spacing: { after: 60 } });
const texto = s => { const l = linhas(s); return l.length === 1 ? [p(l[0])] : l.map(topico); };
const h1 = s => new Paragraph({ text: s, heading: HeadingLevel.HEADING_1 });
const h2 = s => new Paragraph({ text: s, heading: HeadingLevel.HEADING_2 });

const fio = { style: BorderStyle.SINGLE, size: 4, color: 'B9CBC1' };
const bordas = { top: fio, bottom: fio, left: fio, right: fio };
function cel(conteudo, largura, o = {}) {
  return new TableCell({
    width: { size: largura, type: WidthType.DXA }, borders: bordas, verticalAlign: VerticalAlign.CENTER, columnSpan: o.span,
    margins: o.justa ? { top: 20, bottom: 20, left: 0, right: 0 } : { top: 60, bottom: 60, left: 100, right: 100 },
    shading: o.fundo ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fundo } : undefined,
    children: [p([t(conteudo, { bold: o.bold, color: o.cor, size: o.size })], { alignment: o.centro ? AlignmentType.CENTER : undefined, spacing: { after: 0 }, keepNext: o.junto })]
  });
}
const tabela = (colunas, rows) => new Table({ width: { size: colunas.reduce((a, b) => a + b), type: WidthType.DXA }, columnWidths: colunas, layout: TableLayoutType.FIXED, rows });

function cronograma(etapas, comSituacao) {
  const c = comSituacao ? [560, 4778, 1300, 1300, 1700] : [560, 6278, 1400, 1400];
  const cab = (s, i, centro) => cel(s, c[i], { bold: true, fundo: VERDE, cor: 'FFFFFF', centro });
  return tabela(c, [
    new TableRow({ tableHeader: true, cantSplit: true, children: [cab('Nº', 0, true), cab('Atividade', 1), cab('Início', 2, true), cab('Fim', 3, true), ...(comSituacao ? [cab('Situação', 4, true)] : [])] }),
    ...etapas.map((e, i) => new TableRow({ cantSplit: true, children: [cel(String(i + 1), c[0], { centro: true }), cel(e.nome, c[1]), cel(fmt(e.inicio) || 'a definir', c[2], { centro: true }), cel(fmt(e.fim) || 'a definir', c[3], { centro: true }),
      ...(comSituacao ? [cel(e.status, c[4], { centro: true })] : [])] }))]);
}

// Uma coluna por mês; por trimestre quando o plano passa de 30 meses.
function barras(etapas) {
  const com = etapas.map((e, i) => ({ n: i + 1, i: e.inicio || e.fim, f: e.fim || e.inicio })).filter(e => e.i);
  if (!com.length) return null;
  const mes = s => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1;
  let ini = Math.min(...com.map(e => mes(e.i))); const fim = Math.max(...com.map(e => mes(e.f)));
  const passo = fim - ini + 1 > 30 ? 3 : 1;
  ini -= ini % passo;
  const n = Math.ceil((fim - ini + 1) / passo);
  if (n > 40) return null;
  const larg = Math.min(620, Math.floor((LARGURA - 560) / n)), c = [560, ...Array(n).fill(larg)];
  const anos = [];
  for (let k = 0; k < n; k++) { const a = Math.floor((ini + k * passo) / 12); if (anos.length && anos.at(-1).a === a) anos.at(-1).n++; else anos.push({ a, n: 1 }); }
  const rot = k => { const m = (ini + k * passo) % 12; return passo === 3 ? 'T' + (m / 3 + 1) : larg >= 430 ? MESES[m] : MESES[m][0].toUpperCase(); };
  const o = { centro: true, justa: true, size: 17, junto: true };
  return tabela(c, [
    new TableRow({ cantSplit: true, children: [cel('', 560, o), ...anos.map(a => cel(a.n * larg < 420 ? "'" + String(a.a).slice(2) : String(a.a), a.n * larg, { ...o, span: a.n, bold: true, fundo: CLARO }))] }),
    new TableRow({ cantSplit: true, children: [cel('Nº', 560, { ...o, bold: true }), ...Array.from({ length: n }, (_, k) => cel(rot(k), larg, o))] }),
    ...com.map((e, j) => new TableRow({ cantSplit: true, children: [cel(String(e.n), 560, { ...o, junto: j < com.length - 1 }), ...Array.from({ length: n }, (_, k) => {
      const a = ini + k * passo; return cel('', larg, { ...o, junto: j < com.length - 1, fundo: mes(e.i) < a + passo && mes(e.f) >= a ? '2F7D70' : undefined });
    })] }))]);
}

export async function gerarPlano(a, { orientador, instituicao, situacao, secoes, emissao }) {
  const ic = a.nivel === 'IC', pl = a.plano || {}, et = a.etapas;
  const ident = [['Aluno', a.nome], ['Nível', a.nivel === 'IC' ? 'Iniciação científica' : a.nivel], ['Bolsa', a.bolsa], ['Orientador', orientador], ['Instituição', instituicao],
    [ic ? 'Relatório parcial' : 'Qualificação', fmt(a.qualificacao)], [ic ? 'Relatório final' : 'Defesa', fmt(a.defesa)], ['Emitido em', fmt(emissao)]].filter(x => x[1]);
  const det = secoes.filter(s => s.id !== 'objetivo' && s.id !== 'referencias' && linhas(pl[s.id]).length);
  const corpo = [
    new Paragraph({ text: 'Plano de trabalho', heading: HeadingLevel.TITLE }),
    a.tema && p([t(a.tema, { size: 26, color: CINZA })], { spacing: { after: 220 } }),
    tabela([2400, 7238], ident.map(([k, v]) => new TableRow({ cantSplit: true, children: [cel(k, 2400, { bold: true, fundo: CLARO }), cel(v, 7238)] })))
  ];
  if (linhas(pl.objetivo).length) corpo.push(h1('Objetivo'), ...texto(pl.objetivo));
  if (det.length) { corpo.push(h1('Detalhes do projeto')); for (const s of det) corpo.push(h2(s.nome), ...texto(pl[s.id])); }
  corpo.push(h1('Cronograma'), cronograma(et, situacao));
  const g = barras(et);
  if (g) corpo.push(p([t('Distribuição das atividades no tempo', { bold: true })], { spacing: { before: 240, after: 100 }, keepNext: true }), g);
  corpo.push(h1('Atividades'));
  et.forEach((e, i) => {
    corpo.push(h2('Atividade ' + (i + 1) + '. ' + e.nome));
    corpo.push(p([t('Prazo: ', { bold: true }), t(periodo(e)), ...(situacao ? [t('     Situação: ', { bold: true }), t(e.status)] : [])], { keepNext: true }));
    corpo.push(p([t('Tarefas', { bold: true })], { keepNext: true, spacing: { after: 60 } }));
    if (e.tarefas.length) for (const x of e.tarefas) corpo.push(p(x.texto, { keepNext: x === e.tarefas.at(-1) && !!(e.resultado || e.pergunta), numbering: { reference: situacao && x.feita ? 'feitas' : 'tarefas', level: 0 }, spacing: { after: 60 } }));
    else corpo.push(p([t('A definir com o orientador.', { italics: true, color: CINZA })]));
    for (const [k, v] of [['Resultado esperado', e.resultado], ['Pergunta a responder', e.pergunta], ['Orientações', e.descricao]]) {
      const l = linhas(v); if (!l.length) continue;
      const r = k === 'Pergunta a responder' && l.length > 1 ? 'Perguntas a responder' : k;
      if (l.length === 1) corpo.push(p([t(r + ': ', { bold: true }), t(l[0])], { spacing: { before: 80 } }));
      else corpo.push(p([t(r, { bold: true })], { keepNext: true, spacing: { before: 80, after: 60 } }), ...l.map(topico));
    }
  });
  if (linhas(pl.referencias).length) corpo.push(h1('Referências'), ...linhas(pl.referencias).map(r => p(r, { spacing: { after: 100 } })));

  const nivel = simbolo => [{ level: 0, format: LevelFormat.BULLET, text: simbolo, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 340 } }, run: simbolo === '•' ? {} : { font: 'Segoe UI Symbol' } } }];
  const tit = (size, before, after, color) => ({ run: { font: FONTE, size, bold: true, color }, paragraph: { spacing: { before, after }, keepNext: true } });
  const doc = new Document({
    title: 'Plano de trabalho: ' + a.nome, creator: orientador || 'Painel de Orientação', description: a.tema,
    styles: { default: { document: { run: { font: FONTE, size: 22, language: { value: 'pt-BR' } }, paragraph: { spacing: { after: 120, line: 264 } } },
      title: tit(44, 0, 80, VERDE), heading1: tit(30, 340, 120, VERDE), heading2: tit(24, 240, 80, '000000') } },
    numbering: { config: [{ reference: 'topicos', levels: nivel('•') }, { reference: 'tarefas', levels: nivel('☐') }, { reference: 'feitas', levels: nivel('☒') }] },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
      footers: { default: new Footer({ children: [p([t('Plano de trabalho, ' + a.nome, { size: 18, color: CINZA }), new TextRun({ children: ['\tPágina ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES], size: 18, color: CINZA })], { tabStops: [{ type: TabStopType.RIGHT, position: LARGURA }], spacing: { after: 0 } })] }) },
      children: corpo.filter(Boolean)
    }]
  });
  return Packer.toBlob(doc);
}
