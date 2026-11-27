import { useEffect, useMemo, useRef, type KeyboardEvent } from "react"
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"
import { formatHz } from "@/data/freq"
import { nearestChannel } from "@/data/selectors"
import { pickText } from "@/data/text"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { cn } from "cn"
import { ChannelFlags } from "./channel-flags"
import { formatShift, type ChannelView } from "./channels"
import { useIsMobile } from "@/features/shared/use-media-query"

export const VIRTUALIZE_ABOVE = 150

const features = tableFeatures({})
const helper = createColumnHelper<typeof features, ChannelView>()

const GRID =
  "grid grid-cols-[9rem_7.5rem_7.5rem_6rem_5rem_5.5rem_minmax(12rem,1fr)_11rem] items-center gap-x-3"

const mhz = (hz: number | undefined) => (hz === undefined ? "" : formatHz(hz))
const modeText = (v: ChannelView) =>
  v.isInputCell ? "" : v.modes.map((m) => m.replace("_", " ").toUpperCase()).join("/")

function Designator({ view }: { view: ChannelView }) {
  return (
    <span className="font-medium">
      {view.designator}
      {view.legacy.length > 0 && (
        <span className="text-muted-foreground ml-1.5 text-xs font-normal">
          {view.legacy.join(", ")}
        </span>
      )}
    </span>
  )
}

interface Props {
  views: readonly ChannelView[]
  /** `?f` frequency to highlight and scroll to. */
  highlightHz: number | undefined
  activeId: string | undefined
  onActive: (id: string | undefined, pinned: boolean) => void
  pinnedId: string | undefined
}

export function ChannelTable({ views, highlightHz, activeId, onActive, pinnedId }: Props) {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const mobile = useIsMobile()
  const scrollRef = useRef<HTMLDivElement>(null)
  const rowsData = useMemo(() => [...views], [views])

  const columns = useMemo(
    () =>
      helper.columns([
        helper.display({
          id: "designator",
          header: t.bandView.cols.designator,
          cell: ({ row }) => <Designator view={row.original} />,
        }),
        helper.display({
          id: "output",
          header: t.bandView.cols.output,
          cell: ({ row }) => (
            <span
              className={cn("tabular-nums", row.original.isInputCell && "text-muted-foreground")}
            >
              {mhz(row.original.outputHz)}
            </span>
          ),
        }),
        helper.display({
          id: "input",
          header: t.bandView.cols.input,
          cell: ({ row }) => <span className="tabular-nums">{mhz(row.original.inputHz)}</span>,
        }),
        helper.display({
          id: "shift",
          header: t.bandView.cols.shift,
          cell: ({ row }) => (
            <span className="tabular-nums">
              {row.original.shiftHz === undefined
                ? ""
                : formatShift(row.original.shiftHz, formatHz)}
            </span>
          ),
        }),
        helper.display({
          id: "ctcss",
          header: t.bandView.cols.ctcss,
          cell: ({ row }) => (
            <span className="tabular-nums">
              {row.original.ctcssHz === undefined ? "" : `${row.original.ctcssHz.toFixed(1)} Hz`}
            </span>
          ),
        }),
        helper.display({
          id: "mode",
          header: t.bandView.cols.mode,
          cell: ({ row }) => <span className="text-xs">{modeText(row.original)}</span>,
        }),
        helper.display({
          id: "usage",
          header: t.bandView.cols.usage,
          cell: ({ row }) => (
            <span className="text-muted-foreground text-xs">
              {row.original.inputOf
                ? `${t.bandView.inputOf} ${row.original.inputOf}`
                : pickText(row.original.usage, lang)}
            </span>
          ),
        }),
        helper.display({
          id: "flags",
          header: t.bandView.cols.flags,
          cell: ({ row }) => <ChannelFlags view={row.original} />,
        }),
      ]),
    [t, lang],
  )

  const table = useTable({ features, columns, data: rowsData, getRowId: (v) => v.id })
  const rows = table.getRowModel().rows
  const virtual = rows.length > VIRTUALIZE_ABOVE

  // eslint-disable-next-line react-hooks/incompatible-library -- virtualizer is only used in this component
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => (mobile ? 76 : 44),
    getItemKey: (i) => rows[i]!.id,
    overscan: 10,
    enabled: virtual,
  })

  // ?f: highlight and scroll to the nearest channel among the visible rows.
  const nearestId = useMemo(
    () =>
      highlightHz === undefined
        ? undefined
        : nearestChannel(
            rowsData.map((v) => v.channel),
            highlightHz,
          )?.id,
    [rowsData, highlightHz],
  )
  const scrolledFor = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!nearestId || scrolledFor.current === nearestId) return
    scrolledFor.current = nearestId
    const index = rows.findIndex((r) => r.id === nearestId)
    if (index < 0) return
    if (virtual) virtualizer.scrollToIndex(index, { align: "center" })
    const timer = setTimeout(() => {
      scrollRef.current
        ?.querySelector(`[data-channel-id="${CSS.escape(nearestId)}"]`)
        ?.scrollIntoView({ block: "center" })
    }, 60)
    return () => clearTimeout(timer)
  }, [nearestId, rows, virtual, virtualizer])

  useEffect(() => {
    // re-measure when switching between table and card layouts
    if (virtual) virtualizer.measure()
  }, [mobile, virtual, virtualizer])

  const rowProps = (id: string, index: number) => ({
    role: "row" as const,
    tabIndex: 0,
    "aria-rowindex": index + 2,
    "aria-selected": pinnedId === id,
    "data-channel-id": id,
    "data-highlight": nearestId === id ? "true" : undefined,
    onMouseEnter: () => onActive(id, false),
    onMouseLeave: () => onActive(undefined, false),
    onFocus: () => onActive(id, false),
    onBlur: () => onActive(undefined, false),
    onClick: () => onActive(id, true),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        onActive(id, true)
      }
    },
  })
  const rowClass = (id: string) =>
    cn(
      "border-border/60 hover:bg-muted/40 cursor-pointer border-b px-3 outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-(--focus-ring)",
      activeId === id && "bg-muted/60",
      nearestId === id && "bg-yellow-300/15 outline-2 outline-yellow-600 dark:outline-yellow-300",
    )

  const renderRow = (index: number) => {
    const row = rows[index]!
    const v = row.original
    if (mobile) {
      return (
        <div {...rowProps(v.id, index)} className={cn(rowClass(v.id), "min-h-11 py-2")}>
          <div role="cell" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Designator view={v} />
            {v.outputHz !== undefined && <span className="tabular-nums">{mhz(v.outputHz)}</span>}
            {v.inputHz !== undefined && (
              <span className="text-muted-foreground text-sm tabular-nums">
                ← {mhz(v.inputHz)}
                {v.shiftHz !== undefined && ` (${formatShift(v.shiftHz, formatHz)})`}
              </span>
            )}
            <ChannelFlags view={v} />
          </div>
          <div
            role="cell"
            className="text-muted-foreground mt-0.5 flex flex-wrap gap-x-3 text-xs empty:hidden"
          >
            {v.ctcssHz !== undefined && <span>CTCSS {v.ctcssHz.toFixed(1)} Hz</span>}
            {modeText(v) && <span>{modeText(v)}</span>}
            {(v.inputOf || v.usage) && (
              <span>
                {v.inputOf ? `${t.bandView.inputOf} ${v.inputOf}` : pickText(v.usage, lang)}
              </span>
            )}
          </div>
        </div>
      )
    }
    return (
      <div {...rowProps(v.id, index)} className={cn(rowClass(v.id), GRID, "min-h-11 py-1.5")}>
        {row.getAllCells().map((cell) => (
          <div key={cell.id} role="cell" className="min-w-0 text-sm">
            <table.FlexRender cell={cell} />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      className="max-h-[70vh] overflow-auto rounded-md border"
      data-testid="channel-table"
      data-virtual={virtual ? "true" : "false"}
    >
      <div
        role="table"
        aria-label={t.bandView.channelsTitle}
        aria-rowcount={rows.length + 1}
        className={cn(!mobile && "min-w-[62rem]")}
      >
        {!mobile && (
          <div role="rowgroup" className="bg-background sticky top-0 z-10">
            {table.getHeaderGroups().map((group) => (
              <div
                key={group.id}
                role="row"
                aria-rowindex={1}
                className={cn(GRID, "border-b px-3 py-2 text-xs font-medium")}
              >
                {group.headers.map((h) => (
                  <div key={h.id} role="columnheader" className="text-muted-foreground">
                    {h.isPlaceholder ? null : <table.FlexRender header={h} />}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        {rows.length === 0 ? (
          <p className="text-muted-foreground p-4 text-sm">{t.bandView.noMatch}</p>
        ) : virtual ? (
          <div role="rowgroup" className="relative" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((item) => (
              <div
                key={item.key}
                data-index={item.index}
                role="presentation"
                ref={virtualizer.measureElement}
                className="absolute inset-x-0 top-0"
                style={{ transform: `translateY(${item.start}px)` }}
              >
                {renderRow(item.index)}
              </div>
            ))}
          </div>
        ) : (
          <div role="rowgroup">
            {rows.map((_, i) => (
              <div key={rows[i]!.id} role="presentation">
                {renderRow(i)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
