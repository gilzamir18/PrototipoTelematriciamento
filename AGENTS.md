# AGENTS.md

## Continuar a implementação da spec #1

Antes de qualquer trabalho de implementação, leia `docs/agents/implementacao-spec-1.md`: tickets restantes, estado de cada um, ordem de execução e o processo de implementação e de merge. Atualize esse arquivo a cada merge na branch `integracao/spec-1`.

## Agent skills

### Issue tracker

Issues live as GitHub issues in the fork `gilzamir18/PrototipoTelematriciamento` (via `gh`, always with `--repo gilzamir18/PrototipoTelematriciamento`; never touch the upstream `documentospetsaudedigital-rgb` repo). See `docs/agents/issue-tracker.md`.

Issues labelled `spec` (e.g. #1) are specs, not tickets: never implement one directly. Implement its sub-issues instead.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
