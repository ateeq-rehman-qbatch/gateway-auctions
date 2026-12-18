import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "./button"

/** Previous / page / Next. The API only exposes prev/next links, so there is no page count. */
function Pagination({
  page,
  hasPrev,
  hasNext,
  onPageChange,
}: {
  page: number
  hasPrev: boolean
  hasNext: boolean
  onPageChange: (page: number) => void
}) {
  if (!hasPrev && !hasNext) return null
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-3">
      <Button variant="secondary" size="sm" leftIcon={<ChevronLeft />} disabled={!hasPrev} onClick={() => onPageChange(page - 1)}>
        Previous
      </Button>
      <span className="num min-w-16 text-center text-sm text-muted-foreground" aria-current="page">
        Page {page}
      </span>
      <Button variant="secondary" size="sm" rightIcon={<ChevronRight />} disabled={!hasNext} onClick={() => onPageChange(page + 1)}>
        Next
      </Button>
    </nav>
  )
}

export { Pagination }
