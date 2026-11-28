import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

/** Reprova se o axe encontrar violações graves ou críticas (WCAG 2.2 AA) no DOM atual. */
export async function esperarSemViolacoesGraves(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const graves = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(graves, JSON.stringify(graves, null, 2)).toEqual([])
}

/** Falha se a página rolar na horizontal (360 px e zoom de 200%). */
export async function esperarSemRolagemHorizontal(page: Page) {
  const transborda = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  expect(transborda, 'a página rola na horizontal').toBe(false)
}
