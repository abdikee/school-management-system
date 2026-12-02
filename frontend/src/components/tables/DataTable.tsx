import { ReactNode, useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Filter,
  Download,
  MoreHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

export interface Column<T> {
  key: string;
  header: string;
  accessor?: (row: T) => ReactNode;
  render?: (value: any, row: T) => ReactNode;
  sortable?: boolean;
  filterable?: boolean;
  width?: string;
  align?: "left" | "center" | "right";
  className?: string;
}

export interface ActionItem<T = unknown> {
  label: string;
  icon?: ReactNode;
  onClick: (row: T) => void;
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost";
}

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (row: T) => string;
  searchable?: boolean;
  searchPlaceholder?: string;
  filterable?: boolean;
  sortable?: boolean;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
    pageSizeOptions?: number[];
    /** Whether to show the page-size selector — defaults to true */
    showPageSizeSelector?: boolean;
  };
  selection?: {
    selectedKeys: Set<string>;
    onSelectionChange: (keys: Set<string>) => void;
  };
  /** Function returning ReactNode, or array of action descriptors */
  actions?: ((row: T) => ReactNode) | ActionItem<T>[];
  loading?: boolean;
  emptyMessage?: string;
  className?: string;
  striped?: boolean;
  hoverable?: boolean;
  bordered?: boolean;
  compact?: boolean;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  searchable = true,
  searchPlaceholder = "Search...",
  filterable = false,
  sortable = true,
  pagination,
  selection,
  actions,
  loading = false,
  emptyMessage = "No data available",
  className,
  striped = true,
  hoverable = true,
  bordered = true,
  compact = false,
}: DataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" } | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [selectAll, setSelectAll] = useState(false);

  // Normalise actions to a render function
  const renderActions = actions
    ? Array.isArray(actions)
      ? (row: T) => (
          <>
            {(actions as ActionItem<T>[]).map((action, i) => (
              <Button
                key={i}
                variant={action.variant || "outline"}
                size="sm"
                onClick={() => action.onClick(row)}
                className="gap-1"
              >
                {action.icon}
                {action.label}
              </Button>
            ))}
          </>
        )
      : (actions as (row: T) => ReactNode)
    : null;

  // Handle select all
  const handleSelectAll = (checked: boolean) => {
    if (selection) {
      const newSelection = checked
        ? new Set(data.map(keyExtractor))
        : new Set<string>();
      selection.onSelectionChange(newSelection);
      setSelectAll(checked);
    }
  };

  // Handle row selection
  const handleRowSelect = (key: string, checked: boolean) => {
    if (selection) {
      const newSelection = new Set(selection.selectedKeys);
      if (checked) {
        newSelection.add(key);
      } else {
        newSelection.delete(key);
      }
      selection.onSelectionChange(newSelection);
      setSelectAll(newSelection.size === data.length && data.length > 0);
    }
  };

  // Filter data
  const filteredData = useMemo(() => {
    let result = data;

    // Search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(row =>
        columns.some(col => {
          const value = col.accessor ? col.accessor(row) : (row as any)[col.key];
          return String(value).toLowerCase().includes(term);
        })
      );
    }

    // Filters
    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        result = result.filter(row => {
          const cellValue = (row as any)[key];
          return String(cellValue).toLowerCase().includes(value.toLowerCase());
        });
      }
    });

    // Sort
    if (sortConfig) {
      result = [...result].sort((a, b) => {
        const aValue = (a as any)[sortConfig.key];
        const bValue = (b as any)[sortConfig.key];
        if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [data, searchTerm, filters, sortConfig, columns]);

  // Sort handler
  const handleSort = (key: string) => {
    if (!sortable) return;
    setSortConfig(current => {
      if (current?.key === key) {
        return { key, direction: current.direction === "asc" ? "desc" : "asc" };
      }
      return { key, direction: "asc" };
    });
  };

  // Paginated data
  const displayData = pagination
    ? filteredData.slice(
        (pagination.page - 1) * pagination.pageSize,
        pagination.page * pagination.pageSize
      )
    : filteredData;

  return (
    <div className={cn("overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900", className)}>
      {/* Toolbar */}
      {(searchable || filterable || pagination) && (
        <div className="flex flex-col sm:flex-row gap-4 p-4 border-b border-gray-200 dark:border-gray-700">
          {searchable && (
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                type="search"
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-10"
                aria-label="Search table"
              />
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {filterable && (
              <Button variant="outline" size="sm" className="gap-1">
                <Filter className="h-4 w-4" />
                Filters
              </Button>
            )}

            {pagination && (
              <Select
                value={String(pagination.pageSize)}
                onValueChange={value => pagination.onPageSizeChange(Number(value))}
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Page size" />
                </SelectTrigger>
                <SelectContent>
                  {(pagination.pageSizeOptions || [10, 25, 50, 100]).map(size => (
                    <SelectItem key={size} value={String(size)}>
                      {size} per page
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Button variant="outline" size="sm" className="gap-1">
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
        </div>
      )}

      {/* Filters row */}
      {filterable && (
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {columns
              .filter(col => col.filterable)
              .map(col => (
                <Input
                  key={col.key}
                  placeholder={`Filter ${col.header}`}
                  value={filters[col.key] || ""}
                  onChange={e => setFilters(prev => ({ ...prev, [col.key]: e.target.value }))}
                  className="text-sm"
                />
              ))}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full" role="grid">
          <thead className="bg-gray-50 dark:bg-gray-800/50">
            <tr>
              {selection && (
                <th className="px-4 py-3 text-left w-12">
                  <Checkbox
                    checked={selectAll}
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all rows"
                  />
                </th>
              )}
              {columns.map(column => (
                <th
                  key={column.key}
                  className={cn(
                    "px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider",
                    column.align === "center" && "text-center",
                    column.align === "right" && "text-right",
                    column.width && `w-[${column.width}]`,
                    column.sortable && sortable && "cursor-pointer select-none hover:bg-gray-100 dark:hover:bg-gray-700"
                  )}
                  style={{ width: column.width }}
                  onClick={() => column.sortable && sortable && handleSort(column.key)}
                  aria-sort={
                    sortConfig?.key === column.key
                      ? sortConfig.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <div className="flex items-center gap-1">
                    <span>{column.header}</span>
                    {column.sortable && sortable && (
                      <span className="flex flex-col">
                        {sortConfig?.key === column.key ? (
                          sortConfig.direction === "asc" ? (
                            <ChevronUp className="h-3 w-3 text-green-600" />
                          ) : (
                            <ChevronDown className="h-3 w-3 text-green-600" />
                          )
                        ) : (
                          <>
                            <ChevronUp className="h-3 w-3 text-gray-300" />
                            <ChevronDown className="h-3 w-3 text-gray-300" />
                          </>
                        )}
                      </span>
                    )}
                  </div>
                </th>
              ))}
              {renderActions && (
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-32">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {loading ? (
              <tr>
                <td colSpan={columns.length + (selection ? 1 : 0) + (renderActions ? 1 : 0)} className="px-4 py-12 text-center">
                  <div className="flex items-center justify-center gap-2 text-gray-500 dark:text-gray-400">
                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-green-600 border-t-transparent" />
                    <span>Loading...</span>
                  </div>
                </td>
              </tr>
            ) : displayData.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selection ? 1 : 0) + (renderActions ? 1 : 0)} className="px-4 py-12 text-center text-gray-500 dark:text-gray-400">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              displayData.map((row, rowIndex) => {
                const rowKey = keyExtractor(row);
                const isSelected = selection?.selectedKeys.has(rowKey);

                return (
                  <tr
                    key={rowKey}
                    className={cn(
                      "transition-colors",
                      hoverable && "hover:bg-gray-50 dark:hover:bg-gray-800/50",
                      striped && rowIndex % 2 === 1 && "bg-gray-50 dark:bg-gray-800/30",
                      isSelected && "bg-green-50 dark:bg-green-900/20"
                    )}
                  >
                    {selection && (
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked: boolean) => handleRowSelect(rowKey, checked)}
                          aria-label={`Select row ${rowKey}`}
                        />
                      </td>
                    )}
                    {columns.map(column => (
                      <td
                        key={column.key}
                        className={cn(
                          "px-4 py-3 text-sm text-gray-900 dark:text-white",
                          column.align === "center" && "text-center",
                          column.align === "right" && "text-right",
                          column.className
                        )}
                      >
                        {column.render
                          ? column.render((row as any)[column.key], row)
                          : column.accessor
                          ? column.accessor(row)
                          : (row as any)[column.key]}
                      </td>
                    ))}
                    {renderActions && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {renderActions(row)}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
          <div className="text-sm text-gray-500 dark:text-gray-400">
            Showing {(pagination.page - 1) * pagination.pageSize + 1} to{" "}
            {Math.min(pagination.page * pagination.pageSize, pagination.total)} of{" "}
            {pagination.total} results
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              disabled={pagination.page === 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              disabled={pagination.page * pagination.pageSize >= pagination.total}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}