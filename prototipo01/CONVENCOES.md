# Convenções do protótipo

Resumo para quem implementa uma fatia. Complementa o `README.md`. Em caso de dúvida, vale o código citado.

## Estrutura de pastas

```
src/
  servico/            backend simulado: TypeScript puro, sem React nem DOM; único lugar com regras de negócio
    index.ts          criarServico: monta as áreas encontradas (não editar para criar área)
    resultado.ts      Resultado<T>, sucesso, falha, CODIGOS
    armazenamento/    localStorage ou memória
    nucleo/           areas, colecao, contexto (relógio, ids), datas, dados-demo, carga-dados-demo, servico-de-teste
    <area>/           area.ts · repositorio.ts · dados-demo.ts · *.test.ts (ex.: caso/maquina-de-estados.ts, caso/aplicar.ts)
  telas/<area>/       rotas.tsx (rotas + menu) e as telas Tela*.tsx, Dialogo*.tsx
  navegacao/          roteador, rotas (descoberta), guardas, perfis, ErroDoServico, TelaSemPermissao
  layout/             Layout, BarraLateral, FaixaPrototipo, lado (azul UBS, roxo Equipe)
  components/ui/      componentes shadcn (gerados pela CLI; mexer só no texto em pt-BR)
  contexto-servico.tsx, contexto-sessao.tsx   useServico(), useSessao(), useSessaoAutenticada()
e2e/                  <fatia>.spec.ts, sessao.ts (entrarComo, abrirMenu, CONTAS), axe.ts
```

Áreas de serviço hoje: `autenticacao`, `sistema`, `organizacao`, `equipe`, `contas`, `usuario-sus`, `caso`, `anexo`, `analise`, `consulta`, `reuniao`, `registro`, `pts`, `notificacoes`.

## Área do serviço

**Registro automático.** `src/servico/index.ts` encontra todo `src/servico/*/area.ts` com `import.meta.glob`. A área se registra sozinha:

```ts
function criar(ctx: Contexto) {
  return { operacao(sessao: Sessao, …): Resultado<…> { … } }
}
export const area = definirArea('minhaArea', criar)
declare module '../nucleo/areas' {
  interface Areas { minhaArea: ReturnType<typeof criar> }
}
```

**Tipagens no repositório.** Os tipos do domínio e as coleções ficam em `<area>/repositorio.ts` (`export const casos = colecao<Caso>('casos')`). Outras áreas podem ler essas coleções, mas só a área dona grava nelas (os dados de demonstração são a exceção). O `area.ts` exporta só os tipos que a tela consome (`ContaGerenciada`, `SolicitacaoAberta`…). Datas e ids saem do `Contexto`: `agora(ctx)`, `diasAtras(ctx, n)`, `hoje(ctx)`, `ctx.gerarId()`. Nunca use `new Date()` direto.

**`autorizar` primeiro.** Toda operação recebe a sessão (spec #1, Módulos). As únicas exceções são `sistema.identificar()` e `sistema.restaurarDadosDeDemonstracao()`, que a faixa do protótipo chama também na tela de entrada, sem ninguém logado. Toda operação que recebe sessão começa assim:

```ts
const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
if (!autorizacao.ok) return autorizacao
const conta = autorizacao.dados // depois, confira o vínculo (UBS, eSF, CAPS, Equipe)
```

**Envelope.** Toda operação devolve `Resultado<T>`, que é `{ ok: true, dados }` ou `{ ok: false, erro: { codigo, mensagem, campos? } }`, criado com `sucesso(…)` ou `falha(codigo, mensagem, campos?)`. A `mensagem` vai em pt-BR, pronta para a tela. Os testes comparam o `codigo`. A tela mostra `<ErroDoServico erro={…} />`.

Códigos comuns (`CODIGOS` em `resultado.ts`):

- `SESSAO_INVALIDA`: sessão inexistente ou encerrada, ou Conta inativada;
- `SEM_PERMISSAO`: o Perfil ou o vínculo não permite;
- `NAO_ENCONTRADO`;
- `CAMPOS_INVALIDOS`: vem com `erro.campos`.

Cada área declara os seus códigos no próprio módulo: `CODIGOS_DE_AUTENTICACAO`, `CODIGOS_DE_ORGANIZACAO`, `CODIGOS_DE_EQUIPE`, `CODIGOS_DE_CONTA`, `CODIGOS_DE_CONTAS`, `CODIGOS_DO_USUARIO_SUS`, `CODIGOS_DO_CASO`, `CODIGOS_DE_ANEXO`, `CODIGOS_DA_REUNIAO` e `CODIGOS_DO_REGISTRO`.

**Nunca excluir (RN13).** Um cadastro em uso é inativado com `ativa: false` e o motivo, nunca removido. As listas de escolha (panorama, opções de formulário, Serviço matriciador) filtram por `ativa`.

## Dados de demonstração

`<area>/dados-demo.ts` exporta `dadosDemo = definirDadosDemo({ ordem, versao, carregar })`. O `nucleo/carga-dados-demo.ts` os encontra sozinho e carrega em ordem crescente de `ordem`. As datas são sempre relativas a `ctx.relogio()`.

| `ordem` | Área | `versao` atual |
|---|---|---|
| 10 | organizacao (Regiões, UBS, CAPS, eSF) | 3 |
| 20 | equipe | 2 |
| 30 | contas | 3 |
| 40 | usuario-sus | 2 |
| 50 | caso (Solicitação, Envio e Casos em todos os estados da UBS Santa Esperança) | 4 |
| 55 | anexo (Anexos da Solicitação) | 1 |
| 60 | analise (Casos da UBS Centro recebidos e em análise no CAPS Geral Norte; orientações dos Casos devolvidos; pergunta do Caso aguardando a UBS) | 3 |
| 65 | consulta (Casos da Região Sul, para a consulta do Coordenador da RAPS) | 1 |
| 70 | reuniao (Reuniões de matriciamento; Casos da UBS Centro no CAPS AD Norte, incluindo Reunião cancelada) | 3 |
| 80 | registro (a Reunião presencial de hoje do CAPS Geral Norte com dois Casos da UBS Santa Esperança; via `reuniao/dados-demo-ata.ts`, a Reunião realizada `reuniao-realizada-claudia` com Ata e Registro; via `reuniao/dados-demo-sala.ts`, a Reunião remota de hoje `reuniao-remota-beatriz` com 3 Casos de 2 UBS às 14:25, 15:25 e 16:25; e via `analise/dados-demo-conclusao.ts`, as Reuniões realizadas com Ata e Registro de `caso-concluido-raimunda` e `caso-acompanhamento-joao`) | 4 |
| 82 | pts (PTS definitivo de `caso-discutido-claudia`, rascunho de `caso-acompanhamento-joao` e definitivo só para leitura de `caso-concluido-raimunda`) | 1 |
| 85 | caso-derivado (`caso-derivado-claudia`, protocolo `0132`, EM_ANALISE, derivado de `caso-discutido-claudia`) | 1 |
| 88 | sistema (complemento da cobertura total: `usuario-sonia-mendes` `US-000084`, `caso-em-andamento-sonia` `0131` e `reuniao-em-andamento-sonia`, remota hoje `EM_ANDAMENTO` no CAPS Geral Sul com Caso `EM_DISCUSSAO`, rascunho de Registro e rascunho de Ata) | 1 |
| 90 | notificacoes (notificações não lidas e lidas coerentes com os Casos e Reuniões de demonstração para UBS, Profissional de Referência e Matriciador) | 1 |

Quem cita registros de outra área carrega depois dela.

**Aumente a `versao` da sua área sempre que mudar os dados ou o formato.** A chave gravada no navegador junta `area@versao` de todas as áreas. Se qualquer uma mudar, os dados são recarregados. Num merge em que os dois lados mexeram nos dados da mesma área, junte os registros e use uma `versao` maior que as duas.

## Rotas e menu

`src/telas/<area>/rotas.tsx` exporta `rotas: RotaDeTela[]` (`caminho` sem a barra inicial, `perfis`, `tela`) e `menu: ItemDeMenu[]` (`rotulo`, `para`, `icone` lucide, `ordem`, `grupo: 'principal' | 'secundario'`, `perfis` ou `'todos'`). O `navegacao/rotas.ts` encontra tudo sozinho e ordena por `ordem`. Esconder a rota é só conveniência: a operação do serviço também recusa o Perfil errado.

O item fica ativo só em `para`. Com `ativoNasSubrotas: true`, fica ativo também nas telas abaixo dele (ex.: "Solicitações" em `/solicitacoes/:id` e `/solicitacoes/:id/resumo`). Não use em `para` que é prefixo de outro item (o Início do Administrador é `/administracao`).

| `ordem` | Item | Estado |
|---|---|---|
| 0 | Início (`telas/inicio`; o da Equipe fica ativo também em `/equipe/casos/:casoId`) | em uso |
| 10 | Solicitações (`telas/solicitacao`, Profissional da UBS) | em uso |
| 20 | Agenda (`telas/reuniao`, Profissional da UBS, Profissional de Referência e Matriciador; fica ativo também na Reunião, `/agenda/:reuniaoId`) | em uso |
| 30 | Equipe de matriciamento (`telas/equipe-de-matriciamento`) | em uso |
| 40 | Casos em acompanhamento | reservada |
| 50 | PTS (`telas/pts`, Profissional da UBS, Profissional de Referência, Matriciador e Coordenador da RAPS; fica ativo também em `/pts/:casoId`) | em uso |
| 60 · 61 | Casos · Reuniões e Atas (`telas/consulta`, Coordenador da RAPS) | em uso |
| 70 · 71 | Regiões · Unidades de Saúde (`telas/organizacao`, Administrador) | em uso |
| 76 | Contas (`telas/contas`, Administrador e Coordenador da RAPS) | em uso |
| 72–75, 77–79 | outros cadastros administrativos | livres |
| 80 · 85 · 90 | Educação Permanente · Relatórios · Configurações (`telas/fora-do-escopo`) | em uso |
| 100 · 110 | Suporte · Fale conosco (grupo `secundario`) | em uso |

## Máquina de estados do Caso

A tabela fica em `servico/caso/maquina-de-estados.ts`: `TRANSICOES` (de, ação, para, Perfis, motivo da conclusão). Os estados são RASCUNHO, ENVIADO, EM_ANALISE, AGUARDANDO_INFORMACOES, REUNIAO_AGENDADA, EM_ACOMPANHAMENTO e CONCLUIDO, este último com `motivoDaConclusao` igual a DEVOLVIDO ou CONCLUIDO.

- `transicionar(de, acao)` consulta a tabela e devolve a linha ou `TRANSICAO_INVALIDA`.
- `aplicar(ctx, caso, acao, contaId)`, em `caso/aplicar.ts`, é o **ponto único** que muda um Caso existente, de qualquer área (Solicitação, Análise, Reunião, Acompanhamento): ela chama `transicionar`, grava `estado`, `motivoDaConclusao`, o histórico (só quando o estado muda) e o carimbo `alteradoEm`/`alteradoPor`, e devolve o Caso alterado **sem gravar**. Quem chama junta os seus dados ao Caso devolvido e grava com `casos.gravar`. O Caso novo nasce em `criarCaso` (`caso/area.ts`), pela ação `CRIAR_SOLICITACAO`.
- Nunca escreva `caso.estado = …` fora de `aplicar`. Para uma ação nova, inclua uma linha em `TRANSICOES`. As ações que não mudam o estado (como editar ou classificar) também entram na tabela, com `para` igual a `de`. As condições de cada ação, como campos obrigatórios ou vínculo, são conferidas pela operação antes de chamar `aplicar`.
- `perfisDaAcao(acao)` devolve os Perfis para o `autorizar`. `rotuloDoEstado` dá o texto mostrado à UBS.
- Outra área importa `aplicar` de `../caso/aplicar` e nunca reimplementa a transição.

## Visibilidade do Caso

`casoVisivel(ctx, conta, casoId)`, em `servico/caso/visibilidade.ts`, aplica a regra de quem vê um Caso: Profissional da UBS da UBS do Caso, Profissional de Referência e Matriciador da Equipe escolhida depois do Envio, e Coordenador da RAPS. O Administrador do sistema não vê. Use-a, depois do `autorizar`, em toda operação que mostra algo do Caso a mais de um Perfil (Anexos, Análise, Reunião…), em vez de repetir a regra.

## Anexos

- A área `anexo` guarda só os metadados (nome, tipo, tamanho, quem enviou e quando) e recusa formato ou tamanho inválidos com `FORMATO_NAO_ACEITO`, `TAMANHO_EXCEDIDO` ou `ARQUIVO_VAZIO` (`anexo/validacao.ts`).
- Anexar à Solicitação passa por `aplicar(…, 'EDITAR_SOLICITACAO', …)`: depois do Envio é recusado, e o Caso ganha o carimbo de alteração.
- Na tela, use `AnexosDaSolicitacao` (o cartão com o botão, os formatos e a lista) e `ListaDeAnexos` ("Arquivos anexados" e o aviso ao abrir), de `telas/anexo/`. As telas da Equipe reaproveitam `ListaDeAnexos`.

## Solicitação: etapas

As regras das 6 etapas ficam em `servico/caso/etapas.ts`. A etapa 1 tem `pendenciasDaIdentificacao`. As etapas 2 a 6 (`contextualizacao`, `historia`, `familiaETerritorio`, `avaliacao`, `participacao`) são descritas por uma tabela de campos (`REGRAS`), da qual saem `pendenciasDaEtapa` (obrigatórios no Envio) e `errosDaEtapa` (recusados até no rascunho). `situacaoDasEtapas` dá, por etapa, `concluida` e `pendencias`: o Envio pode exigir todas as `pendencias` vazias.

- `servico.caso.salvarEtapa(sessao, { casoId, etapa, dados })` grava só os campos daquela etapa (etapas 2 a 6).
- Um Caso gravado só com `identificacao`, como os dados de demonstração de outra área, é lido com `completarSolicitacao(caso.solicitacao)`, que preenche as etapas vazias. Ao criar um Caso fora de `criarCaso`, use `completarSolicitacao` também.
- Na tela, as etapas 2 a 6 usam `MolduraDaEtapa` e `useEtapa` (`telas/solicitacao/`), e os rótulos das opções ficam em `telas/solicitacao/rotulos.ts`.

## Solicitação: Envio

- `servico.caso.enviarSolicitacao(sessao, { casoId, equipeId })` faz RASCUNHO → ENVIADO por `aplicar(…, 'ENVIAR', …)`. A `equipeId` escolhida no modal vira o "Serviço matriciador" da etapa 1.
- Recusas, nesta ordem: `TRANSICAO_INVALIDA` (já enviada), `SEM_EQUIPE_ATIVA` (Região sem Equipe ativa), `CAMPOS_INVALIDOS` com `campos.equipeId` (Equipe fora da Região) e `SOLICITACAO_INCOMPLETA`. Esta última traz em `campos` as `pendencias` de `situacaoDasEtapas`, com a chave `<etapa>.<campo>` e a mensagem "Etapa N (Título): …".
- O protocolo `MAT-<ano>-<0000>` sai de `proximoProtocolo` (`caso/envio.ts`). Ele é o sequencial seguinte ao maior protocolo do ano, entre todos os Casos, e recomeça em `0001` no ano novo.
- Depois do Envio, `salvarIdentificacao` e `salvarEtapa` recusam com `TRANSICAO_INVALIDA`. Quem acrescentar uma operação que altera a Solicitação (ex.: Anexos) deve passar por `aplicar(…, 'EDITAR_SOLICITACAO', …)` para herdar a recusa.
- Na tela, `solicitacoes/:id` de um Caso que não está em RASCUNHO redireciona para `solicitacoes/:id/resumo`, que fica só para leitura. Na etapa 6, o botão "Enviar solicitação" (`DialogoEnvio.tsx`) entra na `MolduraDaEtapa` pela prop `acaoFinal`, no lugar do "Avançar".
- Dados de demonstração: `caso-enviado-raimunda` (`…-0157`) e `caso-enviado-joao` (`…-0156`), ambos da UBS Santa Esperança. O próximo Envio recebe o `0158`.

## Caso: leitura e acompanhamento pela UBS

- `servico.caso.casosDaUbs(sessao)` lista os Casos da UBS da Conta, de todas as eSF, com `rotuloDoEstado`, `proximaAcao` (da UBS), `tema` (a síntese da etapa 5 ou, se vazia, o Motivo) e o Usuário(a) por iniciais e idade. É a fonte de "Minhas Solicitações" (tela inicial) e de "Acompanhar Casos" (`/solicitacoes`).
- `servico.caso.abrirCasoDaUbs(sessao, casoId)` devolve um `CasoParaLeitura` e não muda o Caso: só a Equipe o leva a EM_ANALISE.
- `caso/leitura.ts` monta o `CasoParaLeitura` (`casoParaLeitura(ctx, caso)`) sem conferir sessão. A operação da Equipe confere o vínculo e reaproveita a mesma função, para as duas telas usarem as mesmas abas.
- Telas compartilhadas em `telas/caso/`: `TituloDoCaso` e `CabecalhoDoCaso` (faixa da pág. 18), `AbasDaSolicitacao` (Resumo do caso, História e intervenções, Família e território, Avaliação da equipe e Anexos, só leitura; os Anexos entram prontos pela prop `anexos`) e `EtiquetaDoEstado`. A tela do Caso da UBS é `solicitacoes/:id/caso` (`TelaCasoDaUbs`); a da Equipe fica na área da Equipe.
- Dados de demonstração: na UBS Santa Esperança, um Caso em cada estado depois do Envio (`caso-em-analise-maria`, `caso-aguardando-francisca`, `caso-reuniao-antonio`, `caso-acompanhamento-joao`, `caso-concluido-raimunda`, `caso-devolvido-maria`), com protocolos `0150` a `0155`. O histórico passa por `transicionar`, ação por ação. As orientações do `caso-devolvido-maria` e a pergunta do `caso-aguardando-francisca` vêm da área `analise`; a Reunião do `caso-reuniao-antonio` vem da área `reuniao`; os Encaminhamentos ficam para os tickets do Acompanhamento.
- O login volta ao endereço pedido com a query string (`?etapa=N`).

## Contas: regras comuns

Toda criação, alteração e inativação de Conta, qualquer que seja o Perfil que a faz, passa por `servico/contas/cadastro.ts`:

- `cadastrarConta(ctx, dados, vinculo, { por, camposDoVinculo })`: nome, e-mail válido e único (o `EMAIL_EM_USO` conta também as Contas inativas), categoria profissional de `CATEGORIAS_PROFISSIONAIS` e senha inicial de demonstração;
- `alterarConta(ctx, conta, dados, vinculo, { por, camposDoVinculo })`;
- `inativarConta(ctx, conta, motivo, { por })`, que nunca exclui e faz as sessões abertas deixarem de valer;
- `camposInvalidos(campos)`, que monta o `CAMPOS_INVALIDOS` com os rótulos dos campos na mensagem.

O `por` grava o carimbo de quem fez a mudança. O `camposDoVinculo` junta os erros de UBS, eSF ou CAPS na mesma mensagem. Quem cria cada Perfil (`QUEM_CRIA`) e a conferência do vínculo ficam em `contas/area.ts`.

## Apoio aos testes

- **Serviço (Vitest)**: `criarServicoDeTeste({ agora?, armazenamento? })` e `entrarComo(servico, email)`, de `@/servico/nucleo/servico-de-teste`. O serviço de teste usa memória, relógio fixo em `AGORA_DOS_TESTES` (16/04/2026, 10h) e ids `id-1`, `id-2`… Os dados de demonstração já vêm carregados. Para simular um recarregamento, passe o mesmo `armazenamento`. Teste pela interface pública (`servico.<area>.<operacao>`) e compare `erro.codigo`.
- **Telas (Playwright)**: `entrarComo(page, CONTAS.x, destino?)` e `abrirMenu(page)`, de `e2e/sessao.ts`. `abrirMenu` abre a barra lateral no celular. `esperarSemViolacoesGraves` e `esperarSemRolagemHorizontal` vêm de `e2e/axe.ts`. Os testes rodam nos projetos `desktop` e `celular-360`.
- Os testes que contam registros de demonstração (Regiões, Unidades, Contas) precisam ser ajustados quando os dados mudam. Ajuste a contagem e não enfraqueça a asserção.

## `PORTA_E2E`

O Playwright roda contra o `dist/` servido pelo `vite preview` na porta `PORTA_E2E`, que é 4173 por padrão, com `--strictPort`. Cada worktree usa uma porta própria (`PORTA_E2E=4290 npm run test:e2e`), para não reusar o servidor de outro worktree.

## Comandos (em `prototipo01/`)

```bash
npm ci                        # quando o package-lock.json mudar
npm run dev
npm run lint                  # oxlint
npm test                      # Vitest
npm run typecheck             # tsc -b
npm run build                 # tsc -b && vite build
PORTA_E2E=4290 npm run test:e2e   # build + Playwright + axe
npx playwright install chromium   # na primeira vez
```

Antes de dar push, rode lint, testes, typecheck, build e e2e.

## Cores

Use só os tokens de `src/index.css`, pelas classes do Tailwind (`bg-primary`, `text-muted-foreground`…). Nunca use hex solto na tela.

- **Lado**: `:root` é o lado da UBS (azul). `[data-lado="equipe"]` é o lado da Equipe (roxo). O `Layout` define o lado pelo Perfil (`LADO_DO_PERFIL`). Um painel isolado pode usar `data-lado="equipe"` para marcar algo do matriciamento.
- **Tokens próprios**:
  - `primary-strong`;
  - `conteudo-topo`, o fundo do cabeçalho das telas;
  - `success`, `success-soft`, `info-soft` e `warning-soft`;
  - `risco-alto`, `risco-medio` e `risco-baixo`;
  - `notificacao`.

  Cada um tem o seu `-foreground`. Os estados e os riscos usam fundo pastel e texto escuro, e sempre vêm com rótulo, nunca só com a cor.
- O contraste AA já foi verificado nos tokens. Combine cada fundo com o seu `-foreground`.
- **Sem degradê atrás de texto.** Texto fica sempre sobre um fundo sólido, como o cabeçalho com `bg-conteudo-topo`. O axe não mede o contraste sobre degradê.

## Análise: Gestão do matriciamento

- A tela inicial da Equipe (`/equipe`) é a "Gestão do matriciamento – <CAPS>" (`telas/gestao-do-matriciamento/TelaGestaoDoMatriciamento`); com um Caso aberto ao lado, o endereço é `/equipe/casos/:casoId`. A aba, a busca e a classificação do filtro ficam na query string (`?aba=EM_ANALISE&busca=…&classificacao=ALTA`). Essa tela do Caso é só da Equipe; a da UBS é `TelaCasoDaUbs`. As duas reaproveitam `telas/caso/`.
- `servico.analise.gestaoDoMatriciamento(sessao, { aba?, busca?, classificacao? })` devolve o CAPS, os contadores das 5 abas (sem o filtro) e os Casos da aba pedida, só os enviados à Equipe da Conta. Abas: RECEBIDAS (ENVIADO), EM_ANALISE (EM_ANALISE e AGUARDANDO_INFORMACOES), EM_AGENDAMENTO (REUNIAO_AGENDADA), EM_ACOMPANHAMENTO e CONCLUIDAS.
- `servico.analise.abrirCaso(sessao, casoId)` confere a Equipe com `casoVisivel` e devolve um `CasoDaEquipe` (o `CasoParaLeitura`, sem o id do Usuário do SUS, com `aba`, `abertoPelaEquipe`, `classificacaoDaEquipe` e `acoes`). Na primeira abertura, faz ENVIADO → EM_ANALISE por `aplicar(…, 'ABRIR_PELA_EQUIPE', …)`, e `passouParaAnalise` vem `true`. Quem abriu e quando saem do histórico.
- `servico.analise.classificar(sessao, { casoId, classificacao })` grava a Classificação da Equipe (`BAIXA`, `MEDIA`, `ALTA`) em `caso.classificacaoDaEquipe`, por `aplicar(…, 'CLASSIFICAR', …)`. A Classificação de risco da UBS não muda. A lista mostra a da Equipe quando existir; senão, a da UBS (`classificacao: { origem, grau, rotulo }`).
- `acoes` diz, pela tabela `TRANSICOES`, se a Conta pode fazer cada ação agora (`{ disponivel: true }`) ou por que não (`{ disponivel: false, motivo }`). Os tickets de Solicitar informações (#14), Devolver (#15), Agendar (#16, `telas/reuniao/DialogoAgendar`) e Concluir Caso (#23, `DialogoConcluirCaso`) ligam o seu diálogo no `DIALOGOS` de `telas/gestao-do-matriciamento/BlocoDeAcoes.tsx`. O diálogo recebe `caso`, `rotulo` e `aoConcluir`; este último faz a tela reler o Caso e mudar de aba. Sem diálogo ligado, o botão aparece com `aria-disabled` e a explicação.
- `servico.analise.devolver(sessao, { casoId, orientacoes })` faz a Devolução: EM_ANALISE → CONCLUIDO com motivo DEVOLVIDO, por `aplicar(…, 'DEVOLVER', …)`, só pelo Profissional de Referência da Equipe do Caso. Recusas: `SEM_PERMISSAO` (outro Perfil ou outra Equipe), `TRANSICAO_INVALIDA` (fora da Análise) e `CAMPOS_INVALIDOS` com `campos.orientacoes` (vazias ou acima de `LIMITE_DAS_ORIENTACOES`, 1.000 caracteres). As orientações ficam em `caso.devolucao` (`orientacoes`, `contaId`, `em`), e o `CasoParaLeitura` traz `devolucao: { orientacoes, por, em }` para a UBS e para a Equipe. Na tela, as duas mostram `OrientacoesDaDevolucao` (`telas/caso/`).
- **Conclusão do Caso** (`analise/conclusao.ts`, US 70, 71, 136, 137; RF24): `servico.analise.concluir(sessao, casoId)` faz `EM_ACOMPANHAMENTO` → `CONCLUIDO` com motivo `CONCLUIDO`, por `aplicar(…, 'CONCLUIR', …)`, só pelo Profissional de Referência da Equipe do Caso. Recusas: `SEM_PERMISSAO` (outro Perfil ou outra Equipe), `SESSAO_INVALIDA` (sessão encerrada ou Conta inativa), `NAO_ENCONTRADO` e `TRANSICAO_INVALIDA` (fora de `EM_ACOMPANHAMENTO`). Depois de concluído, o Caso e o PTS ficam só para leitura (`TRANSICAO_INVALIDA` nas ações do Caso; `PTS_SO_PARA_LEITURA` no PTS). O `CasoParaLeitura` traz `conclusao: { por, em } | null` (extraído do evento `CONCLUIR` do histórico, sempre `null` na Devolução). Nas telas do Caso (UBS, Equipe e Coordenador da RAPS), `telas/caso/ConclusaoDoCaso` exibe quem concluiu e quando (distinto de `OrientacoesDaDevolucao`), e `telas/caso/EncaminhamentosPactuados` destaca os Encaminhamentos pactuados no Registro do encontro encerrado (responsável, ação e prazo). O `BlocoDeAcoes` mostra "Concluir Caso" (`DialogoConcluirCaso`, `AlertDialog` com confirmação) quando o Caso está em `EM_ACOMPANHAMENTO` ou `CONCLUIDO` com motivo `CONCLUIDO`.
- **Pedido de informações** (`caso/pedido-de-informacoes.ts`): `servico.analise.solicitarInformacoes(sessao, { casoId, pergunta })` (Equipe, EM_ANALISE → AGUARDANDO_INFORMACOES) e `servico.caso.responderInformacoes(sessao, { casoId, resposta })` (Profissional da UBS do Caso, de qualquer eSF, de volta a EM_ANALISE). Texto obrigatório, até `LIMITE_DO_PEDIDO` (1.000) caracteres, recusado com `CAMPOS_INVALIDOS` e `campos.pergunta` ou `campos.resposta`. Os pedidos ficam em `caso.pedidosDeInformacoes`, do mais antigo ao mais recente, e nunca são apagados; o `CasoParaLeitura` os traz com os nomes (`pedidosDeInformacoes`), para a UBS e para a Equipe. Enquanto o Caso aguarda a UBS, as `acoes` da Equipe vêm indisponíveis com "O Caso aguarda a resposta da UBS ao pedido de informações.".
- Na tela, `telas/caso/PedidosDeInformacoes` mostra os pedidos nas duas telas do Caso, antes das abas; o pedido sem resposta mostra o que vier em `semResposta` (na UBS, `RespostaAoPedido`). O diálogo é `DialogoSolicitarInformacoes`, ligado no `DIALOGOS`; ele chama `aoConcluir(aviso)` no `onCloseAutoFocus`, depois de fechar, para o foco não voltar a um botão que já não existe.
- O `aoConcluir` dos diálogos do bloco "Ações" aceita um `aviso` opcional: o `PainelDoCaso` relê o Caso, anuncia o aviso no `role="status"` e devolve o foco ao Caso, porque o botão da ação some depois dela.
- Dados de demonstração (`analise/dados-demo.ts`): na UBS Centro, `caso-recebido-ana-paiva` e `caso-recebido-mirela` (ENVIADO) e `caso-em-analise-fatima` e `caso-em-analise-jose` (EM_ANALISE), todos ao CAPS Geral Norte, com protocolos `0146` a `0149`. O da Fátima tem Classificação da Equipe Média e risco da UBS Baixo. A área também completa a Devolução dos Casos devolvidos da área `caso` (`DEVOLUCOES`), com quem devolveu e quando tirados do histórico, e a pergunta do `caso-aguardando-francisca` (`PERGUNTAS`), ainda sem resposta.

## Consulta do Coordenador da RAPS

- `servico.consulta.casos(sessao, { regiaoId?, ubsId?, equipeId?, estado? })` devolve os Casos de todas as Regiões (os que `casoVisivel` deixa a Conta ver), da alteração mais recente à mais antiga, e as `opcoes` dos filtros: Regiões ativas, UBS e Equipes ativas com a `regiaoId`, e os estados com rótulo. Só o Coordenador da RAPS chama.
- `servico.consulta.abrirCaso(sessao, casoId)` devolve um `CasoDaConsulta` (o `CasoParaLeitura`, com a `regiao`, sem o id do Usuário do SUS e com `proximaAcao` nula) e não muda o Caso. Abrir um Caso ENVIADO não o leva a EM_ANALISE.
- A regra "o Coordenador lê tudo" fica só em `casoVisivel`. As operações que alteram um Caso ou uma Solicitação recusam o Coordenador com `SEM_PERMISSAO` pelo `autorizar`, e `consulta/consulta.test.ts` confere isso. Quem criar uma operação que altera o Caso acrescenta-a à tabela `ALTERACOES` desse teste.
- Telas: `/coordenacao/casos` (`TelaCasosDaRede`, filtros na query string: `?regiao=…&ubs=…&equipe=…&estado=…`), `/coordenacao/casos/:casoId` (`TelaCasoDaConsulta`, com as peças de `telas/caso/`, o `RegistroDoEncontro` só leitura quando existir e sem nenhuma ação), `/coordenacao/reunioes` (`TelaReunioesDaRede`, filtros `?regiao=…&equipe=…&estado=…`) e `/coordenacao/reunioes/:reuniaoId` (`TelaReuniaoDaConsulta`, com a pauta e a `AtaDaReuniao` só para leitura). O "Voltar" leva os filtros.
- `servico.consulta.reunioes(sessao, { regiaoId?, equipeId?, estado? })` e `servico.consulta.abrirReuniao(sessao, reuniaoId)`: consulta só leitura das Reuniões e Atas de todas as Regiões (US 23).
- Dados de demonstração (`consulta/dados-demo.ts`): na Região Sul, `caso-em-analise-helio` (UBS Terrenos Novos → CAPS Geral Sul, `0143`), `caso-em-analise-pedro` (UBS Terrenos Novos → CAPS i Sul, `0142`) e `caso-enviado-rosa` (UBS Sinhá Saboia → CAPS AD Sul, `0141`). Os Usuários do SUS deles têm identificadores `US-000091` a `US-000093`, abaixo dos outros, para o próximo cadastro continuar recebendo o identificador seguinte ao maior.

## Reunião de matriciamento

- **Ponto único.** A tabela `TRANSICOES_DA_REUNIAO` (de, ação, para, Perfis) e a da situação de cada Caso na Reunião (`TRANSICOES_DA_SITUACAO`: AGUARDANDO → EM_DISCUSSAO → ENCERRADO, ou AGUARDANDO → NAO_DISCUTIDO) ficam em `servico/reuniao/maquina-de-estados.ts`. Os estados da Reunião são AGENDADA, EM_ANDAMENTO, REALIZADA e CANCELADA.
  - `criarReuniao` (Agendar com um Caso), `incluirNaReuniao` (Incluir Caso), `aplicarNaReuniao(ctx, reuniao, acao, contaId, casoId?)` e `aplicarNaSituacao(ctx, reuniao, casoId, acao, contaId)`, em `reuniao/aplicar.ts`, são as **únicas** que criam ou mudam uma Reunião: conferem a tabela, gravam o estado (e a situação, com o início e o fim reais da discussão), o histórico e o carimbo, e devolvem a Reunião **sem gravar**. Nunca escreva `reuniao.estado = …` nem `situacao = …` fora dali.
  - Para uma ação nova, use a linha que já está na tabela (todas as da spec estão lá) ou inclua uma. A operação confere antes as condições (horários, composição, "Equipe da Reunião") e chama também `aplicar` do Caso quando ele muda de estado; depois grava os dois.
  - Recusa: `TRANSICAO_INVALIDA_DA_REUNIAO` (`CODIGOS_DA_REUNIAO`). A do Caso continua `TRANSICAO_INVALIDA`.
- **Modelo** (`reuniao/repositorio.ts`): `data` (`AAAA-MM-DD`) e os horários (`inicio`, `casos[].horario`, `HH:MM`) ficam em Brasília, como o usuário digita: reagendar muda só a `data`. `composicao` guarda os ids dos Matriciadores; o Profissional de Referência da Equipe é sempre da Reunião. Cada Caso tem `duracaoEmMinutos`, `participantes` (`equipeDaUbs`, `usuario`, `familia`, `outros: string | null`) e `objetivos`. Conversões e comparações de horário em `reuniao/horarios.ts`.
- **Validações** em `reuniao/validacao.ts`: `errosDaReuniao` (modalidade, local no presencial, data e início sem momento passado, composição) e `errosDoCasoNaReuniao` (horário não anterior ao início, duração de 1 a 240 minutos sem passar da meia-noite, "Outros" especificado, objetivos até 500). Devolvem todos os campos de uma vez, com as chaves `data`, `inicio`, `composicao`, `caso.horario`, `caso.duracaoEmMinutos`, `caso.objetivos`… Os tickets de incluir Caso e de alterar a Reunião reaproveitam as duas.
  - `errosDoCasoNaReuniaoAgendada(ctx, reuniao, caso)`: para um Caso numa Reunião que já existe (incluir; depois, mudar o horário). Junta `errosDoCasoNaReuniao`, o horário no futuro e a **sobreposição** com os outros Casos da Reunião (`seSobrepoem`; o próprio `casoId` não conta), recusada em `caso.horario`.
- **Aviso de conflito** (`reuniao/conflitos.ts`): `avisosDeConflito(ctx, reuniao, casoId)` devolve, sem recusar, um aviso (`tipo` MATRICIADOR ou ESF, `mensagem`) quando um Matriciador da composição ou a eSF do Caso tem outro Caso AGUARDANDO ou EM_DISCUSSAO no mesmo intervalo, em outra Reunião AGENDADA ou EM_ANDAMENTO. A mensagem diz quem, quando e em que CAPS, sem revelar o outro Caso. As operações que marcam um horário devolvem `ReuniaoAgendada` (a `ReuniaoParaLeitura` com `avisos`).
- **Operações** (`servico.reuniao`):
  - `opcoesDoAgendamento(sessao, casoId)`: hoje, duração padrão (60) e os Matriciadores ativos da Equipe;
  - `agendarNovaReuniao(sessao, NovaReuniao)`: só o Profissional de Referência da Equipe do Caso; Reunião AGENDADA com o Caso AGUARDANDO, e o Caso vai a REUNIAO_AGENDADA por `aplicar(…, 'AGENDAR', …)`;
  - `reunioesParaIncluir(sessao, casoId)`: as Reuniões AGENDADAS da Equipe do Profissional de Referência, de hoje em diante, com os Casos e os horários já marcados;
  - `incluirCasoNaReuniao(sessao, InclusaoDeCaso)`: inclui o Caso em análise numa Reunião AGENDADA da mesma Equipe, só com horário, duração, participantes e objetivos. Recusas: `SEM_PERMISSAO` (outro Perfil, outra Equipe ou Reunião de outra Equipe), `NAO_ENCONTRADO`, `TRANSICAO_INVALIDA` (Caso fora da Análise), `TRANSICAO_INVALIDA_DA_REUNIAO` (Reunião não AGENDADA) e `CAMPOS_INVALIDOS`. O Caso vai a REUNIAO_AGENDADA pela mesma ação `AGENDAR`;
  - `agenda(sessao)`: as Reuniões não canceladas em que a Conta está envolvida (Profissional de Referência: as da Equipe; Matriciador: as da composição; Profissional da UBS: as com Casos da sua UBS);
  - `agendamentoDoCaso(sessao, casoId)`: a Reunião AGENDADA ou EM_ANDAMENTO do Caso, só com ele, ou `null`.
- **Privacidade entre Casos.** Tudo sai em `ReuniaoParaLeitura`. Para o Profissional da UBS, `casos` traz só os da UBS dele e `fimPrevisto` vem `null` (o fim do último Caso revelaria que há outros). Use `vistaPara`/`paraLeitura` de `reuniao/area.ts` em toda leitura nova.
- **Telas** (`telas/reuniao/`): `DialogoAgendar` (ligado em `DIALOGOS` do `BlocoDeAcoes`; "Como agendar" só aparece quando há Reunião para incluir; ao incluir, o horário sugerido é o fim previsto da Reunião, e os avisos de conflito aparecem na confirmação), `VerDetalhesDoAgendamento` (botão + modal da pág. 22, a partir do `casoId`), `AgendamentoNoCaso` (faixa verde na tela do Caso da UBS e no painel da Equipe), `FaixaTelematriciamentoAgendado` (tela inicial da UBS; quem fecha a faixa fica no `sessionStorage`, por ser preferência de quem vê), `TelaAgenda` (`/agenda`) e `AcoesDeAlteracaoDaReuniao` (diálogos de reagendar, alterar composição, cancelar reunião, alterar horário de Caso e retirar Caso na `TelaDaReuniao`, só para o Profissional de Referência enquanto AGENDADA).
- **Alteração da Reunião agendada** (`reuniao/alteracao.ts`, US 96–100): `opcoesDeAlteracao(sessao, reuniaoId)`, `reagendar(sessao, { reuniaoId, data })`, `alterarHorarioDoCaso(sessao, { reuniaoId, casoId, horario, duracaoEmMinutos })`, `alterarComposicao(sessao, { reuniaoId, composicao })`, `retirarCaso(sessao, { reuniaoId, casoId })` e `cancelar(sessao, reuniaoId)`. Só o Profissional de Referência da Equipe da Reunião, e só enquanto AGENDADA (`TRANSICAO_INVALIDA_DA_REUNIAO` fora disso). `reagendar`, `alterarHorarioDoCaso` e `alterarComposicao` devolvem `ReuniaoAgendada` (com `avisos` de conflito sem recusar); `retirarCaso` devolve o Caso a `EM_ANALISE` por `aplicar(…, 'RETIRAR_DA_REUNIAO', …)` e cancela a Reunião por `RETIRAR_UNICO_CASO` quando era o único Caso; `cancelar` marca a Reunião como `CANCELADA` e devolve todos os Casos a `EM_ANALISE`.
- Dados de demonstração (`reuniao/dados-demo.ts`, versão 3): `reuniao-presencial-antonio`, presencial, do CAPS AD Norte, daqui a 4 dias às 9h, com o `caso-reuniao-antonio` (UBS Santa Esperança, 09:00–10:00) e o `caso-reuniao-cicero` (UBS Centro, 10:00–10:45, incluído por `incluirNaReuniao`); `caso-em-analise-irene` (UBS Centro → CAPS AD Norte) em análise para inclusão; e `reuniao-remota-valter` (`CANCELADA`, fora da Agenda) com o `caso-em-analise-valter` (`MAT-<ano>-0136`, `US-000088`) devolvido a `EM_ANALISE` por `RETIRAR_DA_REUNIAO`. Os Casos daqui têm os protocolos `0136`, `0144` e `0145` e os Usuários do SUS `US-000088` a `US-000090`. A carga passa pelas tabelas e pelas validações.
- **Andamento e fechamento** (`reuniao/andamento.ts` e `reuniao/ata.ts`, US 104–106, 122, 124–129): `andamentoDaReuniao(sessao, reuniaoId)` (a pauta: `reuniao`, `iniciar`, `encerrar`, `casoEmDiscussao` e `acoesDosCasos[casoId].{ abrir, marcarNaoDiscutido }`), `iniciar`, `abrirDiscussao`, `encerrarCaso`, `marcarNaoDiscutido` (`{ reuniaoId, casoId }`), `encerrarReuniao(sessao, reuniaoId)`, `ataDaReuniao(sessao, reuniaoId)` e `salvarAta(sessao, { reuniaoId, presentes, textoGeral })`.
  - `marcarNaoDiscutido`: só a Equipe da Reunião, com a Reunião `EM_ANDAMENTO` e o Caso `AGUARDANDO`; muda a situação para `NAO_DISCUTIDO` por `aplicarNaSituacao` e devolve o Caso a `EM_ANALISE` por `aplicar(…, 'MARCAR_NAO_DISCUTIDO', …)`. `agendamentoDoCaso` considera só Casos `AGUARDANDO` ou `EM_DISCUSSAO`, permitindo reagendar o Caso em outra Reunião.
  - **Ata da Reunião** (`reuniao/ata.ts`, coleção `atas-da-reuniao`, `id` = `reuniaoId`): rascunho editável só pela Equipe da Reunião em `EM_ANDAMENTO` (`presentes` dentre Profissional de Referência e composição, e `textoGeral` até `LIMITE_DO_TEXTO_DA_ATA` = 1.000 caracteres); início/fim reais e listas de Casos discutidos (com horários reais) e não discutidos são gerados pelo serviço. Lida pela Equipe da Reunião e pelo Coordenador da RAPS; UBS e Administrador recebem `SEM_PERMISSAO`. Códigos em `CODIGOS_DA_ATA`: `ATA_SO_PARA_LEITURA`, `CASOS_PENDENTES_NA_REUNIAO`, `ATA_INCOMPLETA`.
  - `encerrarReuniao`: só quando nenhum Caso estiver `AGUARDANDO` ou `EM_DISCUSSAO` e a Ata tiver pelo menos 1 presente da Equipe e texto geral preenchido; grava `fimReal` por `aplicarNaReuniao(…, 'ENCERRAR', …)`, leva a Reunião a `REALIZADA` e torna a Ata só para leitura.
- **Disponibilidade.** Toda ação que a tela mostra vem do serviço como `Disponibilidade` (`{ disponivel: true }` ou `{ disponivel: false, motivo }`, em `reuniao/andamento.ts`). A tela mostra o botão com `aria-disabled` e o `motivo` ligado por `aria-describedby`, como no `BlocoDeAcoes`.
- **Participantes com Conta** (`reuniao/participantes.ts`): `ehDaEquipeDaReuniao(ctx, conta, reuniao)`, `contasDaUbsNoCaso(ctx, item)` e `participaDoCaso(ctx, conta, reuniao, casoId)`. Use-as no andamento, no Registro e na sala, em vez de repetir a regra.
- **Tela da Reunião** (`/agenda/:reuniaoId`, `TelaDaReuniao`, Profissional de Referência e Matriciador): "Iniciar reunião", "Acessar sala do telematriciamento" (quando remota e `EM_ANDAMENTO`), a pauta com "Abrir discussão", "Marcar como não discutido" (`DialogoMarcarNaoDiscutido`) e "Ver Registro", o `RegistroDoEncontro` do Caso em discussão e a `AtaDaReuniao` com "Encerrar reunião" (`DialogoEncerrarReuniao`). A Agenda da Equipe leva a ela ("Abrir a Reunião", "Conduzir a Reunião" ou "Ver a Reunião e a Ata").
- **Sala simulada do telematriciamento** (`reuniao/sala.ts`, US 107–111, 123; ADR 0009): `salaDaReuniao(sessao, reuniaoId, casoId?)` devolve `SalaDoTelematriciamento` discriminada por `acesso` (`NA_SALA`, `AGUARDANDO`, `ENCERRADA`). Recusa Reunião presencial com `CODIGOS_DA_SALA.REUNIAO_NAO_REMOTA` e quem não participa (outra UBS, outra eSF, `equipeDaUbs: false`, Matriciador fora da composição, Coordenador da RAPS, Administrador) com `SEM_PERMISSAO`. A Equipe entra e fica do início ao fim de uma Reunião remota `EM_ANDAMENTO`, com a pauta dentro da sala (`andamento`). O Profissional da UBS participante só entra (`NA_SALA`) enquanto o seu Caso está `EM_DISCUSSAO`, vendo só a Equipe + participantes do seu Caso, o cronômetro a partir do início do seu Caso, o painel "Informações" (tema, protocolo, risco, pauta marcável e Documentos do caso: Anexos e Resumo da solicitação) e o `RegistroDoEncontro`; antes disso vê `AGUARDANDO` sem nenhum dado de outros Casos; após encerrar o Caso, vê `ENCERRADA` ("A chamada foi encerrada"). Telas: `/agenda/:reuniaoId/sala` (`TelaSalaTelematriciamento`, `sala/GradeDeParticipantes`, `sala/PainelInformacoes`), com Chat desabilitado ("Não disponível no protótipo") e botões de entrada "Acessar sala do telematriciamento" na Agenda, na `TelaDaReuniao`, em `AgendamentoNoCaso` e em `DetalhesDoAgendamento`. Quem vê esses botões vem do serviço: `ReuniaoParaLeitura.podeAcessarSala` (Equipe da Reunião, remota e `EM_ANDAMENTO`) e `CasoDaReuniao.podeAcessarSala` (Profissional da UBS participante do Caso, Reunião remota em curso e Caso ainda não discutido), calculados para a Conta em `agenda` e `agendamentoDoCaso`. As ações de alteração da Reunião (`AcoesDeAlteracaoDaReuniao`) só aparecem quando `opcoesDeAlteracao` devolve `alteravel: true`.
- Dados de demonstração da área `registro` (`registro/dados-demo.ts`, ordem 80, versão 4):
  - `reuniao-presencial-mateus`, presencial, do CAPS Geral Norte (Carlos Gomes e Ana Lima), **hoje** às 14h, AGENDADA, com o `caso-reuniao-mateus` (eSF Ipê, Juliana Souza, 14:00–15:00, `0139`) e o `caso-reuniao-lucia` (eSF Jacarandá, Renato Farias, 15:00–15:45, `0140`), Usuários do SUS `US-000094` e `US-000095`.
  - `reuniao-realizada-claudia` (`reuniao/dados-demo-ata.ts`), presencial, do CAPS Geral Norte (Carlos Gomes, Ana Lima e Tiago Rocha; presentes na Ata: Carlos Gomes e Ana Lima), **há 3 dias** às 09h no Auditório do CAPS Geral Norte, REALIZADA com Ata só para leitura, com o `caso-discutido-claudia` (UBS Santa Esperança, eSF Ipê, `0137`, `US-000096`, `EM_ACOMPANHAMENTO` com Registro completo) e o `caso-nao-discutido-edson` (UBS Centro, eSF Aroeira, `0138`, `US-000097`, marcado `NAO_DISCUTIDO` e de volta em `EM_ANALISE`).
  - `reuniao-remota-beatriz` (`reuniao/dados-demo-sala.ts`), remota, do CAPS Geral Norte (Carlos Gomes e Ana Lima; Tiago Rocha fora da composição), **hoje** às 14h, AGENDADA, com 3 Casos de 2 UBS (US 145): `caso-sala-beatriz` (UBS Santa Esperança, eSF Ipê, Juliana Souza, 14:25–15:10, `0134`, `US-000086`, com Anexo `genograma-bns.pdf`), `caso-sala-diego` (UBS Centro, eSF Aroeira, Luana Prado, 15:25–16:10, `0135`, `US-000087`) e `caso-sala-eliane` (UBS Santa Esperança, eSF Jacarandá, Renato Farias, 16:25–17:10, `0133`, `US-000085`). `registro/dados-demo.test.ts` confere que nenhum protocolo de demonstração se repete.
  - `reuniao-realizada-raimunda` e `reuniao-realizada-joao` (`analise/dados-demo-conclusao.ts`), Reuniões realizadas com Ata e Registro do encontro completo (com Encaminhamentos pactuados) para `caso-concluido-raimunda` (`CONCLUIDO`, CAPS Geral Norte, há 110 dias) e `caso-acompanhamento-joao` (`EM_ACOMPANHAMENTO`, CAPS i Norte, há 30 dias), completando a demonstração de US 70, 71 e 137.

## Registro do encontro

- **Área própria** (`servico/registro/`), reaproveitada pela tela da Reunião, pela tela do Caso da UBS e pela sala. Um Registro por Caso (`id` = `casoId`), com as seis seções de `SecoesDoRegistro` (`discussao`, `apoio`, `encaminhamentos`, `participacao`, `proximosPassos`, `encerramento`). Os Encaminhamentos (`encaminhamentos.itens`: `responsavel` APS/CAPS/COMPARTILHADA, `acao`, `prazo`) e o `encerramento` (`construirPts`, `novoMatriciamento`) ficam aqui para o PTS, o Caso derivado e o acompanhamento lerem.
- **Regras** (`registro/secoes.ts`): `errosDoRegistro` (o que nem o rascunho aceita: limites, data inválida, prazo anterior à data da Reunião, opção fora da lista, material que não é PDF/DOC/PPT/vídeo de até 10 MB ou link `http(s)`), `pendenciasDoRegistro` (o que falta para encerrar), `situacaoDasSecoes` (concluída = preenchida e sem pendência) e `pendenciasParaEncerrar(ctx, casoId)`. Chaves `<seção>.<campo>` (`encaminhamentos.itens.0.prazo`) e mensagens que começam pelo título da seção.
- **Operações** (`servico.registro`): `registroDoCaso(sessao, casoId)` (para quem vê o Caso, inclusive o Coordenador; `null` antes de a discussão ser aberta) devolve `RegistroParaLeitura` com `editavel`, `daEquipeDaReuniao`, `pendencias`, `situacaoDasSecoes`, `ultimaAlteracao` e `encerrar`. `salvarRascunho(sessao, { casoId, secoes })` substitui só as seções enviadas; só a Equipe da Reunião e os Profissionais da UBS que participam do Caso, e só com ele EM_DISCUSSAO. Recusas: `SEM_PERMISSAO`, `REGISTRO_SO_PARA_LEITURA` (antes de abrir ou depois de encerrar) e `CAMPOS_INVALIDOS`.
- **Telas** (`telas/registro/`): `RegistroDoEncontro` (navegação entre as seções com ✓, "Salvar rascunho", "Avançar" que salva, e "Encerrar e registrar encontro" só para a Equipe, com confirmação; ao encerrar com `construirPts === 'SIM'`, abre `DialogoPreencherPts` oferecendo "Preencher PTS agora" ou "Preencher depois"), `RegistroSoLeitura`, `RegistroNoCaso` (cartão na tela do Caso da UBS) e `TelaRegistroDaUbs` (`/solicitacoes/:id/registro`).

## Projeto Terapêutico Singular (PTS)

- **Área própria** (`servico/pts/`): no máximo um PTS por Caso (`id` = `casoId`), na coleção `pts` (`projetosTerapeuticos`). Criado e editado apenas quando o Caso está em `EM_ACOMPANHAMENTO`, por um Profissional da UBS do Caso (qualquer eSF) ou pela Equipe do Caso (Profissional de Referência ou Matriciador), via `casoVisivel`. Não há versões: vale a última gravação, com carimbo de criação e alteração (`criadoEm`/`criadoPor`, `alteradoEm`/`alteradoPor`, RNF06).
- **Validação** (`pts/validacao.ts`): cinco campos com limites definidos (`diagnostico` 1.000, `objetivosDoCuidado` 500, `metasEAcoes` 1.000, `responsabilidades` 500, `avaliacaoERevisao` 500). Rascunho (`salvarRascunho`) aceita campos vazios mas recusa excesso de caracteres com `CAMPOS_INVALIDOS`; definitivo (`salvarDefinitivo`) exige todos os 5 preenchidos e dentro do limite. Fora de `EM_ACOMPANHAMENTO` (antes do acompanhamento ou quando `CONCLUIDO`), recusa com `CODIGOS_DO_PTS.PTS_SO_PARA_LEITURA`.
- **Operações** (`servico.pts`): `listar(sessao)` (retorna `itens`, os PTS dos Casos visíveis, e `pendentes`, Casos `EM_ACOMPANHAMENTO` com `construirPts === 'SIM'` ainda sem PTS), `ptsDoCaso(sessao, casoId)`, `salvarRascunho(sessao, { casoId, campos })` e `salvarDefinitivo(sessao, { casoId, campos })`. O Coordenador da RAPS lê todos sem poder editar (`SEM_PERMISSAO`); o Administrador do sistema não acessa (`SEM_PERMISSAO`).
- **Telas** (`telas/pts/`): menu "PTS" (`ordem: 50`, `/pts`, `TelaListaDePts`), tela do PTS (`/pts/:casoId`, `TelaPtsDoCaso`, pág. 30, com painel roxo `data-lado="equipe"`, contadores, foco no primeiro erro e modo só leitura), `CartaoPtsNoCaso` (cartão nas telas do Caso da UBS, Equipe e Coordenador) e `DialogoPreencherPts` (modal pós-encerramento, pág. 29).
- Dados de demonstração (`pts/dados-demo.ts`, ordem 82, versão 1): PTS definitivo editável em `caso-discutido-claudia` (atende à US 145), PTS em rascunho em `caso-acompanhamento-joao` e PTS definitivo só para leitura em `caso-concluido-raimunda` (US 137).

## Notificações

- **Área própria** (`servico/notificacoes/`, US 138–142, 148): sem e-mail nem push. Cada notificação na coleção `notificacoes` pertence a uma `contaId` destinatária e guarda `id`, `contaId`, `tipo`, `texto`, `destino`, `lida`, `criadaEm` e `lidaEm`.
- **Emissão** (`notificacoes/emitir.ts`): sempre filtra por **Contas ativas** e respeita a **privacidade entre Casos** (notificações à UBS nunca citam outros Casos nem a quantidade de Casos de uma Reunião).
  - **Equipe** (Profissional de Referência ativo do CAPS + Matriciadores ativos da Equipe): `enviarSolicitacao` e `responderInformacoes` (`destino: /equipe/casos/:casoId`).
  - **Profissionais da UBS do Caso** (Contas ativas `PROFISSIONAL_UBS` da `caso.ubsId`, todas as eSF): `solicitarInformacoes`, `devolver`, `agendarNovaReuniao`, `incluirCasoNaReuniao`, `alterarHorarioDoCaso`, `reagendar`, `cancelar`, `retirarCaso`, `marcarNaoDiscutido` e `concluir` (`destino: /solicitacoes/:casoId/caso`).
  - **Matriciadores da composição** (Contas ativas `MATRICIADOR` de `reuniao.composicao`): `agendarNovaReuniao`, novos Matriciadores em `alterarComposicao`, `reagendar`, `cancelar`, `incluirCasoNaReuniao` e `retirarCaso` (`destino: /agenda/:reuniaoId`).
- **Operações** (`servico.notificacoes`): `listar(sessao)` (devolve `{ naoLidas, itens }` da mais recente à mais antiga, somente da Conta autenticada; Administrador e Coordenador recebem lista vazia sem erro), `marcarComoLida(sessao, notificacaoId)` (idempotente; recusa `NAO_ENCONTRADO` e `SEM_PERMISSAO` para notificação de outra Conta) e `marcarTodasComoLidas(sessao)`.
- **UI** (`telas/notificacoes/SinoDeNotificacoes.tsx`, ligado em `layout/Sino.tsx`): contador de não lidas com `bg-notificacao text-notificacao-foreground`, região `aria-live="polite"` anunciando mudanças no contador (US 148; sem `role="status"`, que fica reservado ao aviso único de cada tela e é usado pelos testes Playwright), `Popover` responsivo (sem rolagem horizontal em 360 px), distinção visual e textual ("Não lida" / "Lida"), marcação individual ou em lote ("Marcar todas como lidas") e clique no item que marca como lida e navega para `destino`.
- Dados de demonstração (`notificacoes/dados-demo.ts`, ordem 90, versão 1): notificações iniciais coerentes com os Casos e Reuniões de demonstração para UBS Santa Esperança (2 não lidas + 2 lidas), UBS Centro (2 não lidas), CAPS Geral Norte (2 não lidas para Carlos/Tiago; 3 para Ana Lima, incluindo Reunião de hoje) e CAPS AD Norte (Fernanda e Gustavo).

## Caso derivado

- **Regra e operações** (`servico/caso/derivado.ts`, expostas em `servico.caso`; ADR 0008, US 134, 135):
  - `servico.caso.criarCasoDerivado(sessao, casoDeOrigemId)` cria um novo Caso em `RASCUNHO` (`CRIAR_SOLICITACAO`) com `casoDeOrigemId: origem.id`, `protocolo: null`, `classificacaoDaEquipe: null`, `devolucao: null`, `pedidosDeInformacoes: []` e cópia por valor das 6 etapas da Solicitação, com `identificacao.dataDaSolicitacao = hoje(ctx)`, `participacao.confirmacao = false` e **sem Anexos**. Se a Equipe de matriciamento (ou o CAPS) da origem não estiver mais ativa na Região, `equipeId` nasce `null` (RN13). O Caso de origem não é alterado.
  - Disponível apenas para **Profissionais da UBS do Caso** (qualquer eSF da mesma UBS) quando o Caso está em `EM_ACOMPANHAMENTO` ou `CONCLUIDO` e o Registro do encontro tem `encerramento.novoMatriciamento` igual a `'SIM'` ou `'A_DEFINIR'`. Fora dessas condições recusa com `CODIGOS_DO_CASO.DERIVACAO_NAO_PERMITIDA`; outros Perfis ou outra UBS recebem `SEM_PERMISSAO`; Conta inativa recebe `SESSAO_INVALIDA`; Caso inexistente recebe `NAO_ENCONTRADO`.
  - `servico.caso.vinculosDoCaso(sessao, casoId)` devolve `casoDeOrigem`, `casosDerivados` (ordenados do mais recente ao mais antigo, ambos filtrados por `casoVisivel`: a Equipe não vê derivados em `RASCUNHO` nem Casos de outra Equipe; UBS e Coordenador veem todos os da sua visibilidade) e `novaSolicitacao` (`DisponibilidadeDeDerivacao`). `abrirSolicitacao` também traz `casoDeOrigem` e `CasoParaLeitura` traz `casoDeOrigemId`.
- **Telas** (`telas/caso/VinculosDoCaso.tsx`): `VinculosDoCaso` (usado em `TelaCasoDaUbs`, `PainelDoCaso` e `TelaCasoDaConsulta`, com links específicos do Perfil e o botão "Nova solicitação a partir deste Caso" na UBS quando disponível) e `AvisoCasoDeOrigem` (referência e link para o Caso de origem em `TelaSolicitacao` e `TelaResumoDaSolicitacao`).
- Dados de demonstração (`caso-derivado/dados-demo.ts`, ordem 85, versão 1): `caso-derivado-claudia` (`MAT-<ano>-0132`, `EM_ANALISE`, UBS Santa Esperança → CAPS Geral Norte), derivado de `caso-discutido-claudia` (`MAT-<ano>-0137`, `EM_ACOMPANHAMENTO` com `novoMatriciamento: 'A_DEFINIR'`). Atende à US 145 sem repetir protocolos.

## Componentes shadcn instalados

Em `src/components/ui/`: `alert`, `alert-dialog`, `avatar`, `badge`, `button`, `card`, `checkbox`, `dialog`, `input`, `label`, `native-select`, `popover`, `radio-group`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`, `tabs`, `textarea` e `tooltip`. O estilo é `radix-nova` e os ícones são lucide.

Instale com `npx shadcn add <nome>` (a CLI já está nas dependências) e traduza para pt-BR os textos fixos, como o "Close" do `dialog`, que vira "Fechar". Se dois tickets instalarem o mesmo componente, fique com uma versão só.

Os apoios de formulário (`Obrigatorio`, `ErroDoCampo`, `TextoComContador`, `CartaoDeTexto`, foco no primeiro erro) estão em `telas/organizacao/formulario.ts`, `telas/organizacao/componentes.tsx` e `telas/solicitacao/campos.tsx`. Reaproveite esses apoios em vez de criar outros.
