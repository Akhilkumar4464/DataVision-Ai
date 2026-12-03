'use client';

import { useMemo, useState } from 'react';
import { Search, ArrowUpDown, Download, AlertCircle, Table2 } from 'lucide-react';
import { ParsedData, parseNumericValue } from '@/lib/utils/dataParser';
import { DeepInsights, formatMetricValue } from '@/lib/utils/analyticsEngine';

interface DataExplorerTabProps {
  data: ParsedData;
  deep: DeepInsights;
}

export default function DataExplorerTab({ data, deep }: DataExplorerTabProps) {
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [onlyAnomalies, setOnlyAnomalies] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const anomalyLookup = useMemo(() => {
    const map = new Map<string, string>();
    deep.anomaliesDetailed.forEach((a) => {
      map.set(`${a.rowIndex}-${a.column}`, `${a.severity.toUpperCase()}: ${a.zScore > 0 ? '+' : ''}${a.zScore}σ`);
    });
    return map;
  }, [deep.anomaliesDetailed]);

  const anomalyRowSet = useMemo(
    () => new Set(deep.anomaliesDetailed.map((a) => a.rowIndex)),
    [deep.anomaliesDetailed]
  );

  const indexedRows = useMemo(() => {
    return data.rows.map((row, idx) => ({ row, originalRowIndex: idx + 1 }));
  }, [data.rows]);

  const filteredRows = useMemo(() => {
    let list = indexedRows;
    if (onlyAnomalies) {
      list = list.filter((item) => anomalyRowSet.has(item.originalRowIndex));
    }
    if (search.trim()) {
      const term = search.toLowerCase();
      list = list.filter((item) =>
        item.row.some((cell) => String(cell ?? '').toLowerCase().includes(term))
      );
    }
    if (sortCol !== null) {
      list = [...list].sort((a, b) => {
        const va = a.row[sortCol];
        const vb = b.row[sortCol];
        const na = parseNumericValue(va);
        const nb = parseNumericValue(vb);
        if (na !== null && nb !== null) {
          return sortAsc ? na - nb : nb - na;
        }
        return sortAsc
          ? String(va ?? '').localeCompare(String(vb ?? ''))
          : String(vb ?? '').localeCompare(String(va ?? ''));
      });
    }
    return list;
  }, [indexedRows, onlyAnomalies, anomalyRowSet, search, sortCol, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleExportCSV = () => {
    const escape = (v: any) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [
      data.columns.map(escape).join(','),
      ...filteredRows.map((r) => r.row.map(escape).join(',')),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `filtered_${data.metadata?.fileName || 'dataset.csv'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const typeBadge: Record<string, string> = {
    currency: 'bg-emerald-50 text-emerald-700',
    percentage: 'bg-purple-50 text-purple-700',
    numeric: 'bg-blue-50 text-blue-700',
    date: 'bg-amber-50 text-amber-700',
    categorical: 'bg-slate-100 text-slate-700',
    identifier: 'bg-gray-100 text-gray-600',
  };

  return (
    <div className="space-y-6">
      {/* Column Profiler */}
      <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
        <h3 className="text-base font-semibold text-slate-900 mb-4">Schema & Column Profiler</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {deep.columnProfiles.map((col) => (
            <div key={col.name} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-sm font-semibold text-slate-900 truncate" title={col.name}>
                  {col.name}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${typeBadge[col.type]}`}>
                  {col.type}
                </span>
              </div>
              <div className="text-xs text-slate-500 flex justify-between mb-1">
                <span>Completeness: {col.completenessPct.toFixed(0)}%</span>
                <span>{col.uniqueCount} unique</span>
              </div>
              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mb-2">
                <div className="bg-blue-600 h-full rounded-full" style={{ width: `${col.completenessPct}%` }} />
              </div>
              {col.mean !== undefined ? (
                <div className="text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    Mean: <span className="font-semibold">{formatMetricValue(col.mean, col.type as any)}</span> • Med:{' '}
                    <span className="font-semibold">{formatMetricValue(col.median ?? 0, col.type as any)}</span>
                  </div>
                  <div>
                    Range: {formatMetricValue(col.min ?? 0, col.type as any)} –{' '}
                    {formatMetricValue(col.max ?? 0, col.type as any)}
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-slate-600 truncate">
                  Top: {col.topCategories?.[0]?.name || col.sampleValues[0] || '—'}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Table */}
      <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Table2 className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Data Explorer ({filteredRows.length.toLocaleString()} rows)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search rows..."
                className="pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {deep.anomaliesDetailed.length > 0 && (
              <button
                onClick={() => {
                  setOnlyAnomalies(!onlyAnomalies);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors flex items-center gap-1.5 ${
                  onlyAnomalies
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5" />
                Outliers Only ({anomalyRowSet.size})
              </button>
            )}

            <button
              onClick={handleExportCSV}
              className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-semibold text-slate-400">#</th>
                {data.columns.map((col, idx) => (
                  <th key={col} className="px-3 py-2.5 font-semibold whitespace-nowrap">
                    <button
                      onClick={() => {
                        if (sortCol === idx) setSortAsc(!sortAsc);
                        else {
                          setSortCol(idx);
                          setSortAsc(true);
                        }
                      }}
                      className="inline-flex items-center gap-1 hover:text-blue-600"
                    >
                      {col}
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map(({ row, originalRowIndex }) => (
                <tr key={originalRowIndex} className="hover:bg-blue-50/30">
                  <td className="px-3 py-2 text-slate-400 font-mono">{originalRowIndex}</td>
                  {data.columns.map((col, cIdx) => {
                    const anomMsg = anomalyLookup.get(`${originalRowIndex}-${col}`);
                    return (
                      <td
                        key={cIdx}
                        title={anomMsg || undefined}
                        className={`px-3 py-2 whitespace-nowrap ${
                          anomMsg
                            ? 'bg-amber-100/80 text-amber-950 font-semibold'
                            : 'text-slate-700'
                        }`}
                      >
                        {String(row[cIdx] ?? '—')}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 text-xs text-slate-600">
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
              >
                Previous
              </button>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
