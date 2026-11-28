# Protótipo de Telematriciamento

Site estático (React + Vite + TypeScript + shadcn/ui) com backend simulado no navegador (ADR 0003, ADR 0004). Spec: issue #1 do fork.

```bash
npm ci
npm run dev          # desenvolvimento
npm test             # Vitest: interface pública do serviço (ponto de teste 1)
npm run typecheck    # tsc -b
npm run build        # tsc -b && vite build -> dist/
npm run test:e2e     # build + Playwright + axe contra o build (ponto de teste 2)
```

Na primeira vez, instale o navegador do Playwright: `npx playwright install chromium`. Para rodar o Playwright em vários worktrees ao mesmo tempo, dê a cada um uma porta: `PORTA_E2E=4210 npm run test:e2e` (padrão 4173).

A cada push na `main`, o workflow `.github/workflows/ci-pages.yml` testa e publica o `dist/` no GitHub Pages (fonte "GitHub Actions" nas configurações do repositório).

## Como acrescentar uma área (sem editar arquivo central)

O serviço, os dados de demonstração, as rotas e o menu são **descobertos por pasta** (`import.meta.glob`). Cada fatia cria os seus arquivos e não precisa editar `src/servico/index.ts`, `src/navegacao/roteador.tsx` nem o menu.

| O quê | Onde | Exporta |
|---|---|---|
| Operações | `src/servico/<area>/area.ts` | `area = definirArea('<area>', criar)` + `declare module '../nucleo/areas'` com o tipo |
| Tipos e coleções | `src/servico/<area>/repositorio.ts` | tipos do domínio e `colecao<T>('<nome>')` |
| Dados de demonstração | `src/servico/<area>/dados-demo.ts` | `dadosDemo = definirDadosDemo({ ordem, versao, carregar })` |
| Testes do serviço | `src/servico/<area>/*.test.ts` | usam `criarServicoDeTeste()` e `entrarComo()` de `nucleo/servico-de-teste.ts` |
| Telas, rotas e menu | `src/telas/<area>/rotas.tsx` | `rotas: RotaDeTela[]` e `menu: ItemDeMenu[]` |
| Playwright | `e2e/<fatia>.spec.ts` | usa `entrarComo(page, CONTAS.x)` e `abrirMenu(page)` de `e2e/sessao.ts` |

Quem cria Contas (Administrador, Coordenador da RAPS, Profissional de Referência) chama `cadastrarConta(ctx, dados, vinculo)` para alterar, `alterarConta(ctx, conta, dados, vinculo)` e, para inativar, `inativarConta(ctx, conta, motivo)`, de `servico/contas/cadastro.ts` (o último argumento opcional `{ por, camposDoVinculo }` grava o carimbo e junta os erros de vínculo na mesma mensagem): as regras comuns (nome, e-mail válido e único, categoria profissional da lista, senha inicial de demonstração) ficam só ali.

Toda operação com sessão começa por `autorizar(ctx, sessao, ['PERFIL', …])` (`servico/autenticacao/autorizar.ts`) e devolve `Resultado<T>` (`sucesso` / `falha(codigo, mensagem, campos?)` de `servico/resultado.ts`). A tela que recebe erro mostra `<ErroDoServico erro={…} />` (sem permissão, sessão terminada ou a mensagem).

**Ordem dos dados de demonstração** (`ordem`; quem cita registros de outra área carrega depois dela): 10 organização · 20 Equipe · 30 Contas · 40 Usuário do SUS · 50 Solicitação · 60 Análise · 70 Reunião · 80 Registro do encontro, PTS e Caso derivado · 90 notificações. Aumente a `versao` ao mudar os seus dados: o navegador com dados antigos recarrega tudo.

**Ordem do menu** (`ordem`): 0 Início · 10 Solicitações · 20 Agenda · 30 Equipe de matriciamento · 40 Casos em acompanhamento · 50 PTS · 60 Casos (Coordenador da RAPS) · 70–79 cadastros administrativos · 80 Educação Permanente · 85 Relatórios · 90 Configurações · (grupo secundário) 100 Suporte · 110 Fale conosco.
