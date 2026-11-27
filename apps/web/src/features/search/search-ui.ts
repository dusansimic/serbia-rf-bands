import { useEffect } from "react"
import { create } from "zustand"

interface SearchUiState {
  open: boolean
  /** True once the palette was opened; keeps the lazy chunk mounted afterwards. */
  everOpened: boolean
  setOpen: (open: boolean) => void
}

/** Open state of the command palette (not persisted). */
export const useSearchUi = create<SearchUiState>()((set) => ({
  open: false,
  everOpened: false,
  setOpen: (open) => set((s) => ({ open, everOpened: s.everOpened || open })),
}))

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

/** Global shortcuts: Cmd/Ctrl+K toggles, "/" opens when not typing. */
export function useSearchShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { open, setOpen } = useSearchUi.getState()
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen(!open)
      } else if (
        e.key === "/" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !open &&
        !isTypingTarget(e.target)
      ) {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
}
