import { expect, test } from "@playwright/test"

test.describe("home", () => {
  test("renders 26 ham cards and 9 decade tiles", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(page.locator("[data-ham-card]")).toHaveCount(26)
    await expect(page.locator("[data-decade-tile]")).toHaveCount(9)
    await expect(
      page.getByRole("button", { name: /^High frequency \(HF\), 3–30 MHz/ }),
    ).toBeVisible()
  })

  test("overview strip navigates to a decade", async ({ page }) => {
    await page.goto("/")
    await page.getByRole("button", { name: /^High frequency \(HF\)/ }).focus()
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/d\/hf$/)
  })

  test("ham card links to the band route", async ({ page }) => {
    await page.goto("/")
    await page.locator('[data-ham-card="2m"]').click()
    await expect(page).toHaveURL(/\/band\/2m$/)
  })
})

test.describe("decade", () => {
  test("/d/hf shows rows and the allocation bar", async ({ page }) => {
    await page.goto("/d/hf")
    await expect(page.getByRole("group", { name: "HF allocation bar" })).toBeVisible()
    expect(await page.locator("[data-bar-range]").count()).toBeGreaterThan(100)
    await expect(page.locator("tr[data-range-id]").first()).toBeVisible()
    expect(await page.locator("tr[data-range-id]").count()).toBeGreaterThan(100)
  })

  test("clicking a range opens the sheet and closing returns", async ({ page }) => {
    await page.goto("/d/hf")
    await page.locator('[data-bar-range="7000000-7100000"]').click()
    await expect(page).toHaveURL(/\/d\/hf\/r\/7000000-7100000$/)
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByRole("heading", { name: "7000–7100 kHz" })).toBeVisible()
    await expect(dialog.getByText("Amateur", { exact: false }).first()).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page).toHaveURL(/\/d\/hf$/)
  })

  test("?f=7050000 highlights the 7000–7100 kHz row", async ({ page }) => {
    await page.goto("/d/hf?f=7050000")
    const row = page.locator('tr[data-range-id="7000000-7100000"]')
    await expect(row).toHaveAttribute("data-highlight", "true")
    await expect(row).toBeInViewport()
  })

  test("ham filter toggles ?ham and group chips set ?svc", async ({ page }) => {
    await page.goto("/d/vhf")
    await page.getByRole("button", { name: "Ham only" }).first().click()
    await expect(page).toHaveURL(/ham=1/)
    await page.getByRole("button", { name: "Broadcasting (+sat)" }).click()
    await expect(page).toHaveURL(/svc=broadcasting/)
  })

  test("footnote badge opens a popover with text", async ({ page }) => {
    await page.goto("/d/hf")
    await page.getByRole("button", { name: "Footnote 5.111" }).first().click()
    await expect(page.locator("[data-footnote-id='5.111']")).toBeVisible()
    await expect(page.getByText("ITU", { exact: true }).first()).toBeVisible()
  })

  test("?fn opens the footnote drawer on any page", async ({ page }) => {
    await page.goto("/?fn=SRB34AA")
    await expect(page.getByRole("dialog").locator("[data-footnote-id='SRB34AA']")).toBeVisible()
  })

  test("keyboard can reach a bar button", async ({ page }) => {
    await page.goto("/d/hf")
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab")
      const hit = await page.evaluate(
        'document.activeElement?.hasAttribute("data-bar-range") ?? false',
      )
      if (hit) break
    }
    const focused = page.locator("[data-bar-range]:focus")
    await expect(focused).toHaveCount(1)
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/d\/hf\/r\//)
  })
})

test.describe("about", () => {
  test("shows sources, disclaimer and SOURCES.md link", async ({ page }) => {
    await page.goto("/about")
    await expect(page.getByRole("heading", { level: 1, name: "About" })).toBeVisible()
    await expect(page.locator("[data-source]").first()).toBeVisible()
    await expect(page.getByText("Službeni glasnik", { exact: false }).first()).toBeVisible()
    await expect(page.getByRole("link", { name: /SOURCES\.md/ })).toHaveAttribute(
      "href",
      "https://github.com/dusansimic/serbia-rf-bands/blob/main/SOURCES.md",
    )
  })
})

test.describe("360 px viewport", () => {
  test.use({ viewport: { width: 360, height: 740 } })
  for (const url of ["/", "/d/hf", "/d/uhf?f=433500000", "/about", "/d/hf/r/7000000-7100000"]) {
    test(`no horizontal scroll on ${url}`, async ({ page }) => {
      await page.goto(url)
      await expect(
        url.includes("/r/")
          ? page.getByRole("dialog")
          : page.getByRole("heading", { level: 1 }).first(),
      ).toBeVisible()
      const overflow = await page.evaluate<number>(
        "document.scrollingElement.scrollWidth - window.innerWidth",
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }

  test("mobile shows tiles, cards and a drawer", async ({ page }) => {
    await page.goto("/d/hf")
    await expect(page.locator("li[data-range-id]").first()).toBeVisible()
    expect(await page.locator("li[data-range-id]").count()).toBeGreaterThan(100)
    await page.locator('[data-bar-range="7000000-7100000"]').click({ force: true })
    await expect(page.getByRole("dialog")).toBeVisible()
  })
})
