import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { DATA_BASE, clearCache, getJson, prefetch } from "./cache"

const fetchMock = vi.fn()

beforeEach(() => {
  clearCache()
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string) => ({
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => ({ url }),
  }))
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

it("fetches each chunk at most once, including concurrent calls", async () => {
  const [a, b] = await Promise.all([getJson("manifest.json"), getJson("manifest.json")])
  await getJson("manifest.json")
  prefetch("manifest.json")
  await getJson("alloc/hf.json")
  expect(a).toBe(b)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(fetchMock).toHaveBeenCalledWith(`${DATA_BASE}manifest.json`)
  expect(fetchMock).toHaveBeenCalledWith(`${DATA_BASE}alloc/hf.json`)
})

it("does not cache failures", async () => {
  fetchMock.mockResolvedValueOnce({ ok: false, status: 500, statusText: "Boom" })
  await expect(getJson("x.json")).rejects.toThrow(/500/)
  await expect(getJson("x.json")).resolves.toBeTruthy()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it("prefetch swallows errors", async () => {
  fetchMock.mockRejectedValueOnce(new Error("offline"))
  expect(() => prefetch("y.json")).not.toThrow()
  await new Promise((r) => setTimeout(r, 0))
})
