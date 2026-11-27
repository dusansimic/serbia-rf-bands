import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

const PAGES = [
  ["home", "/"],
  ["hf decade", "/d/hf"],
  ["hf range sheet", "/d/hf/r/7000000-7100000"],
  ["2m band", "/band/2m"],
  ["70cm band", "/band/70cm"],
  ["about", "/about"],
  ["404", "/does-not-exist"],
] as const

for (const theme of ["dark", "light"] as const) {
  for (const [name, url] of PAGES) {
    test(`axe: ${name} (${theme}) has no serious or critical violations`, async ({ page }) => {
      await page.addInitScript((t) => {
        localStorage.setItem(
          "serbia-rf-bands:prefs",
          JSON.stringify({ state: { theme: t }, version: 0 }),
        )
      }, theme)
      await page.goto(url)
      await expect(page.getByRole("heading").first()).toBeVisible()
      await page.waitForLoadState("networkidle")
      const { violations } = await new AxeBuilder({ page }).analyze()
      const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical")
      expect(
        bad.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.slice(0, 3).map((n) => n.target),
        })),
      ).toEqual([])
    })
  }
}

test("axe: command palette (dark) has no serious or critical violations", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: /^Search frequency/ }).click()
  await page.getByRole("combobox").fill("RU2")
  await expect(page.getByRole("option").first()).toBeVisible()
  await page.waitForTimeout(300)
  const { violations } = await new AxeBuilder({ page }).analyze()
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical")
  expect(bad.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target) }))).toEqual(
    [],
  )
})
