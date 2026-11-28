import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

async function conferir(page: Page) {
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
}

test('sino mostra contador, lista notificações, marca como lida e navega ao Caso e à Reunião (US 138–142, 148)', async ({
  page,
}) => {
  // 1. Profissional da UBS entra e vê 2 notificações não lidas no sino (dados de demonstração).
  await entrarComo(page, CONTAS.profissionalUbs)
  const sino = page.getByRole('button', { name: 'Notificações: 2 não lidas' })
  await expect(sino).toBeVisible()
  await conferir(page)

  // Abre o sino, confere acessibilidade e ausência de rolagem horizontal em 360px/desktop.
  await sino.click()
  const lista = page.getByRole('dialog', { name: 'Notificações' })
  await expect(lista).toBeVisible()
  await expect(lista).toContainText('2 não lidas')
  await expect(lista.getByText('Não lida', { exact: true })).toHaveCount(2)
  await expect(lista.getByText('Lida', { exact: true })).toHaveCount(2)
  await conferir(page)

  // Tecla Escape fecha o popover e devolve o foco ao botão do sino.
  await page.keyboard.press('Escape')
  await expect(lista).toHaveCount(0)
  await expect(sino).toBeFocused()

  // Reabre o sino e marca a primeira notificação como lida sem sair da tela.
  await sino.click()
  await expect(lista).toBeVisible()
  await lista.getByRole('button', { name: /Marcar como lida: Reunião de matriciamento agendada/ }).click()
  await expect(page.getByRole('button', { name: 'Notificações: 1 não lida' })).toBeVisible()
  await expect(lista).toContainText('1 não lida')

  // Clica na notificação do pedido de informações: marca como lida, fecha o popover e abre o Caso da UBS.
  await lista.getByRole('button', { name: /^CAPS Geral Norte pediu informações adicionais/ }).click()
  await expect(lista).toHaveCount(0)
  await expect(page).toHaveURL(/#\/solicitacoes\/caso-aguardando-francisca\/caso$/)
  await expect(page.getByRole('button', { name: 'Notificações: nenhuma não lida' })).toBeVisible()
  await conferir(page)

  // 2. A UBS responde ao pedido de informações, gerando nova notificação para a Equipe do CAPS Geral Norte.
  const pedidos = page.getByRole('region', { name: 'Pedidos de informações' })
  await pedidos.getByLabel('Sua resposta à Equipe').fill('A filha confirmou adesão regular à medicação pela manhã.')
  await pedidos.getByRole('button', { name: 'Enviar resposta' }).click()
  await expect(pedidos.getByText('Resposta enviada à Equipe. O Caso agora está "Em análise".')).toBeVisible()
  await sair(page)

  // 3. Matriciadora entra e vê 4 não lidas (3 de demonstração + resposta da UBS), abre a Reunião pelo sino e marca todas como lidas.
  await entrarComo(page, CONTAS.matriciador)
  const sinoMatriciadora = page.getByRole('button', { name: 'Notificações: 4 não lidas' })
  await expect(sinoMatriciadora).toBeVisible()
  await sinoMatriciadora.click()

  const listaEquipe = page.getByRole('dialog', { name: 'Notificações' })
  await expect(listaEquipe).toBeVisible()
  await expect(listaEquipe).toContainText('UBS Santa Esperança respondeu ao pedido de informações')
  await expect(listaEquipe).toContainText('Você foi incluído(a) na composição da Reunião')
  await conferir(page)

  // Clica na notificação da Reunião: leva diretamente para `/agenda/reuniao-presencial-mateus`.
  await listaEquipe.getByRole('button', { name: /^Você foi incluído\(a\) na composição da Reunião/ }).click()
  await expect(listaEquipe).toHaveCount(0)
  await expect(page).toHaveURL(/#\/agenda\/reuniao-presencial-mateus$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Reunião de matriciamento' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Notificações: 3 não lidas' })).toBeVisible()
  await conferir(page)

  // Abre o sino novamente e marca todas como lidas.
  await page.getByRole('button', { name: 'Notificações: 3 não lidas' }).click()
  await expect(listaEquipe).toBeVisible()
  await listaEquipe.getByRole('button', { name: 'Marcar todas como lidas' }).click()
  await expect(page.getByRole('button', { name: 'Notificações: nenhuma não lida' })).toBeVisible()
  await expect(listaEquipe).toContainText('Nenhuma não lida')
  await expect(listaEquipe.getByRole('button', { name: 'Marcar todas como lidas' })).toHaveCount(0)
  await conferir(page)
})
