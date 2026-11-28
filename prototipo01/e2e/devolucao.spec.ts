import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

const ORIENTACOES = 'A eSF pode conduzir o Caso: manter o acompanhamento mensal e oferecer o grupo de convivência.'

test('Profissional de Referência devolve o Caso à UBS com orientações, e a UBS as lê', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalReferencia, '/equipe/casos/caso-em-analise-jose?aba=EM_ANALISE')
  const caso = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  const acoes = caso.getByRole('region', { name: 'Ações' })

  // O diálogo da Devolução, com o Caso identificado e as orientações obrigatórias.
  await acoes.getByRole('button', { name: 'Devolver à UBS (com orientações)' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Devolver à UBS (com orientações)' })
  await expect(dialogo).toContainText('UBS Centro')
  await expect(dialogo).toContainText(/MAT-\d{4}-0146/)
  const campo = dialogo.getByRole('textbox', { name: 'Orientações à UBS' })
  await expect(campo).toBeFocused()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // Sem orientações, o serviço recusa e o foco vai ao campo.
  await dialogo.getByRole('button', { name: 'Confirmar devolução' }).click()
  await expect(campo).toHaveAccessibleDescription(/Escreva as orientações à UBS\./)
  await expect(campo).toBeFocused()
  await esperarSemViolacoesGraves(page)

  await campo.fill(ORIENTACOES)
  await expect(dialogo).toContainText(`${ORIENTACOES.length}/1.000 caracteres`)
  await dialogo.getByRole('button', { name: 'Confirmar devolução' }).click()

  // O Caso vai para "Concluídas" como Devolvida, com as orientações à vista da Equipe.
  await expect(dialogo).toHaveCount(0)
  await expect(caso.getByText('Caso devolvido à UBS com as orientações.')).toBeVisible()
  const abas = page.getByRole('navigation', { name: 'Abas da Gestão do matriciamento' })
  await expect(abas.getByRole('link', { name: /^Concluídas/ })).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('a[aria-current="true"]')).toContainText('Devolvida')
  const orientacoes = caso.getByRole('region', { name: 'Orientações da Equipe' })
  await expect(orientacoes).toContainText(ORIENTACOES)
  await expect(orientacoes).toContainText('Carlos Gomes')
  await expect(acoes.getByRole('button', { name: 'Devolver à UBS (com orientações)' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // A UBS vê o Caso como Devolvida e lê as orientações.
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
  await entrarComo(page, 'luana.prado@exemplo.org', '/solicitacoes')
  const linha = page.getByRole('row').filter({ hasText: /MAT-\d{4}-0146/ })
  await expect(linha).toContainText('Devolvida')
  await expect(linha).toContainText('Seguir as orientações da Equipe')
  await linha.getByRole('link', { name: /Abrir o Caso MAT-\d{4}-0146/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Solicitação de apoio matricial' })).toBeVisible()
  const lidas = page.getByRole('region', { name: 'Orientações da Equipe' })
  await expect(lidas).toContainText(ORIENTACOES)
  await expect(lidas).toContainText('Carlos Gomes')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})
