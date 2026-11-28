# AGENTS.md

## Continuar a implementação da spec #1

Se você é um agente novo nesta base de código, **leia primeiro `docs/agents/implementacao-spec-1.md`**. É a memória do trabalho em andamento:
- os tickets restantes e o estado de cada um, inclusive os que pararam em andamento;
- a ordem de execução, com no máximo 2 tickets ao mesmo tempo;
- o processo de implementação e de merge;
- as decisões ainda a confirmar com os clientes.

Regras de trabalho:
- Trabalhe a partir da branch `integracao/spec-1`, não da `main`.
- Atualize a memória no mesmo push de cada merge nessa branch.
- Antes de parar, deixe registrado nela o estado de cada ticket em andamento.

## Agent skills

### Issue tracker

Issues live as GitHub issues in the fork `gilzamir18/PrototipoTelematriciamento` (via `gh`, always with `--repo gilzamir18/PrototipoTelematriciamento`; never touch the upstream `documentospetsaudedigital-rgb` repo). See `docs/agents/issue-tracker.md`.

Issues labelled `spec` (e.g. #1) are specs, not tickets: never implement one directly. Implement its sub-issues instead.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
