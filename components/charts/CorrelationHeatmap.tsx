'use client';

interface CorrelationHeatmapProps {
  columns: string[];
  values: number[][];
  selectedPair?: { colA: string; colB: string } | null;
  onSelectPair?: (colA: string, colB: string) => void;
}

function cellColor(r: number, isDiag: boolean): string {
  if (isDiag) return 'bg-slate-100 text-slate-500';
  const abs = Math.abs(r);
  if (r > 0) {
    if (abs >= 0.8) return 'bg-emerald-600 text-white';
    if (abs >= 0.6) return 'bg-emerald-500/85 text-white';
    if (abs >= 0.35) return 'bg-emerald-100 text-emerald-900';
    return 'bg-slate-50 text-slate-600';
  }
  if (abs >= 0.8) return 'bg-rose-600 text-white';
  if (abs >= 0.6) return 'bg-rose-500/85 text-white';
  if (abs >= 0.35) return 'bg-rose-100 text-rose-900';
  return 'bg-slate-50 text-slate-600';
}

export default function CorrelationHeatmap({
  columns,
  values,
  selectedPair,
  onSelectPair,
}: CorrelationHeatmapProps) {
  if (columns.length < 2) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">
        Need at least 2 numeric columns to compute a correlation matrix.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="p-2 text-left text-gray-500 font-medium">Variable</th>
            {columns.map((col) => (
              <th key={col} className="p-2 text-center font-semibold text-gray-700 truncate max-w-[100px]" title={col}>
                {col.replace(/_/g, ' ')}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns.map((rowCol, i) => (
            <tr key={rowCol}>
              <td className="p-2 font-semibold text-gray-800 whitespace-nowrap">
                {rowCol.replace(/_/g, ' ')}
              </td>
              {columns.map((colCol, j) => {
                const r = values[i]?.[j] ?? 0;
                const isDiag = i === j;
                const isSelected =
                  selectedPair &&
                  ((selectedPair.colA === rowCol && selectedPair.colB === colCol) ||
                    (selectedPair.colB === rowCol && selectedPair.colA === colCol));

                return (
                  <td key={colCol} className="p-1">
                    <button
                      type="button"
                      disabled={isDiag}
                      onClick={() => !isDiag && onSelectPair?.(rowCol, colCol)}
                      title={isDiag ? rowCol : `${rowCol} vs ${colCol}: r = ${r}`}
                      className={`w-full py-2.5 px-2 rounded-lg font-mono font-semibold transition-all ${cellColor(
                        r,
                        isDiag
                      )} ${!isDiag ? 'hover:ring-2 hover:ring-blue-500 cursor-pointer' : 'cursor-default'} ${
                        isSelected ? 'ring-2 ring-blue-600 shadow-sm' : ''
                      }`}
                    >
                      {r.toFixed(2)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
        <span>Click any off-diagonal cell to plot its scatter regression</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-rose-500 inline-block" /> Inverse (-1)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-slate-200 inline-block" /> Neutral (0)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> Positive (+1)
          </span>
        </div>
      </div>
    </div>
  );
}
