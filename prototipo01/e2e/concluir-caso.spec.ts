import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

const CLAUDIA = 'caso-discutido-claudia'
const RAIMUNDA_CONCLUIDA = 'caso-concluido-raimunda'

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

async function conferir(page: Page) {
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
}

test('Profissional de Referência conclui Caso em acompanhamento com confirmação; UBS e Coordenador leem conclusão, Encaminhamentos, Registro e PTS', async ({
  page,
}) => {
  // 1. Matriciadora vê o Caso em acompanhamento, os Encaminhamentos pactuados e "Concluir Caso" indisponível com motivo.
  await entrarComo(page, CONTAS.matriciador, `/equipe/casos/${CLAUDIA}?aba=EM_ACOMPANHAMENTO`)
  const casoMatriciador = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  await expect(casoMatriciador).toContainText(/MAT-\d{4}-0137/)
  const encaminhamentosEquipe = casoMatriciador.getByRole('region', { name: 'Encaminhamentos pactuados' })
  await expect(encaminhamentosEquipe).toContainText('APS (UBS)')
  await expect(encaminhamentosEquipe).toContainText('Compartilhada (APS + CAPS)')
  const botaoConcluirMatriciador = casoMatriciador.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Concluir Caso' })
  await expect(botaoConcluirMatriciador).toHaveAttribute('aria-disabled', 'true')
  await expect(botaoConcluirMatriciador).toHaveAccessibleDescription('Só o Profissional de Referência da Equipe pode concluir o Caso.')
  await conferir(page)
  await sair(page)

  // 2. Profissional de Referência abre o Caso em acompanhamento, confirma a conclusão e vê o Caso só para leitura em "Concluídas".
  await entrarComo(page, CONTAS.profissionalReferencia, `/equipe/casos/${CLAUDIA}?aba=EM_ACOMPANHAMENTO`)
  const caso = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  await expect(caso).toContainText(/MAT-\d{4}-0137/)
  await caso.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Concluir Caso' }).click()

  const dialogo = page.getByRole('alertdialog', { name: 'Concluir o Caso?' })
  await expect(dialogo).toBeVisible()
  await expect(dialogo).toContainText('o Caso e o PTS ficarão só para leitura')
  await conferir(page)
  await dialogo.getByRole('button', { name: 'Confirmar conclusão' }).click()

  await expect(caso.getByRole('status').first()).toContainText('Caso concluído. O Caso e o PTS agora são só para leitura.')
  await expect(caso).toBeFocused()
  await expect(page.getByRole('navigation', { name: 'Abas da Gestão do matriciamento' }).getByRole('link', { name: /Concluídas/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(caso.getByRole('region', { name: 'Caso concluído' })).toContainText('Caso concluído por Carlos Gomes')
  await expect(caso.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Concluir Caso' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await expect(caso.getByRole('region', { name: 'Projeto Terapêutico Singular (PTS)' }).getByRole('link', { name: 'Ler PTS' })).toBeVisible()
  await conferir(page)
  await sair(page)

  // 3. Profissional da UBS vê o Caso concluído com Encaminhamentos pactuados, Registro do encontro e PTS só para leitura (US 70, 71, 137).
  await entrarComo(page, CONTAS.profissionalUbs, `/solicitacoes/${CLAUDIA}/caso`)
  await expect(page.getByRole('region', { name: 'Caso concluído' })).toContainText('Caso concluído por Carlos Gomes')
  const encaminhamentosUbs = page.getByRole('region', { name: 'Encaminhamentos pactuados' })
  await expect(encaminhamentosUbs).toContainText('Responsável: APS (UBS)')
  await expect(encaminhamentosUbs).toContainText('Responsável: Compartilhada (APS + CAPS)')
  await expect(encaminhamentosUbs).toContainText('Prazo:')
  await expect(page.getByRole('region', { name: 'Registro do encontro' }).getByRole('link', { name: 'Ler o Registro do encontro' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Projeto Terapêutico Singular (PTS)' }).getByRole('link', { name: 'Ler PTS' })).toBeVisible()
  await conferir(page)

  // Abre o Registro do encontro só para leitura pela UBS (US 71).
  await page.getByRole('link', { name: 'Ler o Registro do encontro' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Registro do encontro' })).toBeVisible()
  await expect(page.getByText('O Caso foi encerrado na Reunião: o Registro do encontro é só para leitura.')).toBeVisible()
  await conferir(page)

  // Abre o Caso concluído de demonstração (R.C.B., MAT-…-0151) para confirmar Registro + Encaminhamentos + PTS já prontos.
  await page.goto(`/#/solicitacoes/${RAIMUNDA_CONCLUIDA}/caso`)
  await expect(page.getByRole('region', { name: 'Caso concluído' })).toContainText('Caso concluído por Carlos Gomes')
  const encaminhamentosRaimunda = page.getByRole('region', { name: 'Encaminhamentos pactuados' })
  await expect(encaminhamentosRaimunda).toContainText('Responsável: APS (UBS)')
  await expect(encaminhamentosRaimunda).toContainText('Responsável: CAPS')
  await expect(encaminhamentosRaimunda).toContainText('Responsável: Compartilhada (APS + CAPS)')
  await conferir(page)
  await sair(page)

  // 4. Coordenador da RAPS lê a conclusão, os Encaminhamentos pactuados, o Registro e o PTS só para leitura.
  await entrarComo(page, CONTAS.coordenador, `/coordenacao/casos/${CLAUDIA}`)
  await expect(page.getByRole('region', { name: 'Caso concluído' })).toContainText('Caso concluído por Carlos Gomes')
  await expect(page.getByRole('region', { name: 'Encaminhamentos pactuados' })).toContainText('Responsável: APS (UBS)')
  await expect(page.getByRole('region', { name: 'Registro do encontro e encaminhamentos (obrigatório)' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Projeto Terapêutico Singular (PTS)' }).getByRole('link', { name: 'Ler PTS' })).toBeVisible()
  await conferir(page)
})
