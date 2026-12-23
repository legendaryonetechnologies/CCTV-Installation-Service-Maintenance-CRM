import React, { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown, ChevronLeft, ChevronRight, Download, FileSpreadsheet, Search } from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { exportRowsToCSV } from '@/utils/format';
import { exportTableToExcel } from '@/utils/exports';
import { cn } from '@/utils/cn';
import { toast } from 'sonner';

interface DataTableProps<T extends object> {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  searchPlaceholder?: string;
  toolbarExtra?: React.ReactNode;
  exportFileName?: string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  emptyMessage?: string;
}

export function DataTable<T extends object>({
  data,
  columns,
  searchPlaceholder = 'Search records...',
  toolbarExtra,
  exportFileName,
  onRowClick,
  pageSize = 15,
  emptyMessage = 'No matching records found.',
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const density = useAppStore((s) => s.tableDensity);

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });

  const exportData = useMemo(() => {
    const visibleCols = table.getVisibleLeafColumns().filter((c) => c.id !== 'actions');
    const headers = visibleCols.map((c) => (typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id));
    const rows = table.getFilteredRowModel().rows.map((r) =>
      visibleCols.map((c) => {
        const val = r.getValue(c.id);
        return typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean' ? val : String(val ?? '');
      })
    );
    return { headers, rows };
  }, [table, globalFilter, data, sorting]);

  const handleCSV = () => {
    exportRowsToCSV(exportFileName || 'leo-export', exportData.headers, exportData.rows);
    toast.success(`Exported ${exportData.rows.length} rows to CSV`);
  };

  const handleExcel = async () => {
    await exportTableToExcel(exportFileName || 'leo-export', 'Report', exportData.headers, exportData.rows);
    toast.success(`Exported ${exportData.rows.length} rows to Excel`);
  };

  const cellPad = density === 'compact' ? 'px-3 py-2' : 'px-4 py-3';

  return (
    <div className="rounded-lg border bg-surface shadow-card overflow-hidden">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b px-3.5 py-2.5 bg-surface">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted pointer-events-none" />
          <input
            type="text"
            value={globalFilter ?? ''}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-8 w-full rounded-sm border bg-background pl-8 pr-3 text-[13px] text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {toolbarExtra}
          {exportFileName && (
            <>
              <button
                type="button"
                onClick={handleCSV}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border bg-surface px-2.5 text-[12px] font-medium text-foreground-secondary hover:bg-surface-secondary hover:text-foreground transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={handleExcel}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border bg-surface px-2.5 text-[12px] font-medium text-foreground-secondary hover:bg-surface-secondary hover:text-foreground transition-colors"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Excel
              </button>
            </>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead className="sticky top-0 z-10 bg-surface-secondary/80 text-[11.5px] font-semibold uppercase tracking-wider text-foreground-secondary border-b">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  return (
                    <th key={header.id} className={cn(cellPad, 'whitespace-nowrap select-none')}>
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-[13px] text-muted">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row.original)}
                  className={cn(
                    'transition-colors hover:bg-primary-soft/40',
                    onRowClick && 'cursor-pointer'
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className={cn(cellPad, 'text-foreground align-middle')}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-t px-3.5 py-2 text-[12px] text-foreground-secondary bg-surface">
        <div className="tabular-nums">
          Showing {table.getRowModel().rows.length} of {table.getFilteredRowModel().rows.length} records
        </div>
        <div className="flex items-center gap-2">
          <span className="tabular-nums">
            Page {table.getState().pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
          </span>
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Previous page"
            className="inline-flex h-7 w-7 items-center justify-center rounded-sm border bg-surface disabled:opacity-40 hover:bg-surface-secondary"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Next page"
            className="inline-flex h-7 w-7 items-center justify-center rounded-sm border bg-surface disabled:opacity-40 hover:bg-surface-secondary"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
