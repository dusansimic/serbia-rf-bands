import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Button } from "@/components/ui/button"
import { pickText } from "@/data/text"
import { GROUP_IDS, groupColor, type GroupId } from "@/features/shared/groups"
import { useRootData } from "@/features/shared/use-root-data"
import { serializeSvc, useViewParams } from "@/features/shared/view-params"
import { useT } from "@/i18n"
import { usePrefs, type ScaleMode } from "@/store/prefs"

export function FiltersBar() {
  const t = useT()
  const { manifest } = useRootData()
  const lang = usePrefs((s) => s.language)
  const setScaleMode = usePrefs((s) => s.setScaleMode)
  const { svc, primary, ham, scale, update } = useViewParams()
  const active = svc.size > 0 || primary || ham

  const toggleGroup = (g: GroupId) => {
    const next = new Set(svc)
    if (next.has(g)) next.delete(g)
    else next.add(g)
    update({ svc: serializeSvc(next) })
  }

  return (
    <div className="space-y-2">
      <div role="group" aria-label={t.decade.filters.services} className="flex flex-wrap gap-1.5">
        {GROUP_IDS.map((g) => {
          const on = svc.has(g)
          const color = groupColor(manifest, g)
          return (
            <Toggle
              key={g}
              variant="outline"
              size="sm"
              pressed={on}
              onPressedChange={() => toggleGroup(g)}
              className="min-h-8 gap-1.5 text-xs"
              style={on ? { borderColor: color } : undefined}
            >
              <span
                aria-hidden
                className="inline-block size-2.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              {pickText(manifest.groups[g]?.name, lang)}
            </Toggle>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Toggle
          variant="outline"
          size="sm"
          className="min-h-8"
          pressed={primary}
          onPressedChange={(v) => update({ primary: v ? "1" : null })}
        >
          {t.decade.filters.primaryOnly}
        </Toggle>
        <Toggle
          variant="outline"
          size="sm"
          className="min-h-8"
          pressed={ham}
          onPressedChange={(v) => update({ ham: v ? "1" : null })}
        >
          {t.decade.filters.hamOnly}
        </Toggle>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={scale}
          aria-label={t.decade.filters.scale}
          onValueChange={(v) => {
            if (v) {
              setScaleMode(v as ScaleMode)
              update({ scale: v })
            }
          }}
        >
          <ToggleGroupItem value="linear" className="min-h-8">
            {t.decade.filters.linear}
          </ToggleGroupItem>
          <ToggleGroupItem value="equal" className="min-h-8">
            {t.decade.filters.equal}
          </ToggleGroupItem>
        </ToggleGroup>
        {active && (
          <Button
            variant="ghost"
            size="sm"
            className="min-h-8"
            onClick={() => update({ svc: null, primary: null, ham: null })}
          >
            {t.decade.filters.clear}
          </Button>
        )}
      </div>
    </div>
  )
}
