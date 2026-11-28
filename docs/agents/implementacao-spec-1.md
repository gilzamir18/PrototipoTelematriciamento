# Memória da implementação da spec #1

Arquivo de passagem de trabalho para qualquer agente ou pessoa que continue a implementação, de qualquer empresa ou ferramenta. **Mantenha-o atualizado:** a cada merge na branch de integração, atualize a tabela de tickets e a data abaixo no mesmo push.

Última atualização: 2026-11-28 (após a revisão final). **Os 25 tickets e a revisão final estão mergeados**; o PR #28 saiu de draft e aguarda a revisão humana e o merge na `main`, que só a pessoa responsável faz.

## Onde está cada coisa

- **Repositório:** fork `gilzamir18/PrototipoTelematriciamento`.
  - Nunca crie, comente, rotule ou feche nada no upstream `documentospetsaudedigital-rgb/PrototipoTelematriciamento`.
  - O `gh` instalado é antigo (2.4) e, dentro do clone, aponta para o upstream. Passe `--repo gilzamir18/PrototipoTelematriciamento` em todo comando.
- **Spec:** issue #1 (rótulo `spec`; nunca é implementada diretamente).
- **Tickets:** issues #3 a #27, sub-issues da #1, com bloqueios nativos do GitHub. O título começa pela ordem original (`01`…`25`). Leia um ticket com `gh issue view <n> --repo gilzamir18/PrototipoTelematriciamento`.
- **Branch de integração:** `integracao/spec-1`, com o PR draft #28 para a `main`. O PR fecha a spec e todos os tickets quando for mergeado; os tickets **não** são fechados um a um.
- **Publicação:** cada push em `integracao/spec-1` ou na `main` roda o CI e publica no GitHub Pages: https://gilzamir18.github.io/PrototipoTelematriciamento/
- **Documentos de domínio:** `GLOSSARY.md` e `docs/adr/` (0001–0009). Use os termos do glossário em pt-BR nos identificadores (ADR 0002).
- **Código:** `prototipo01/`. Comandos em `prototipo01/README.md`; convenções obrigatórias em `prototipo01/CONVENCOES.md`.
- **Telas dos clientes:** PDF `RESULTADOS - Projeto PET Telematriciamento_TELAS.pdf`, fora do repositório porque é dos clientes e o fork é público. Na máquina original, as páginas estão renderizadas em `/home/professor/lab/petsaudedigital_test/notas-implementacao/telas/p-NN.png`; o fluxo está nas págs. 10–30.
- **Roteiros manuais:** um por ticket, com as págs. do PDF e o checklist de acessibilidade, em `docs/roteiros/NN.md` (índice em `docs/roteiros/README.md`), mais `docs/roteiros/revisao-final.md`. Os dos tickets #3 a #8 foram refeitos na revisão final, porque os originais se perderam.

## Estado dos tickets

| Ticket | Título | Bloqueado por | Estado |
|---|---|---|---|
| #3 | Esqueleto publicado | — | mergeado |
| #4 | Backend simulado, login e roteamento por Perfil | #3 | mergeado |
| #5 | Regiões e Unidades de Saúde | #4 | mergeado |
| #6 | Contas por Perfil, com categoria profissional | #4 | mergeado |
| #7 | Equipe de matriciamento do CAPS | #4 | mergeado |
| #8 | Solicitação: assistente de 6 etapas, etapa 1 e rascunho | #4 | mergeado |
| #9 | Solicitação: etapas 2 a 6 e resumo | #8 | mergeado |
| #10 | Anexos da Solicitação | #9 | mergeado |
| #11 | Envio da Solicitação | #9 | mergeado |
| #12 | Tela inicial da UBS e acompanhamento do Caso | #11 | mergeado |
| #13 | Gestão do matriciamento e Classificação da Equipe | #11 | mergeado |
| #14 | Pedido de informações e resposta da UBS | #12, #13 | mergeado |
| #15 | Devolução com orientações | #12, #13 | mergeado |
| #16 | Agendar nova Reunião com um Caso | #12, #13 | mergeado |
| #26 | Consulta do Coordenador da RAPS | #13 | mergeado |
| #17 | Incluir Casos numa Reunião agendada | #16 | mergeado |
| #19 | Andamento presencial e Registro do encontro | #16 | mergeado |
| #18 | Alterar Reunião agendada | #17 | mergeado |
| #20 | Sala simulada com privacidade por Caso | #17, #19 | mergeado |
| #21 | Casos não discutidos, Ata da Reunião e encerramento | #19 | mergeado |
| #22 | PTS | #19 | mergeado |
| #23 | Concluir o Caso | #19 | mergeado |
| #24 | Caso derivado | #19 | mergeado |
| #25 | Notificações | #14, #15, #18, #21, #23 | mergeado |
| #27 | Dados de demonstração completos | #10, #20, #21, #22, #24 | mergeado |

"Em andamento" significa que a branch do ticket existe, mas pode estar incompleta ou nem ter sido enviada. Antes de retomar, confira `git log origin/<branch>` e o worktree local. Se não houver nada útil, recomece o ticket a partir da integração.

## Ordem de execução

Um ticket pode começar quando todos os que o bloqueiam estão **mergeados na integração**. Rode no máximo **2 tickets ao mesmo tempo**: é um limite de custo combinado com o tutor. Ordem sugerida, que respeita os bloqueios:

1. ~~#16, #17, #18, #19, #20, #21, #22, #23 e #24~~ (feitos).
2. ~~#25 e #27~~ (feitos).
3. ~~Revisão final~~ (feita na branch `revisao/spec-1`): revisão de código em dois eixos (padrões e spec), correções, roteiros #3 a #8 refeitos e versionados e PR #28 fora de draft.
4. **Próximo passo (humano):** revisar e mergear o PR #28 na `main`. Depois do merge:
   - tirar `integracao/spec-1` do gatilho de publicação em `.github/workflows/ci-pages.yml`, para que só a `main` publique no GitHub Pages (US 157); até o merge, a integração publica para que o link mostre o trabalho mais recente;
   - levar aos clientes as "Decisões a confirmar com os clientes" abaixo.

## Melhorias sugeridas (não bloqueiam o merge)

Smells que a revisão de padrões apontou e que ficaram para depois, por serem julgamento:
- Os carregadores de dados de demonstração remontam à mão o histórico da Reunião e repetem `evoluirSituacao` e `instanteEmBrasilia` (`reuniao/dados-demo-ata.ts`, `analise/dados-demo-conclusao.ts`, `sistema/dados-demo.ts`). Um auxiliar em `reuniao/aplicar.ts` juntaria isso.
- `derivarCaso` (`caso/derivado.ts`) repete o esqueleto de `criarCaso` (`caso/area.ts`).
- `TelaAgenda` escolhe a aba da Gestão pelo estado do Caso, em paralelo a `abaDoEstado` (`analise/area.ts`); `TelaDaReuniao` e `TelaReuniaoDaConsulta` decidem quando há Ata pelo estado.
- A lista "Equipe de matriciamento" é montada igual em `TelaAgenda`, `TelaDaReuniao` e `TelaReuniaoDaConsulta`.
- `DialogoAgendar.tsx` (~790 linhas) e `AcoesDeAlteracaoDaReuniao.tsx` (~660, cinco diálogos) poderiam ser divididos.
- O lint avisa `set-state-in-effect` em `SinoDeNotificacoes.tsx`.

## Como implementar um ticket

1. Crie um worktree a partir da integração: `git worktree add ../tNN -b ticket/NN-<slug> origin/integracao/spec-1`.
2. Leia o ticket, a seção correspondente da spec #1, `GLOSSARY.md`, `docs/adr/`, `prototipo01/CONVENCOES.md` e as páginas do PDF que o ticket cita.
3. Construa com testes primeiro (TDD), por fatias verticais:
   - Regras de negócio ficam só no backend simulado (`src/servico/<area>/`) e são testadas pela interface pública do serviço, com Vitest.
   - Cada ticket tem pelo menos um teste Playwright do caminho feliz com axe.
   - Não escreva testes de componente.
   - A mudança de estado do Caso passa só por `servico/caso/aplicar.ts`; a da Reunião, só por `servico/reuniao/aplicar.ts` (máquina em `reuniao/maquina-de-estados.ts`). O Registro do encontro é a área `servico/registro/`; quem participa de uma Reunião ou Caso está em `reuniao/participantes.ts`.
   - Protocolos de demonstração: `0131`–`0157` estão usados e o próximo Envio real recebe `0158`; novos Casos de demonstração devem usar `0130` ou menos (há teste que falha se um protocolo se repetir). Usuários do SUS de demonstração: `US-000084`–`US-000110` usados; novos usam `US-000083` ou menos.
4. Ao mexer em dados de demonstração, suba a `versao` da área.
5. Rode em `prototipo01`, todos passando: `npm run lint`, `npm test`, `npm run typecheck`, `npm run build` e `PORTA_E2E=42NN npm run test:e2e`.
6. Commits em pt-BR.
7. Antes de terminar, rode `git fetch origin && git merge origin/integracao/spec-1`, resolva os conflitos, rode tudo de novo e faça `git push -u origin ticket/NN-<slug>`.
8. Escreva o roteiro manual e o checklist de acessibilidade (teclado, leitor de tela, contraste, zoom de 200%, 360 px) em `docs/roteiros/NN.md` e acrescente-o ao índice.
9. Registre convenções novas no `CONVENCOES.md`, no mesmo commit.

## Como fazer o merge na integração

1. No worktree da integração, rode `git fetch origin && git merge --ff-only origin/integracao/spec-1`.
2. Rode `git merge --no-ff origin/ticket/NN-<slug> -m "Merge ticket #NN: <título>"`.
3. Se a branch do ticket já continha a ponta da integração, `git diff origin/ticket/NN-<slug> HEAD` sai vazio e os testes do ticket valem. Senão, rode lint, testes, typecheck, build e Playwright antes do push.
4. Atualize a tabela deste arquivo, faça o commit e o `git push origin integracao/spec-1`.

## Regras para mudanças futuras

- Operações novas que alteram o Caso devem entrar na tabela `ALTERACOES` de `consulta.test.ts` (recusa ao Coordenador).
- Operações novas que mudam o Caso ou a Reunião devem chamar a emissão em `servico/notificacoes/emitir.ts` (#25).
- O sino usa só `aria-live` (sem `role="status"`), porque os testes Playwright esperam um único `role="status"` por tela. O `e2e/axe.ts` espera as animações finitas terminarem antes de analisar: no meio do fade dos diálogos, o axe acusava falso contraste insuficiente.


## Decisões a confirmar com os clientes

Foram tomadas durante a implementação, porque a spec e os mockups não as definem:
- "Outra (especifique)" aceita até 200 caracteres.
- O início do problema não pode ser uma data futura.
- Desmarcar "Outra" apaga o texto dela.
- A etapa 6 só é marcada como concluída com a confirmação de veracidade.
- O tema do Caso é a síntese da etapa 5 ou, se ela estiver vazia, o Motivo do matriciamento.
- A "próxima ação" é um texto fixo para cada estado.
- As orientações da Devolução aceitam até 1.000 caracteres.
- Os Anexos aparecem numa aba, e não num cartão lateral como no mockup.
- Não é possível remover um Anexo do rascunho.
- A pergunta do Pedido de informações e a resposta da UBS aceitam até 1.000 caracteres.
- O modal de agendamento tem "Horário do Caso" (horário e duração), que o mockup não mostra.
- A duração de um Caso vai de 1 a 240 minutos, sem passar da meia-noite.
- A Agenda da UBS mostra Reuniões com Casos de qualquer eSF da UBS; a UBS não vê o fim previsto da Reunião.
- "Incluir em reunião agendada" é uma opção dentro do mesmo modal de agendamento; o horário sugerido é o fim previsto da Reunião.
- O aviso de conflito entre Reuniões aparece depois de agendar e não identifica o outro Caso.
- A UBS vê uma faixa "Telematriciamento agendado" por Caso agendado.
- Só a Equipe da Reunião encerra um Caso, embora a pág. 28 mostre a Profissional da UBS encerrando.
- Limites do Registro: ação do Encaminhamento 500 caracteres, "Outro" 200, Próximos passos 1.000, link 500, até 10 materiais; materiais PDF, DOC, PPT ou vídeo (MP4, WEBM, MOV) até 10 MB, ou link.
- Prazo de Encaminhamento anterior à data da Reunião é recusado já no rascunho; "Outro" sem texto bloqueia o encerramento; Contribuições do usuário são obrigatórias mesmo sem participação; "Avançar" salva o rascunho.
- Ata da Reunião (#21): texto geral até 1.000 caracteres (inválidos recusados no rascunho; vazios bloqueiam apenas o encerramento); visível apenas à Equipe da Reunião e ao Coordenador da RAPS; criada a partir de EM_ANDAMENTO (`null` enquanto AGENDADA); clicar em "Encerrar reunião" com alterações pendentes salva o rascunho antes da confirmação; qualquer Caso AGUARDANDO pode ser marcado como "não discutido" mesmo com outro em discussão.
- Alterar Reunião agendada (#18): ações de reagendar, alterar composição, cancelar, alterar horário e retirar Caso ficam na tela da Reunião (`/agenda/:reuniaoId`); reagendar exige que a nova data mantenha o início e todos os Casos no futuro; cancelar ou retirar o único Caso esvazia `reuniao.casos` preservando o histórico; alterar horário de Caso exige horário não anterior ao início da Reunião.
- PTS (#22): bloco "PTS aguardando preenchimento" no topo do menu "PTS" para Casos `EM_ACOMPANHAMENTO` com `construirPts = 'SIM'` sem PTS; edição contínua (rascunho ou definitivo) permitida enquanto `EM_ACOMPANHAMENTO`, sem versionamento, preservando `criadoPor`/`criadoEm` e atualizando `alteradoPor`/`alteradoEm`; qualquer Caso em `EM_ACOMPANHAMENTO` pode receber PTS mesmo sem `construirPts = 'SIM'` prévio; menu "PTS" visível também ao Coordenador da RAPS em modo somente leitura.
- Sala simulada (#20): cronômetro conta desde o início real da Reunião para a Equipe e desde o início real da discussão do Caso para a UBS (preservando privacidade sobre Casos anteriores); objetivos do agendamento são divididos por quebra de linha ou `;` em itens marcáveis na pauta da sala (estado local); botão "Acessar sala do telematriciamento" aparece para a UBS participante também enquanto a Reunião remota está `AGENDADA` ou o Caso `AGUARDANDO`, levando à tela de espera.
- Concluir o Caso (#23): no bloco "Ações" da Gestão do matriciamento, Casos em `EM_ACOMPANHAMENTO` ou `CONCLUIDO` (motivo `CONCLUIDO`) exibem "Concluir Caso" em vez das ações da Análise; a conclusão exige confirmação explícita (sem texto obrigatório); Encaminhamentos pactuados aparecem em cartões ordenados com responsável, ação e prazo para manter legibilidade em 360 px e zoom de 200%.
- Notificações (#25): a UBS recebe notificações de todas as eSF da sua UBS; na alteração de composição, só os Matriciadores novos são notificados; Administrador e Coordenador da RAPS não recebem notificações; o texto cita o Caso pelas iniciais e pelo protocolo.
- Dados de demonstração completos (#27): a Reunião em andamento da Região Sul (`reuniao-em-andamento-sonia`, CAPS Geral Sul) começa hoje às 09h, para que todos os estados da Reunião existam a qualquer hora; ela já traz rascunho do Registro do encontro e da Ata.
- Aviso de conflito (revisão final): o aviso de que a eSF tem outro Caso no mesmo horário só diz o CAPS quando a outra Reunião é da mesma Equipe; com outra Equipe, diz "em outra Reunião de matriciamento", para não revelar a uma Equipe um Caso que não lhe foi enviado.
- A UBS não vê o início nem o fim reais da Reunião inteira, só os do seu Caso (revisão final).
- Caso derivado (#24): quando a Equipe/CAPS do Caso de origem foi inativada antes da derivação, `equipeId` no derivado nasce `null` (RN13); permite criar múltiplos Casos derivados a partir da mesma origem; vínculos passam por `casoVisivel` (privacidade entre Equipes); botão "Nova solicitação a partir deste Caso" aparece na UBS apenas quando elegível.
- O Coordenador da RAPS também vê Casos em RASCUNHO (regra `casoVisivel`).
- Regras de cadastro do #5:
  - uma Região só é inativada sem Unidades de Saúde ativas;
  - uma UBS não vira CAPS, nem o contrário;
  - o nome é único, sem diferença de maiúsculas nem de acentos.
