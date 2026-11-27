import { expect, test, type Page } from "@playwright/test"

/** Waits for the app shell (header search box) so keyboard shortcuts are wired. */
async function ready(page: Page, url: string) {
  await page.goto(url)
  await expect(page.getByRole("button", { name: /^Search frequency/ })).toBeVisible()
}

async function search(page: Page, text: string) {
  await page.getByRole("button", { name: /^Search frequency/ }).click()
  const input = page.getByRole("combobox")
  await expect(input).toBeFocused()
  await input.fill(text)
}

test.describe("command palette", () => {
  test("opens with Ctrl+K and / (but not while typing) and closes with Escape", async ({
    page,
  }) => {
    await ready(page, "/")
    await page.keyboard.press("Control+k")
    await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await page.keyboard.press("/")
    await expect(page.getByRole("combobox")).toBeFocused()
    await page.keyboard.type("a/b")
    await expect(page.getByRole("combobox")).toHaveValue("a/b")
  })

  test("Meta+K toggles the palette", async ({ page }) => {
    await ready(page, "/")
    await page.keyboard.press("Meta+k")
    await expect(page.getByRole("dialog")).toBeVisible()
    await page.keyboard.press("Meta+k")
    await expect(page.getByRole("dialog")).toHaveCount(0)
  })

  test("search index is not requested until the box is hovered or focused", async ({ page }) => {
    const requests: string[] = []
    page.on("request", (r) => requests.push(r.url()))
    await ready(page, "/")
    await expect(page.locator("[data-ham-card]").first()).toBeVisible()
    expect(requests.some((u) => u.includes("search.json"))).toBe(false)
    await page.keyboard.press("/")
    await expect(page.getByRole("combobox")).toBeFocused()
    await expect.poll(() => requests.some((u) => u.includes("search.json"))).toBe(true)
  })

  test('"145.500" goes to the 2 m band with the channel highlighted', async ({ page }) => {
    await ready(page, "/")
    await search(page, "145.500")
    await expect(page.getByRole("option").first()).toContainText("145.5 MHz")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/band\/2m\?f=145500000$/)
    await expect(page.locator('[data-highlight="true"]').first()).toBeVisible()
  })

  test('"7074" goes to the 40 m band', async ({ page }) => {
    await ready(page, "/")
    await search(page, "7074")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/band\/40m\?f=7074000$/)
  })

  test('"RU2" lists all matches with band and frequency', async ({ page }) => {
    await ready(page, "/")
    await search(page, "RU2")
    const options = page.getByRole("option")
    await expect.poll(() => options.count()).toBeGreaterThanOrEqual(2)
    await expect(options.first()).toContainText("MHz")
    await expect(page.getByRole("group", { name: "Channels" })).toBeVisible()
  })

  test('"1 GHz" (non-ham) goes to the UHF decade with the row highlighted', async ({ page }) => {
    await ready(page, "/")
    await search(page, "1 GHz")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/d\/uhf\?f=1000000000$/)
    await expect(page.locator('tr[data-highlight="true"]')).toBeVisible()
  })

  test("footnote result opens the drawer on the current page", async ({ page }) => {
    await ready(page, "/d/hf")
    await search(page, "5.149")
    await expect(page.getByRole("group", { name: "Footnotes" })).toBeVisible()
    await page.getByRole("option").first().click()
    await expect(page).toHaveURL(/\/d\/hf\?fn=5\.149$/)
    await expect(page.getByRole("dialog")).toContainText("5.149")
  })

  test("empty and invalid states", async ({ page }) => {
    await ready(page, "/")
    await page.keyboard.press("/")
    await expect(page.getByText("Try one of these")).toBeVisible()
    await page.getByRole("combobox").fill("!!!")
    await expect(page.getByTestId("search-empty")).toContainText("not a frequency")
    await page.getByRole("combobox").fill("zz99")
    await expect(page.getByTestId("search-empty")).toContainText("No results")
  })

  test("is full screen at 360 px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 })
    await ready(page, "/")
    await page.getByRole("button", { name: /^Search frequency/ }).click()
    await expect.poll(async () => (await page.getByRole("dialog").boundingBox())?.width).toBe(360)
    expect((await page.getByRole("dialog").boundingBox())?.height).toBe(700)
  })
})

test.describe("URL state", () => {
  test("back restores the previous filter state in the decade view", async ({ page }) => {
    await ready(page, "/d/vhf")
    await page.getByRole("button", { name: "Broadcasting (+sat)" }).click()
    await expect(page).toHaveURL(/svc=broadcasting/)
    await page.getByRole("button", { name: "Primary only" }).click()
    await expect(page).toHaveURL(/primary=1/)
    await page.goBack()
    await expect(page).toHaveURL(/svc=broadcasting/)
    await expect(page).not.toHaveURL(/primary=1/)
    await expect(page.getByRole("button", { name: "Primary only" })).toHaveAttribute(
      "aria-pressed",
      "false",
    )
    await page.goBack()
    await expect(page).not.toHaveURL(/svc=/)
    await page.goForward()
    await expect(page).toHaveURL(/svc=broadcasting/)
  })

  test("filters survive a reload", async ({ page }) => {
    await ready(page, "/d/vhf?svc=broadcasting&primary=1&scale=equal")
    await page.reload()
    await expect(page.getByRole("button", { name: "Primary only" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
  })

  test("band view kind filter is URL state and back restores it", async ({ page }) => {
    await ready(page, "/band/2m")
    await page.getByRole("tab", { name: /Repeaters/ }).click()
    await expect(page).toHaveURL(/kind=repeater/)
    await page.goBack()
    await expect(page).not.toHaveURL(/kind=/)
  })
})

test.describe("prefs", () => {
  test("language persists and drives <html lang>", async ({ page }) => {
    await ready(page, "/")
    await page.getByRole("radio", { name: "sr-Latn" }).click()
    await expect(page.locator("html")).toHaveAttribute("lang", "sr-Latn")
    await page.reload()
    await expect(page.locator("html")).toHaveAttribute("lang", "sr-Latn")
  })

  test("ham-only default persists and applies to decade views", async ({ page }) => {
    await ready(page, "/")
    await page.getByRole("button", { name: "Ham only" }).click()
    await ready(page, "/d/vhf")
    await expect(page.getByRole("button", { name: "Ham only" }).first()).toHaveAttribute(
      "aria-pressed",
      "true",
    )
  })
})
