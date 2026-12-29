import { ChevronLeft, ChevronRight } from "lucide-react";

const DEFAULT_PAGE_SIZE_OPTIONS = [25, 50, 100];

export function RosterPaginationBar({
  page,
  pageSize,
  totalItems,
  totalPages,
  startIndex,
  endIndex,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  itemLabel = "students",
}) {
  return (
    <div className="candidates-pagination-bar roster-pagination-bar">
      <div className="pagination-summary tabular-nums">
        Showing <strong>{startIndex}</strong>&ndash;<strong>{endIndex}</strong> of{" "}
        <strong>{totalItems}</strong> {itemLabel}
      </div>

      <div className="pagination-controls">
        {onPageSizeChange && (
          <label className="roster-page-size-label">
            <span>Rows</span>
            <select
              className="roster-page-size-select tabular-nums"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}

        <button
          type="button"
          className="btn-pagination"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          <ChevronLeft className="icon-xs" />
          <span>Previous</span>
        </button>

        <span className="pagination-page-pill tabular-nums">
          Page {page} of {totalPages}
        </span>

        <button
          type="button"
          className="btn-pagination"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          <span>Next</span>
          <ChevronRight className="icon-xs" />
        </button>
      </div>
    </div>
  );
}
