import { expect, test } from "@playwright/test"

test.describe("band view", () => {
  test("2 m shows RV48 with output, input and shift", async ({ page }) => {
    await page.goto("/band/2m")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    const row = page.locator('[data-channel-id="RV48"]')
    await expect(row).toBeVisible()
    await expect(row).toContainText("RV48")
    await expect(row).toContainText("R0")
    await expect(row).toContainText("145.6 MHz")
    await expect(row).toContainText("145 MHz")
    await expect(row).toContainText("−600 kHz")
    await expect(row).toContainText("123.0 Hz")
  })

  test("2 m simplex channels carry a derived badge, filter tabs work", async ({ page }) => {
    await page.goto("/band/2m?kind=simplex")
    await expect(page.getByRole("tab", { name: /Simplex/ })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    const v20 = page.locator('[data-channel-id="V20"]')
    await expect(v20.locator('[data-flag="derived"]')).toBeVisible()
    await expect(page.locator('[data-channel-id="RV48"]')).toHaveCount(0)
    await page.getByRole("tab", { name: /Repeaters/ }).click()
    await expect(page).toHaveURL(/kind=repeater/)
    await expect(page.locator('[data-channel-id="RV48"]')).toBeVisible()
  })

  test("hovering a repeater row draws the input/output link on the bar", async ({ page }) => {
    await page.goto("/band/2m?kind=repeater")
    await expect(page.getByTestId("repeater-link")).toHaveCount(0)
    await page.locator('[data-channel-id="RV48"]').hover()
    await expect(page.getByTestId("repeater-link")).toBeVisible()
  })

  test("segment click sets ?seg and opens details", async ({ page }) => {
    await page.goto("/band/2m")
    await page.locator('[data-testid="segment-bar"] button').nth(3).click()
    await expect(page).toHaveURL(/seg=\d+-\d+/)
    await expect(page.getByRole("dialog")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(page.getByRole("button", { name: /Clear segment filter/ })).toBeVisible()
  })

  test("?f marker highlights nearest channel", async ({ page }) => {
    await page.goto("/band/2m?f=145600000")
    await expect(page.locator('[data-channel-id="RV48"][data-highlight="true"]')).toBeVisible()
  })

  test("70 cm is virtualized and RU684 is flagged outside RATEL range", async ({ page }) => {
    await page.goto("/band/70cm?kind=repeater")
    const table = page.getByTestId("channel-table")
    await expect(table).toHaveAttribute("data-virtual", "true")
    const rendered = await table.locator("[data-channel-id]").count()
    expect(rendered).toBeGreaterThan(0)
    expect(rendered).toBeLessThan(120)
    await page.goto("/band/70cm?f=438550000&kind=repeater")
    const row = page.locator('[data-channel-id="U684"]')
    await expect(row).toContainText("RU684")
    await expect(row.locator('[data-flag="outside"]')).toContainText("Outside RATEL range")
  })

  test("band without channel plan shows note", async ({ page }) => {
    await page.goto("/band/40m")
    await expect(page.getByText("No channel plan defined for this band")).toBeVisible()
    await expect(page.getByTestId("channel-table")).toHaveCount(0)
    await expect(page.getByTestId("ratel-rows").getByRole("link").first()).toHaveAttribute(
      "href",
      /\/d\/hf\/r\//,
    )
  })

  test("channel JSON is only requested on band routes", async ({ page }) => {
    const channelRequests: string[] = []
    page.on("request", (r) => {
      if (r.url().includes("/ham/channels/")) channelRequests.push(r.url())
    })
    await page.goto("/")
    await page.waitForLoadState("networkidle")
    expect(channelRequests).toHaveLength(0)
    await page.goto("/band/2m")
    await expect(page.locator('[data-channel-id="RV48"]')).toBeVisible()
    expect(channelRequests.some((u) => u.endsWith("/ham/channels/2m.json"))).toBe(true)
    expect(channelRequests.every((u) => u.endsWith("/2m.json"))).toBe(true)
  })

  test("no horizontal page scroll at 360 px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    for (const url of ["/band/2m", "/band/70cm", "/band/40m"]) {
      await page.goto(url)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      const overflow = await page.locator("html").evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(overflow, url).toBeLessThanOrEqual(0)
    }
  })
})
