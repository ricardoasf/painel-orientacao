# Painel de Orientação

Aplicativo para acompanhar orientandos: ficha, plano de trabalho, linha do tempo e diário de reuniões.

**Este repositório contém só o código, sem nenhum dado de aluno.** Os dados ficam no arquivo `dados.json` de um repositório privado separado, que o aplicativo lê e grava pela API do GitHub com a chave de quem entra.

Nunca coloque aqui o arquivo `dados.json` nem a chave de acesso.

## Publicar

1. Envie todos os arquivos desta pasta para a raiz de um repositório público.
2. Em Settings, Pages, escolha "Deploy from a branch", branch `main`, pasta `/ (root)`, e salve.

## Dados e chave

1. Crie um repositório **privado**, por exemplo `orientacao-dados`. O aplicativo recusa repositórios públicos.
2. Em Settings, Developer settings, Personal access tokens, Fine-grained tokens, gere uma chave com:
   - Repository access: "Only select repositories", só o repositório de dados
   - Permissions: "Contents", com "Read and write"
3. Abra o aplicativo, informe o repositório e a chave e importe o arquivo de dados.

## Senha

O site é público, mas sem a chave do GitHub ele só mostra a tela de entrada. Em cada aparelho, a chave fica guardada criptografada (PBKDF2 e AES-GCM) com a senha criada na primeira entrada. A senha não é gravada nem enviada, vale só para aquele aparelho e não pode ser recuperada: se esquecer, entre de novo com a chave e crie outra.

Quando a chave vencer, gere outra e entre de novo. Se perder um aparelho, apague a chave no GitHub.

## Formato de um plano para "Importar plano"

```json
{
  "aluno": "Nome completo, igual ao do painel",
  "tema": "Título do trabalho",
  "qualificacao": "2027-03-31",
  "defesa": "2028-01-31",
  "plano": {"objetivo": "", "dados": "", "metodo": "", "comparacao": "", "experimentos": "", "referencias": ""},
  "etapas": [
    {"nome": "Revisão bibliográfica", "inicio": "2027-02-01", "fim": "2027-02-28", "status": "Não iniciada",
     "tarefas": ["Primeira tarefa", "Segunda tarefa"], "resultado": "", "pergunta": "", "descricao": ""}
  ]
}
```

Só `etapas` é obrigatório. O número de cada atividade vem da posição na lista.

## Licenças

Fonte Archivo: `fonte-licenca.txt`. Gerador de Word, biblioteca docx: `word-licenca.txt`.
