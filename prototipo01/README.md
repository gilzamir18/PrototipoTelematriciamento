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

Na primeira vez, instale o navegador do Playwright: `npx playwright install chromium`.

A cada push na `main`, o workflow `.github/workflows/ci-pages.yml` testa e publica o `dist/` no GitHub Pages (fonte "GitHub Actions" nas configurações do repositório).
