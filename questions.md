# Interrogatório: telas dos clientes × spec #1

Fonte: `RESULTADOS - Projeto PET Telematriciamento_TELAS.pdf`, págs. 10–30.
Legenda: ✅ respondida · ⏳ aberta. ➡️ = recomendação.

## Rodada 1

**Q1 ✅ Papel das telas.** São a nova referência do fluxo e dos campos entre UBS e Equipe. Valem mais que o REQ **só no que elas mostram**. O REQ continua valendo para administração, Contas, permissões e Região. A precedência fica TELAS > REQ > UC > PNG. A spec #1 será revisada ou substituída, e os tickets refeitos.
→ Resposta: (a), concordo.

**Q2 ✅ Fidelidade.** Campos, etapas, ações e estados valem ao pé da letra. Nomes, datas, números e incoerências dos mockups são ilustrativos: CAPS Geral × CAPS AD, datas entre 2025 e 2026, "A.S.P." × "M.S.". Quando houver ambiguidade, eu pergunto em vez de supor.
→ Resposta: concordo.

**Q3 ✅ Identidade visual.** Entram no tema do shadcn (ADR 0004) o logo da fita de Möbius, o nome e o slogan, a barra lateral escura, o azul da UBS e o roxo da Equipe. Tudo passa por checagem de contraste WCAG 2.2 AA. A faixa "Protótipo" continua.
→ Resposta: concordo.

## Rodada 2

**Q4 ✅ Atendimento sai do MVP.** O Caso nasce direto do assistente "Nova solicitação". Saem RF08, RF09, RN07 e o histórico de Atendimentos. A Classificação de risco passa a ser campo do Caso.
➡️ Sim. → Resposta: concordo.

**Q5 ✅ Usuário do SUS no assistente.** O campo "Usuário(a)" busca ou cadastra o Usuário (nome, nascimento, município, US-000123). Fora do cadastro, ele aparece como iniciais e idade. CPF/CNS é opcional e aceita só valor mascarado e fictício.
➡️ Sim. → Resposta: concordo.

**Q6 ✅ "Equipe solicitante".** Vira **Equipe de Saúde da Família (eSF)**: uma lista fixa por UBS nos dados de demonstração, registrada no Caso, sem cadastro pelo Administrador.
➡️ Sim. → Resposta: concordo.

**Q7 ✅ Classificação de risco.** São dois campos de 3 níveis, sempre com nome e cor juntos:
- a Classificação de risco da UBS, que não muda depois do Envio;
- a Classificação da Equipe, opcional e editável.

A lista da Equipe mostra a da Equipe quando existe e, sem ela, a da UBS. A escala de 4 níveis do PEC sai.
➡️ Sim. → Resposta: concordo.

**Q8 ✅ Destino do Caso.** Cada CAPS tem sua Equipe, e uma Região pode ter várias. A UBS escolhe a Equipe na etapa 1. O modal de envio vem com essa Equipe marcada, só para confirmar. RN02 e RN10 são reescritas.
➡️ Sim. → Resposta: concordo.

**Q9 ✅ Fila vira Rascunho.** Saem a Fila e o reordenamento (RF10, RF11, RN08, RN09). `NA_FILA` vira `RASCUNHO`. O Envio exige todos os campos obrigatórios das 6 etapas.
➡️ Sim. → Resposta: concordo.

**Q10 ✅ Documento de matriciamento.** O texto único (RN11, RN15) é substituído por dois registros:
- a **Solicitação** (6 etapas), da UBS, só para leitura depois do Envio;
- um **Registro do encontro** por Reunião.

O RNF06 ("última alteração por…") continua.
➡️ Sim. → Resposta: concordo.

**Q11 ✅ Ações da Equipe sobre o Caso recebido.**

| Ação | Efeito |
|---|---|
| Agendar | O Caso vai para a Reunião |
| Solicitar informações | Pergunta obrigatória. O Caso fica `AGUARDANDO_INFORMACOES`, a UBS responde num campo de resposta e o Caso volta à Equipe |
| Devolver com orientações | Orientações obrigatórias. O Caso é concluído sem Reunião (equivale ao antigo "Dispensa Reunião", compatível com a RN12) |

O bloco na tela passa a se chamar "Ações", não "Encaminhamentos".
➡️ Sim. → Resposta: concordo.

**Q12** ~~Um Caso por encontro~~. **Retirada:** contrariava a RN12 inteira. Foi substituída por Q12a e Q12b.

> RN12: Cada caso poderá ser associado a no máximo uma reunião; uma reunião poderá discutir vários casos.

**Q12a ✅ Uma Reunião com vários Casos.** Mantemos a RN12 como está, com um Registro por Caso dentro da Reunião. Fica uma pergunta para os clientes: há conflito de privacidade quando o Usuário ou a família participam de uma Reunião com vários Casos?
➡️ Sim, mantemos. → Resposta: concordo.

**Q12b ✅ "Agendar novo matriciamento?" (pág. 28).**
- (a) Novo encontro no mesmo Caso. Viola a RN12.
- (b) O Caso fica "Em acompanhamento", e o novo matriciamento é um **novo Caso**, ligado ao anterior e com os dados já preenchidos a partir dele.
- (c) A resposta é só informativa.

Fica uma pergunta para os clientes: mesmo Caso ou Caso novo?
➡️ (b). → Resposta: concordo.

**Q13 ✅ Quem preenche o Registro do encontro.** O Relator sai (RN06, RF20), e a ADR 0001 é marcada como substituída. Qualquer participante com Conta (UBS do Caso ou Equipe) preenche. Há rascunho. O encontro só é encerrado com as seções obrigatórias preenchidas (pág. 24).
➡️ Sim. → Resposta: concordo.

**Q14 ✅ Sala de vídeo e encontro presencial.**
- **Remoto:** sala simulada, com avatares e iniciais, cronômetro e botões só visuais. Os painéis Informações e Registro funcionam. O Chat fica desabilitado.
- **Presencial:** o mesmo Registro é aberto pela tela do Caso, com o botão "Registrar encontro", a partir da data agendada.

Isso fecha a pendência do UC14 (vídeo integrado ou link externo) a favor do vídeo integrado.
➡️ Sim. → Resposta: concordo.

**Q15 ✅ Encaminhamento redefinido.** Passa a ser a **ação pactuada no encontro, com responsável (APS, CAPS ou Compartilhada) e prazo**. Indicar o Usuário para outro serviço vira um caso particular disso.
➡️ Sim. → Resposta: concordo.

**Q16 ✅ PTS.** Entra no MVP: um PTS por Caso, criado depois da Reunião, editável pela UBS e pela Equipe, listado no menu "PTS", sem versões.
➡️ Sim. → Resposta: concordo.

**Q17 ✅ Itens fora do fluxo principal.**
- **Funcionam:** Agenda, notificações (sino), a faixa "agendado pelo CAPS" e "Minhas Solicitações".
- **Só aparência**, com aviso "fora do escopo do protótipo": indicadores, Educação Permanente, Relatórios, Rede de Apoio, Avisos, Configurações e Suporte.

➡️ Sim. → Resposta: concordo.

**Q18 ✅ Spec #1 e revisões em andamento.** Depois da sua confirmação final:
- comentar na #1 e na #3 para pausar as revisões;
- criar uma spec nova com `/to-spec`;
- fechar a #1 e as revisões abertas (#3, #5–#9) como substituídas;
- gerar os tickets de novo com `/to-tickets`.

➡️ Sim. → Resposta: concordo.

## Rodada 3

**Q19 ✅ Termos do glossário.** As telas chamam o assistente da UBS de "pré-matriciamento", e o glossário hoje proíbe esse uso.
- **Pré-matriciamento** passa a ser a etapa em que a UBS prepara a Solicitação.
- O trabalho da Equipe sobre o Caso recebido passa a se chamar **Análise**, como a aba "Em análise".
- **Solicitação** deixa de ser um termo proibido e passa a designar o formulário de 6 etapas.
- **Reunião de matriciamento** continua como termo de domínio. "Encontro" e "telematriciamento" ficam como rótulos de tela aceitos.
➡️ Sim. → Resposta: concordo.

**Q20 ✅ Equipe por CAPS e Perfis.** O Coordenador da RAPS cria o Profissional de Referência ligado a um CAPS. O Profissional de Referência cria a Equipe desse CAPS, com uma Equipe ativa por CAPS.
- Profissional de Referência e Matriciador podem classificar e pedir informações.
- Só o Profissional de Referência agenda, devolve à UBS e conclui o Caso.
➡️ Sim. → Resposta: concordo.

**Q21 ✅ Participantes da Reunião.** As Contas ganham **categoria profissional** (Psiquiatra, Enfermeira, ACS…) e o Profissional da UBS ganha a sua **eSF**.
- "Composição da equipe matriciadora" é a escolha entre os Matriciadores da Equipe.
- "Equipe da UBS (solicitante)" são as Contas da eSF do Caso.
- O cadastro de Convidados sai (RF14). No lugar entram as marcações Usuário e Família e o campo de texto "Outros (especificar)".
➡️ Sim. → Resposta: concordo.

**Q22 ✅ Máquina de estados do Caso.**
`RASCUNHO → ENVIADO → EM_ANALISE ⇄ AGUARDANDO_INFORMACOES → REUNIAO_AGENDADA → EM_ACOMPANHAMENTO → CONCLUIDO`
- `ENVIADO` passa a `EM_ANALISE` na primeira vez que alguém da Equipe abre o Caso. Fica registrado quem abriu e quando.
- "Devolver" leva de `ENVIADO` ou `EM_ANALISE` direto para `CONCLUIDO`, com motivo "devolvido".
- Cancelar a Reunião devolve o Caso a `EM_ANALISE`.
➡️ Sim. → Resposta: concordo.

**Q23 ✅ Depois da Reunião.** Encerrar o Registro leva o Caso a `EM_ACOMPANHAMENTO`. O Profissional de Referência conclui quando quiser (RF24).
- Se o encerramento disser "novo matriciamento = Sim" ou "A definir", a UBS vê o botão "Nova solicitação a partir deste Caso".
- Esse botão cria um Caso ligado ao anterior, com os dados já preenchidos (Q12b).
➡️ Sim. → Resposta: concordo.

**Q24 ✅ Reunião com vários Casos na prática.**
- O modal "Agendar" oferece duas opções: "nova Reunião" ou "incluir numa Reunião AGENDADA da Equipe".
- A sala mostra os Casos da pauta, e cada um tem o seu Registro.
- A Reunião só é encerrada quando todos os Registros estiverem completos.
- Ficam valendo da spec #1: reagendar (vale para todos os Casos), cancelar e retirar um Caso (que volta a `EM_ANALISE`).
➡️ Sim. → Resposta: concordo.

**Q25 ✅ Anexos.** Valem os formatos e limites das telas:
- genograma, ecomapa e anexos: PDF, PNG ou JPG, até 10 MB;
- materiais do Registro: PDF, DOC, PPT, vídeo ou link.

Guardamos só os metadados, como já estava na spec, e abrir um anexo avisa que ele não está disponível. A RN14 é atualizada. Na sala, "Documentos do caso" lista os anexos do Caso e o "Resumo da solicitação" (uma tela, não um PDF).
➡️ Sim. → Resposta: concordo.

**Q26 ✅ Telas sem desenho.**
- O Início da Equipe é a tela "Gestão do matriciamento".
- O Caso visto pela UBS depois do Envio reusa as abas da tela da Equipe (pág. 18), só para leitura, e acrescenta:
  - o estado;
  - a pergunta da Equipe com o campo de resposta (`AGUARDANDO_INFORMACOES`);
  - os detalhes da Reunião;
  - os Encaminhamentos com prazos.
➡️ Sim. → Resposta: concordo.

**Q27 ✅ Dados de demonstração.** 2 Regiões. Cada uma tem:
- 2 UBS, cada uma com 2 eSF;
- CAPS Geral, AD e i, cada um com a sua Equipe;
- Contas de todos os Perfis, com categoria profissional;
- Casos em todos os estados;
- uma Reunião com 2 Casos e uma Reunião já realizada, com PTS.
➡️ Sim. → Resposta: concordo.

## Rodada 4

**Q28 ✅ Seção "Próximos passos" do Registro.** Ela aparece no menu do Registro (págs. 24–28), mas não há desenho do conteúdo.
➡️ Campo de texto opcional "Próximos passos", seguido da etapa "Encerramento do encontro" com as duas perguntas da pág. 28 (PTS? novo matriciamento?).
→ Resposta: concordo.

**Q29 ✅ Encaminhamentos obrigatórios no Registro.** O título do Registro diz "(obrigatório)", e as colunas Ação e Prazo têm asterisco.
➡️ Ao menos 1 Encaminhamento por Caso para encerrar, com responsável, ação e prazo preenchidos. O prazo não pode ser anterior à data da Reunião.
→ Resposta: concordo.

## Rodada 5: revisão da Q12a após manifestação de um cliente

> Cliente: na lógica da plataforma não faz sentido uma mesma reunião discutir mais de um caso, porque os encaminhamentos de cada caso são diferentes. Se a equipe quiser discutir vários casos numa tarde, agenda um às 14h e outro às 15h, encerra a primeira chamada com todos os encaminhamentos e entra na outra. "Uma chamada para cada caso."

**Q30 ✅ Reunião com vários Casos, cada um na sua chamada (revisa Q12a e Q24).** Leitura conciliada entre o cliente e o tutor:
- **Reunião de matriciamento** é o encontro dos profissionais: Equipe, data, modalidade, local e composição. Tem um ou mais Casos, e cada Caso está em no máximo uma Reunião (1ª parte da RN12).
- **Cada Caso dentro dela** tem horário, participantes, objetivos, sala, Registro e **encerramento próprios**. Encerrar A leva A para Em acompanhamento, mesmo que B ainda não tenha sido discutido.
- Participantes de um só Caso, como a eSF, veem e entram apenas na chamada do seu Caso. A Equipe vê a Reunião inteira.
- A Reunião fica REALIZADA quando todos os seus Casos forem encerrados.
- No presencial vale a mesma lógica, sem vídeo.

Uma primeira versão (uma Reunião por Caso) foi descartada: atendia ao "uma chamada para cada caso", mas não à necessidade de aproveitar o encontro.
→ Resposta: concordo.

**Q31** ~~Duração e choque de horários~~. Reformulada na rodada 6, porque o horário passou a ser de cada Caso.

**Q12b confirmada pelo tutor.** "Novo matriciamento" abre um Caso novo, ligado ao anterior (ADR 0008, aceita).

## Rodada 6: a Reunião e os Casos dentro dela

**Q32 ✅ Sem termo novo.** Proposta original: chamar de "Encontro" a parte de cada Caso. Descartada pelo tutor, que definiu o modelo assim:
- A **Reunião de matriciamento** é o encontro em que vários Casos são discutidos.
- A Reunião tem registro próprio: horário de início, horário de fim e uma **ata geral**.
- Cada Caso ligado à Reunião tem horário próprio de discussão e é tratado individualmente, com o seu **Registro do encontro**.
- Exemplo: a Reunião R, em 11/11/2027, começa às 14h e discute o Caso A às 14:25, o B às 15:25 e o C às 16:25.

No glossário entra a **Ata da Reunião**, e "ata" sai da lista de termos a evitar do Registro do encontro.
→ Resposta do tutor (acima).

**Q33 ✅ Horários.**
- A Reunião tem horário de início agendado.
- Cada Caso tem horário de discussão (≥ início da Reunião) e duração (60 minutos por padrão).
- Os Casos da mesma Reunião não podem se sobrepor (**bloqueia**).
- O fim previsto da Reunião é o fim do último Caso.
- Entre Reuniões diferentes, o sistema **avisa, sem bloquear**, se um Matriciador da composição ou a eSF do Caso tiver outro compromisso no mesmo intervalo.
→ Concordo.

**Q34 ✅ Agendamento e alterações.** O modal "Agendar", aberto a partir do Caso, oferece duas opções:
- "nova Reunião": data, início, modalidade, local, composição e os dados deste Caso;
- "incluir numa Reunião AGENDADA da Equipe": só os dados do Caso (horário, duração, participantes e objetivos).

Depois, o Profissional de Referência pode reagendar a data da Reunião, mudar o horário de um Caso, alterar a composição e retirar um Caso ainda não discutido (o Caso volta a `EM_ANALISE`). Retirar o único Caso de uma Reunião não iniciada equivale a cancelá-la.
→ Concordo.

**Q35 ✅ Início, fim e Casos não discutidos.**
- Um membro da Equipe clica em "Iniciar reunião", e o sistema registra o início real.
- Os Casos podem ser discutidos e encerrados em qualquer ordem.
- Um Caso que não deu tempo de discutir é marcado "não discutido" e volta a `EM_ANALISE` para outra Reunião (RN12 permite, porque ele sai desta).
- "Encerrar reunião" exige três coisas:
  - todos os Casos encerrados ou marcados "não discutido";
  - a Ata preenchida;
  - o registro do fim real.
- Estados da Reunião: AGENDADA → EM_ANDAMENTO → REALIZADA, ou CANCELADA (só antes de iniciar).
→ Concordo.

**Q36 ✅ Sala remota e privacidade.**
- Uma sala por Reunião. A Equipe (Profissional de Referência e composição) fica nela do início ao fim.
- Quando a Equipe abre a discussão de um Caso, só os participantes daquele Caso (eSF, Usuário, Família, Outros) podem entrar.
- Ao encerrar o Caso, eles saem e veem "A chamada foi encerrada".
- Para a UBS, a experiência é "uma chamada para cada caso", como o cliente pediu.
→ Concordo.

**Q37 ✅ Ata da Reunião: conteúdo, autoria e visibilidade.**
- Conteúdo: início e fim reais, presentes da Equipe, Casos discutidos e não discutidos (gerados automaticamente) e texto geral obrigatório.
- Quem escreve: só a Equipe.
- Quem lê: só a Equipe e o Coordenador da RAPS. A UBS vê apenas o Registro do seu Caso, porque a Ata cita outros Casos.
→ Concordo.

## Rodada 7: encerramento de cada Caso

**Q38 ✅ Registro e encerramento do Caso.** Pela ADR-0007, quem preenche o Registro durante a sala costuma ser a profissional da UBS, e pela Q36 ela sai da sala quando o Caso é encerrado.
- "Encerrar Caso" exige que as seções obrigatórias do Registro do encontro estejam completas.
- Ao encerrar, o Caso vai para `EM_ACOMPANHAMENTO` na hora, sem esperar o fim da Reunião.
- Depois disso, o Registro fica só para leitura.
- A regra da ADR-0007 ("a Reunião só encerra com os Registros completos") passa a valer por Caso.
→ Concordo.

**Q39 ✅ Horário real de cada Caso.** Abrir e encerrar a discussão de um Caso registra o início e o fim reais dessa discussão. Esses horários aparecem no Registro do encontro do Caso e na lista de Casos da Ata.
→ Concordo.

**Q40 ✅ Reunião presencial.** O fluxo é o mesmo da remota, só que sem sala:
- "Iniciar reunião";
- abrir cada Caso;
- preencher o Registro;
- encerrar o Caso ou marcar "não discutido";
- preencher a Ata;
- "Encerrar reunião".

Quem estiver presente com Conta preenche o Registro.
→ Concordo.

## Perguntas a levar aos clientes

1. ~~Reunião com vários Casos: conflito de privacidade? (Q12a)~~ Resolvida: cada Caso tem a sua própria chamada dentro da Reunião (Q30).
2. ~~"Agendar novo matriciamento = Sim": continua o mesmo Caso ou abre um Caso novo? (Q12b)~~ Resolvida pelo tutor: abre um Caso novo.
