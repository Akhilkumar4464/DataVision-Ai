'use client';

import { useMemo, useState } from 'react';
import { GitBranch } from 'lucide-react';
import { ParsedData, parseNumericValue } from '@/lib/utils/dataParser';
import { DeepInsights } from '@/lib/utils/analyticsEngine';
import CorrelationHeatmap from '@/components/charts/CorrelationHeatmap';
import ScatterChart from '@/components/charts/ScatterChart';

interface CorrelationsTabProps {
  data: ParsedData;
  deep: DeepInsights;
  initialPair?: { colA: string; colB: string } | null;
}

export default function CorrelationsTab({ data, deep, initialPair }: CorrelationsTabProps) {
  const defaultPair = useMemo(() => {
    if (initialPair) return initialPair;
    if (deep.correlations.length > 0) {
      return { colA: deep.correlations[0].colA, colB: deep.correlations[0].colB };
    }
    if (deep.correlationMatrix.columns.length >= 2) {
      return {
        colA: deep.correlationMatrix.columns[0],
        colB: deep.correlationMatrix.columns[1],
      };
    }
    return null;
  }, [initialPair, deep]);

  const [selectedPair, setSelectedPair] = useState<{ colA: string; colB: string } | null>(defaultPair);

  const activePair = selectedPair || defaultPair;

  const scatterPoints = useMemo(() => {
    if (!activePair) return [];
    const xIdx = data.columns.indexOf(activePair.colA);
    const yIdx = data.columns.indexOf(activePair.colB);
    const labelIdx = data.columns.indexOf(deep.primaryLabelColumn);
    if (xIdx === -1 || yIdx === -1) return [];

    return data.rows
      .map((r, i) => {
        const xv = parseNumericValue(r[xIdx]);
        const yv = parseNumericValue(r[yIdx]);
        if (xv === null || yv === null) return null;
        return {
          x: xv,
          y: yv,
          label: labelIdx >= 0 ? String(r[labelIdx] || `Row ${i + 1}`) : `Row ${i + 1}`,
        };
      })
      .filter((p): p is { x: number; y: number; label: string } => p !== null);
  }, [activePair, data.rows, data.columns, deep.primaryLabelColumn]);

  const activeStat = useMemo(() => {
    if (!activePair) return null;
    const match = deep.correlations.find(
      (c) =>
        (c.colA === activePair.colA && c.colB === activePair.colB) ||
        (c.colB === activePair.colA && c.colA === activePair.colB)
    );
    if (match) return match;
    const idxA = deep.correlationMatrix.columns.indexOf(activePair.colA);
    const idxB = deep.correlationMatrix.columns.indexOf(activePair.colB);
    const r = idxA >= 0 && idxB >= 0 ? deep.correlationMatrix.values[idxA]?.[idxB] ?? 0 : 0;
    return {
      colA: activePair.colA,
      colB: activePair.colB,
      r,
      rSquared: Number((r * r).toFixed(3)),
      strength: Math.abs(r) >= 0.65 ? 'strong' : Math.abs(r) >= 0.35 ? 'moderate' : 'weak',
      direction: r >= 0 ? 'positive' : 'negative',
      sampleSize: scatterPoints.length,
      interpretation: `Linear correlation coefficient r = ${r} (${(r * r * 100).toFixed(0)}% variance explained).`,
    };
  }, [activePair, deep, scatterPoints.length]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
          <div className="flex items-center gap-2 mb-4">
            <GitBranch className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">Pearson Correlation Matrix</h3>
              <p className="text-xs text-slate-500">Measures linear coupling (-1.0 to +1.0) across numeric fields</p>
            </div>
          </div>

          <CorrelationHeatmap
            columns={deep.correlationMatrix.columns}
            values={deep.correlationMatrix.values}
            selectedPair={activePair}
            onSelectPair={(colA, colB) => setSelectedPair({ colA, colB })}
          />
        </div>

        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
          {activePair ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {activePair.colA.replace(/_/g, ' ')} vs {activePair.colB.replace(/_/g, ' ')}
                  </h3>
                  {activeStat && <p className="text-xs text-slate-500 mt-0.5">{activeStat.interpretation}</p>}
                </div>
                {activeStat && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-mono font-bold ${
                      activeStat.r >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    r = {activeStat.r} • R² = {(activeStat.rSquared * 100).toFixed(0)}%
                  </span>
                )}
              </div>
              <ScatterChart
                points={scatterPoints}
                xLabel={activePair.colA}
                yLabel={activePair.colB}
                height={320}
              />
            </>
          ) : (
            <p className="text-sm text-slate-500 py-12 text-center">
              At least 2 numeric columns are needed to explore scatter correlations.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
