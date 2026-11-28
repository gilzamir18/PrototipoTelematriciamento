# Telas dos clientes prevalecem sobre o REQ no que mostram

Depois da etapa de convergência, os clientes propuseram telas e sequências para o fluxo entre UBS e Equipe de matriciamento (*RESULTADOS - Projeto PET Telematriciamento_TELAS.pdf*, págs. 10–30). Elas passam a ser a referência de maior precedência: TELAS > REQ > UC > PNG. Os clientes são a autoridade do domínio, e validar com os profissionais um fluxo que eles já substituíram seria desperdício. A precedência vale só para o que as telas mostram. Ausência numa tela não revoga uma regra do REQ, e o REQ continua valendo para administração, Contas, permissões e Região. Campos, etapas, ações e estados desenhados valem ao pé da letra. Nomes, datas e números dos mockups são ilustrativos.

## Consequências

Saem do MVP:
- o Atendimento e a elegibilidade por risco Intermediário (RF08, RF09, RN07);
- a Fila (RF10, RF11, RN08, RN09);
- o Documento de matriciamento único (RN11, RN15);
- os Convidados (RF14);
- o Relator (RN06, RF20; ver ADR-0007).

O Envio automático (RN02, RN10) é substituído pela escolha da Equipe (ADR-0006). A RN12 continua valendo: cada Caso é discutido numa única Reunião, e uma Reunião discute vários Casos, cada um no seu horário e na sua própria chamada (ADR-0008, ADR-0009).
