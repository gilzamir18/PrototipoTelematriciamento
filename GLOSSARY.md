# Telematriciamento

Apoio matricial a distância entre as UBS de uma Região e as Equipes de matriciamento dos CAPS dessa Região, no âmbito do PET-Saúde Digital.

## Pessoas e perfis

**Conta**:
Acesso de uma pessoa à plataforma; cada Conta tem exatamente um Perfil e uma categoria profissional.
_Evitar_: usuário, usuário do sistema, utilizador, profissional (como termo genérico)

**Perfil**:
Papel fixo de uma Conta: Administrador do sistema, Coordenador da RAPS, Profissional da UBS, Profissional de Referência ou Matriciador.
_Evitar_: tipo de usuário, função

**Profissional da UBS**:
Perfil de quem atua numa Equipe de Saúde da Família de uma UBS e cadastra Usuários do SUS e Solicitações.
_Evitar_: equipe local, profissional da equipe local

**Profissional de Referência**:
Perfil de quem coordena a Equipe de matriciamento de um CAPS.
_Evitar_: referência, responsável pelo caso

**Matriciador**:
Perfil de quem integra uma Equipe de matriciamento e apoia a Análise dos Casos.
_Evitar_: especialista, profissional executor, matriciado

**Usuário do SUS**:
Pessoa atendida na UBS cujo cuidado é discutido em um Caso; não possui Conta.
_Evitar_: usuário (sozinho), paciente, pessoa, cidadão, utilizador

## Organização

**Região**:
Território que agrupa UBS e CAPS.
_Evitar_: distrito, área, território (como sinônimo)

**Unidade de Saúde**:
UBS ou CAPS de uma Região.
_Evitar_: unidade (sozinha), estabelecimento

**Equipe de Saúde da Família (eSF)**:
Equipe de uma UBS que faz a Solicitação; aparece nas telas como "Equipe solicitante".
_Evitar_: equipe (sozinha), equipe local

**Equipe de matriciamento**:
Grupo formado por um Profissional de Referência e seus Matriciadores, vinculado a um CAPS, que recebe os Casos das UBS da Região. "Equipe", sozinha, sempre significa Equipe de matriciamento.
_Evitar_: equipe matriciadora, equipe de referência, serviço matriciador

## Caso

**Caso**:
Situação de um Usuário do SUS levada por uma UBS a uma Equipe de matriciamento, acompanhada da Solicitação até a conclusão. Pode estar ligado a um Caso anterior quando nasce de um novo matriciamento.
_Evitar_: pedido de matriciamento, compartilhamento do cuidado

**Solicitação**:
Formulário em seis etapas no qual a UBS descreve o Caso e o apoio que pede; é identificada por um protocolo.
_Evitar_: documento de matriciamento, relato, encaminhamento

**Anexo**:
Arquivo (PDF, PNG ou JPG de até 10 MB) juntado à Solicitação, como o genograma, o ecomapa ou um relatório; o protótipo guarda só o nome, o tipo, o tamanho, quem enviou e quando.
_Evitar_: documento (sozinho), arquivo do caso

**Pré-matriciamento**:
Etapa em que a UBS prepara a Solicitação, antes do Envio.
_Evitar_: triagem, análise da Equipe

**Natureza do apoio**:
Tipo de apoio pedido na Solicitação: técnico-pedagógico, assistencial, ou ambos.
_Evitar_: modalidade (reservada à Reunião)

**Classificação de risco**:
Grau de risco em saúde mental atribuído pela UBS na Solicitação: Baixo, Médio ou Alto.
_Evitar_: prioridade, risco PEC

**Classificação da Equipe**:
Grau Baixa, Média ou Alta atribuído pela Equipe de matriciamento ao Caso durante a Análise, sem alterar a Classificação de risco da UBS.
_Evitar_: reclassificação de risco, prioridade

**Envio**:
Ato de mandar a Solicitação de um Caso à Equipe de matriciamento escolhida pela UBS.
_Evitar_: encaminhamento, solicitação de matriciamento

**Análise**:
Etapa após o Envio na qual a Equipe estuda o Caso e decide entre agendar Reunião, fazer um Pedido de informações ou fazer a Devolução.
_Evitar_: pré-matriciamento, triagem, análise prévia

**Pedido de informações**:
Pergunta da Equipe à UBS durante a Análise, que devolve o Caso à UBS até ela responder.
_Evitar_: pendência, diligência

**Devolução**:
Conclusão do Caso pela Equipe sem Reunião, com orientações escritas à UBS.
_Evitar_: recusa, dispensa de reunião

**Reunião de matriciamento**:
Encontro agendado, presencial ou remoto, de uma Equipe de matriciamento, no qual vários Casos são discutidos, cada um no seu horário, tratado à parte e só com as pessoas envolvidas nele. "Encontro" e "telematriciamento" são aceitos apenas como rótulos de tela.
_Evitar_: sessão, agenda, teleconsulta

**Registro do encontro**:
Registro estruturado do que a Reunião decidiu sobre um Caso: discussão, apoio técnico-pedagógico, Encaminhamentos, participação do Usuário do SUS e próximos passos.
_Evitar_: documento de matriciamento, relatório

**Ata da Reunião**:
Registro geral de uma Reunião: início e fim, presentes da Equipe, Casos discutidos e não discutidos, e um texto geral. Não substitui o Registro do encontro de cada Caso.
_Evitar_: registro da reunião, relatório da reunião

**Encaminhamento**:
Ação pactuada na Reunião para um Caso, com responsável (APS, CAPS ou Compartilhada) e prazo; indicar o Usuário do SUS a outro serviço é um tipo de Encaminhamento.
_Evitar_: conduta, tarefa, referenciamento

**Acompanhamento**:
Período após a Reunião em que o Caso segue sob cuidado compartilhado até ser concluído.
_Evitar_: monitoramento, seguimento

**Projeto Terapêutico Singular (PTS)**:
Plano de cuidado compartilhado de um Caso, construído após a Reunião, com diagnóstico, objetivos, metas e ações, responsabilidades e avaliação.
_Evitar_: plano terapêutico, plano de cuidado (como sinônimo)
