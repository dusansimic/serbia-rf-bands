import { Fragment, useState } from "react"
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react"
import {
  createColumnHelper,
  tableFeatures,
  rowExpandingFeature,
  useTable,
} from "@tanstack/react-table"
import { cn } from "cn"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { AllocationRange } from "@/data/types.gen"
import { hamColor } from "@/features/shared/groups"
import { useIsMobile } from "@/features/shared/use-media-query"
import { useRootData } from "@/features/shared/use-root-data"
import { useT } from "@/i18n"
import { ApplicationsList } from "./applications-list"
import {
  BandPlanLink,
  LicensingCodes,
  RangeFootnotes,
  RangeLink,
  ServiceChips,
} from "./range-parts"

const features = tableFeatures({ rowExpandingFeature })
const helper = createColumnHelper<typeof features, AllocationRange>()

interface ListProps {
  decadeId: string
  ranges: AllocationRange[]
  highlightId?: string
  dimmedIds: ReadonlySet<string>
  search: string
}

/** Ranges as a TanStack table (>= 768 px) or a card list (mobile). */
export function RangesList(props: ListProps) {
  const mobile = useIsMobile()
  return mobile ? <RangeCards {...props} /> : <RangesTable {...props} />
}

const columns = helper.columns([
  helper.display({ id: "expand" }),
  helper.display({ id: "range" }),
  helper.display({ id: "services" }),
  helper.display({ id: "footnotes" }),
  helper.display({ id: "licensing" }),
])

function RangesTable({ decadeId, ranges, highlightId, dimmedIds, search }: ListProps) {
  const t = useT()
  const { manifest } = useRootData()
  const ham = hamColor(manifest)
  const table = useTable({
    features,
    columns,
    data: ranges,
    getRowId: (r) => r.id,
    getRowCanExpand: (row) => (row.original.applications?.length ?? 0) > 0,
  })
  const labels: Record<string, string> = {
    expand: "",
    range: t.decade.cols.range,
    services: t.decade.cols.services,
    footnotes: t.decade.cols.footnotes,
    licensing: t.decade.cols.licensing,
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {table.getHeaderGroups()[0]!.headers.map((h) => (
            <TableHead key={h.id} className={h.column.id === "expand" ? "w-10" : undefined}>
              {h.column.id === "expand" ? (
                <span className="sr-only">{t.decade.expand}</span>
              ) : (
                labels[h.column.id]
              )}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => {
          const r = row.original
          const expanded = row.getIsExpanded()
          const apps = r.applications ?? []
          return (
            <Fragment key={row.id}>
              <TableRow
                data-range-id={r.id}
                data-highlight={r.id === highlightId ? "true" : undefined}
                data-ham={r.ham ? "true" : undefined}
                className={cn(
                  "align-top",
                  dimmedIds.has(r.id) && "opacity-40",
                  r.id === highlightId &&
                    "bg-foreground/10 outline-2 -outline-offset-2 outline-(--focus-ring)",
                )}
              >
                <TableCell
                  className="w-10 pr-0"
                  style={r.ham ? { boxShadow: `inset 4px 0 0 ${ham}` } : undefined}
                >
                  {apps.length > 0 && (
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-label={expanded ? t.decade.collapse : t.decade.expand}
                      title={t.decade.applicationsCount(apps.length)}
                      onClick={() => row.toggleExpanded()}
                      className="hover:bg-accent inline-flex size-8 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
                    >
                      {expanded ? (
                        <ChevronDownIcon className="size-4" />
                      ) : (
                        <ChevronRightIcon className="size-4" />
                      )}
                    </button>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <div className="flex flex-col">
                    <RangeLink decadeId={decadeId} range={r} search={search} />
                    <BandPlanLink range={r} />
                  </div>
                </TableCell>
                <TableCell className="min-w-56 whitespace-normal">
                  <ServiceChips range={r} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  <RangeFootnotes range={r} />
                </TableCell>
                <TableCell>
                  <LicensingCodes range={r} />
                </TableCell>
              </TableRow>
              {expanded && (
                <TableRow className="hover:bg-transparent">
                  <TableCell />
                  <TableCell colSpan={4} className="whitespace-normal">
                    <ApplicationsList applications={apps} />
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          )
        })}
      </TableBody>
    </Table>
  )
}

function RangeCards({ decadeId, ranges, highlightId, dimmedIds, search }: ListProps) {
  const { manifest } = useRootData()
  const ham = hamColor(manifest)
  return (
    <ul className="space-y-2">
      {ranges.map((r) => (
        <RangeCard
          key={r.id}
          decadeId={decadeId}
          range={r}
          highlighted={r.id === highlightId}
          dimmed={dimmedIds.has(r.id)}
          search={search}
          hamColor={ham}
        />
      ))}
    </ul>
  )
}

function RangeCard({
  decadeId,
  range: r,
  highlighted,
  dimmed,
  search,
  hamColor: ham,
}: {
  decadeId: string
  range: AllocationRange
  highlighted: boolean
  dimmed: boolean
  search: string
  hamColor: string
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const apps = r.applications ?? []
  return (
    <li
      data-range-id={r.id}
      data-highlight={highlighted ? "true" : undefined}
      data-ham={r.ham ? "true" : undefined}
      className={cn(
        "bg-card space-y-2 rounded-md border border-l-4 px-3 py-2",
        dimmed && "opacity-40",
        highlighted && "outline-2 outline-(--focus-ring)",
      )}
      style={r.ham ? { borderLeftColor: ham } : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <RangeLink decadeId={decadeId} range={r} search={search} />
        <BandPlanLink range={r} />
      </div>
      <ServiceChips range={r} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <RangeFootnotes range={r} />
        <LicensingCodes range={r} />
      </div>
      {apps.length > 0 && (
        <div>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="hover:bg-accent -ml-2 inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-sm focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
          >
            {open ? (
              <ChevronDownIcon className="size-4" />
            ) : (
              <ChevronRightIcon className="size-4" />
            )}
            {t.decade.applicationsCount(apps.length)}
          </button>
          {open && (
            <div className="pt-1">
              <ApplicationsList applications={apps} />
            </div>
          )}
        </div>
      )}
    </li>
  )
}
