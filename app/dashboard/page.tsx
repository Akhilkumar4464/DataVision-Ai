'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { parseFile, ParsedData } from '@/lib/utils/dataParser.client';
import { generateInsights, Insights } from '@/lib/utils/insights';
import { analyzeDataset } from '@/lib/utils/analyticsEngine';
import { generateReport } from '@/lib/utils/reportGenerator';
import { SAMPLE_DATASETS, SampleDataset } from '@/lib/utils/sampleDatasets';
import { exportReportAsPDF, exportReportAsDOCX } from '@/lib/utils/export';
import KpiCardsStrip from '@/components/dashboard/KpiCardsStrip';
import InsightsOverviewTab from '@/components/dashboard/InsightsOverviewTab';
import ChartStudioTab from '@/components/dashboard/ChartStudioTab';
import CorrelationsTab from '@/components/dashboard/CorrelationsTab';
import AskAnalystTab from '@/components/dashboard/AskAnalystTab';
import DataExplorerTab from '@/components/dashboard/DataExplorerTab';
import {
  Upload,
  Sparkles,
  BarChart3,
  GitBranch,
  MessageSquare,
  Table2,
  Download,
  Save,
  X,
  Filter,
  Trash2,
  FolderOpen,
  FileSpreadsheet,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

type ActiveTab = 'overview' | 'charts' | 'correlations' | 'ask' | 'explorer';

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [insights, setInsights] = useState<Insights | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Filtering state
  const [filterColumn, setFilterColumn] = useState<string>('');
  const [filterValue, setFilterValue] = useState<string>('ALL');

  // Correlation pair jump state
  const [correlationPair, setCorrelationPair] = useState<{ colA: string; colB: string } | null>(null);

  // Reports state
  const [savedReports, setSavedReports] = useState<any[]>([]);
  const [reportTitle, setReportTitle] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin');
    }
  }, [status, router]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchReports = useCallback(async () => {
    try {
      const response = await fetch('/api/reports');
      if (response.ok) {
        const data = await response.json();
        setSavedReports(data);
      }
    } catch (err) {
      console.error('Error fetching reports:', err);
    }
  }, []);

  useEffect(() => {
    if (session) {
      fetchReports();
    }
  }, [session, fetchReports]);

  // Base deep insights (used for filter dropdown options)
  const baseDeep = useMemo(() => {
    if (!parsedData) return null;
    return insights?.deepInsights || analyzeDataset(parsedData);
  }, [parsedData, insights]);

  const filterableColumns = useMemo(() => {
    if (!baseDeep) return [];
    return baseDeep.columnProfiles.filter(
      (p) => (p.type === 'categorical' || p.type === 'date') && p.uniqueCount >= 2 && p.uniqueCount <= 30
    );
  }, [baseDeep]);

  const filterOptions = useMemo(() => {
    if (!parsedData || !filterColumn) return [];
    const idx = parsedData.columns.indexOf(filterColumn);
    if (idx === -1) return [];
    return Array.from(
      new Set(parsedData.rows.map((r) => String(r[idx] ?? '').trim()).filter(Boolean))
    ).sort();
  }, [parsedData, filterColumn]);

  // Active (possibly filtered) dataset
  const activeData: ParsedData | null = useMemo(() => {
    if (!parsedData) return null;
    if (!filterColumn || filterValue === 'ALL') return parsedData;
    const idx = parsedData.columns.indexOf(filterColumn);
    if (idx === -1) return parsedData;
    const filteredRows = parsedData.rows.filter(
      (r) => String(r[idx] ?? '').trim() === filterValue
    );
    return {
      ...parsedData,
      rows: filteredRows,
      metadata: parsedData.metadata
        ? { ...parsedData.metadata, rowCount: filteredRows.length }
        : undefined,
    };
  }, [parsedData, filterColumn, filterValue]);

  // Active insights (live-recomputed when filtered, otherwise uses API/generated insights)
  const activeInsights: Insights | null = useMemo(() => {
    if (!activeData) return null;
    if (filterColumn && filterValue !== 'ALL') {
      return generateInsights(activeData);
    }
    if (insights) {
      return insights.deepInsights
        ? insights
        : { ...insights, deepInsights: analyzeDataset(activeData) };
    }
    return generateInsights(activeData);
  }, [activeData, filterColumn, filterValue, insights]);

  const activeDeep = activeInsights?.deepInsights || null;

  const activeReport = useMemo(() => {
    if (!activeData || !activeInsights) return null;
    const title = reportTitle.trim() || activeData.metadata?.fileName?.replace(/\.[^/.]+$/, '') || 'Analysis Report';
    return generateReport(title, activeData, activeInsights);
  }, [activeData, activeInsights, reportTitle]);

  const analyzeAndLoadData = async (data: ParsedData, defaultTitle: string) => {
    setParsedData(data);
    setFilterColumn('');
    setFilterValue('ALL');
    setCorrelationPair(null);
    setActiveTab('overview');
    setReportTitle(defaultTitle);

    try {
      const insightsResponse = await fetch('/api/insights/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data }),
      });

      if (!insightsResponse.ok) {
        throw new Error('API insights unavailable');
      }

      const generated: Insights = await insightsResponse.json();
      setInsights(generated);
    } catch {
      const localInsights = generateInsights(data);
      setInsights(localInsights);
    }
  };

  const processFile = async (file: File) => {
    setLoading(true);
    setError('');
    try {
      let data: ParsedData;
      const fileName = file.name.toLowerCase();
      const fileType = file.type || '';

      if (
        fileType.includes('pdf') ||
        fileName.endsWith('.pdf') ||
        fileType.includes('wordprocessingml') ||
        fileName.endsWith('.docx')
      ) {
        const formData = new FormData();
        formData.append('file', file);
        const response = await fetch('/api/files/parse', {
          method: 'POST',
          body: formData,
        });
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to parse file');
        }
        data = await response.json();
      } else {
        data = await parseFile(file);
      }

      await analyzeAndLoadData(data, file.name.replace(/\.[^/.]+$/, ''));
      showToast(`Analyzed ${file.name} (${data.rows.length} rows)`);
    } catch (err: any) {
      setError(err.message || 'Failed to parse file');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleLoadSample = async (sample: SampleDataset) => {
    setLoading(true);
    setError('');
    try {
      await analyzeAndLoadData(sample.data, sample.name);
      showToast(`Loaded "${sample.name}" sample dataset`);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSavedReport = (rep: any) => {
    if (!rep?.data?.columns || !rep?.data?.rows) return;
    setParsedData(rep.data);
    const hydratedInsights: Insights = rep.insights?.deepInsights
      ? rep.insights
      : { ...rep.insights, deepInsights: analyzeDataset(rep.data) };
    setInsights(hydratedInsights);
    setReportTitle(rep.title || 'Saved Report');
    setFilterColumn('');
    setFilterValue('ALL');
    setActiveTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Loaded "${rep.title}" into workspace`);
  };

  const handleDeleteSavedReport = async (id: string) => {
    if (!confirm('Delete this saved report?')) return;
    try {
      const res = await fetch(`/api/reports/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setSavedReports((prev) => prev.filter((r) => r._id !== id));
        showToast('Report deleted');
      }
    } catch {
      setError('Failed to delete report');
    }
  };

  const handleSaveReport = async () => {
    if (!activeData || !activeInsights || !activeReport) {
      setError('Please upload or load a dataset first.');
      return;
    }
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    setSaving(true);
    try {
      const fileName = activeData.metadata?.fileName || 'dataset.csv';
      const fileExt = fileName.split('.').pop()?.toLowerCase() || 'csv';
      const fileType = activeData.metadata?.fileType || fileExt;
      const title = reportTitle.trim() || activeReport.title || fileName;

      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          fileName,
          fileType,
          data: activeData,
          insights: activeInsights,
          charts: activeDeep?.recommendedCharts || [],
        }),
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || 'Failed to save report');
      }

      await fetchReports();
      showToast('Report saved to your library');
    } catch (err: any) {
      setError(err.message || 'Error saving report');
    } finally {
      setSaving(false);
    }
  };

  const filteredSavedReports = useMemo(() => {
    if (!reportSearch.trim()) return savedReports;
    const q = reportSearch.toLowerCase();
    return savedReports.filter(
      (r) =>
        r.title?.toLowerCase().includes(q) ||
        r.fileName?.toLowerCase().includes(q)
    );
  }, [savedReports, reportSearch]);

  if (status === 'loading') {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto" />
          <p className="mt-4 text-slate-600 font-medium">Loading DataVision Workspace...</p>
        </div>
      </main>
    );
  }

  if (!session) {
    return null;
  }

  const tabs: { id: ActiveTab; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview & Insights', icon: Sparkles },
    { id: 'charts', label: 'Chart Studio', icon: BarChart3 },
    { id: 'correlations', label: 'Correlations & Drivers', icon: GitBranch },
    { id: 'ask', label: 'Ask Analyst', icon: MessageSquare },
    { id: 'explorer', label: 'Data Explorer', icon: Table2 },
  ];

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/50">
      <Navbar />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8 space-y-8">
        {/* Top Command Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/80 text-blue-700 text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              DataVision Intelligence Engine
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
              Analytics Workspace
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Automated statistical profiling, driver correlations, anomaly detection, and trend forecasting.
            </p>
          </div>

          {activeData && activeReport && (
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="Report title..."
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 w-48"
              />
              <button
                onClick={handleSaveReport}
                disabled={saving}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Report'}
              </button>
              <button
                onClick={() => exportReportAsPDF(activeReport)}
                className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                PDF
              </button>
              <button
                onClick={() => exportReportAsDOCX(activeReport)}
                className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                DOCX
              </button>
              <button
                onClick={() => {
                  setParsedData(null);
                  setInsights(null);
                  setFilterColumn('');
                  setFilterValue('ALL');
                }}
                title="Close dataset"
                className="p-2 bg-white border border-slate-200 text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-50 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Upload + Quick Sample Datasets when no dataset is loaded */}
        {!parsedData && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`bg-white/90 border-2 border-dashed rounded-2xl p-8 sm:p-10 text-center transition-all shadow-soft ${
                dragActive
                  ? 'border-blue-500 bg-blue-50/70 scale-[1.01]'
                  : 'border-slate-300 hover:border-blue-400'
              }`}
            >
              <label className="cursor-pointer flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                  <Upload className="w-7 h-7" />
                </div>
                <p className="text-base font-semibold text-slate-900 mb-1">
                  Drop your spreadsheet or document here, or <span className="text-blue-600">browse files</span>
                </p>
                <p className="text-xs text-slate-500">
                  Supports Excel (.xlsx, .xls), CSV / TSV, PDF, and DOCX (up to 10MB)
                </p>
                <input
                  type="file"
                  className="hidden"
                  accept=".xlsx,.xls,.csv,.tsv,.pdf,.docx"
                  onChange={handleFileUpload}
                  disabled={loading}
                />
              </label>

              {loading && (
                <div className="mt-5 flex items-center justify-center gap-2 text-sm text-blue-600 font-medium">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
                  Running statistical profiling & insight engine...
                </div>
              )}

              {error && (
                <div className="mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
                  {error}
                </div>
              )}
            </div>

            {/* Instant Sample Datasets */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Or explore with a rich sample dataset
                </h2>
                <span className="text-xs text-slate-500">1-click instant analysis</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {SAMPLE_DATASETS.map((sample) => (
                  <button
                    key={sample.id}
                    onClick={() => handleLoadSample(sample)}
                    disabled={loading}
                    className="text-left bg-white/95 hover:bg-white border border-slate-200/80 hover:border-blue-300 rounded-2xl p-5 shadow-soft hover:shadow-soft-lg transition-all group flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
                          <FileSpreadsheet className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {sample.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                        {sample.name}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{sample.description}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-blue-600">
                      <span>Launch Analytics</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Active Analytics Workspace */}
        {activeData && activeInsights && activeDeep && (
          <div className="space-y-6">
            {/* Context + Global Slice Filter Bar */}
            <div className="bg-white/90 border border-slate-200/80 rounded-2xl p-4 shadow-soft flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400" />
                  {activeData.metadata?.fileName || 'Active Dataset'}
                </span>
                <span className="text-xs font-medium text-slate-600">
                  {activeData.rows.length.toLocaleString()}
                  {parsedData && activeData.rows.length !== parsedData.rows.length
                    ? ` / ${parsedData.rows.length.toLocaleString()}`
                    : ''}{' '}
                  rows • {activeData.columns.length} columns
                </span>
                <label className="cursor-pointer text-xs font-semibold text-blue-600 hover:text-blue-700 px-2.5 py-1 rounded-lg bg-blue-50">
                  + Upload Another
                  <input
                    type="file"
                    className="hidden"
                    accept=".xlsx,.xls,.csv,.tsv,.pdf,.docx"
                    onChange={handleFileUpload}
                  />
                </label>
              </div>

              {filterableColumns.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <Filter className="w-3.5 h-3.5 text-blue-600" />
                    Slice by:
                  </div>
                  <select
                    value={filterColumn}
                    onChange={(e) => {
                      setFilterColumn(e.target.value);
                      setFilterValue('ALL');
                    }}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 outline-none"
                  >
                    <option value="">All Records (No Filter)</option>
                    {filterableColumns.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  {filterColumn && (
                    <select
                      value={filterValue}
                      onChange={(e) => setFilterValue(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-blue-50 border border-blue-200 rounded-lg text-blue-800 font-medium outline-none"
                    >
                      <option value="ALL">All Values</option>
                      {filterOptions.map((val) => (
                        <option key={val} value={val}>
                          {val}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
                {error}
              </div>
            )}

            {/* Dynamic KPI Strip */}
            <KpiCardsStrip kpis={activeDeep.kpis} />

            {/* Workspace Navigation Tabs */}
            <div className="flex overflow-x-auto gap-2 pb-1">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all flex items-center gap-2 ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white/80 text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200/80'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Active Tab View */}
            {activeTab === 'overview' && (
              <InsightsOverviewTab
                key={`ov-${activeData.metadata?.fileName || 'data'}`}
                data={activeData}
                insights={activeInsights}
                deep={activeDeep}
                onInspectCorrelation={(colA, colB) => {
                  setCorrelationPair({ colA, colB });
                  setActiveTab('correlations');
                }}
                onInspectAnomaliesInTable={() => setActiveTab('explorer')}
              />
            )}

            {activeTab === 'charts' && (
              <ChartStudioTab
                key={`cs-${activeData.metadata?.fileName || 'data'}`}
                data={activeData}
                deep={activeDeep}
              />
            )}

            {activeTab === 'correlations' && (
              <CorrelationsTab
                key={`cr-${activeData.metadata?.fileName || 'data'}`}
                data={activeData}
                deep={activeDeep}
                initialPair={correlationPair}
              />
            )}

            {activeTab === 'ask' && (
              <AskAnalystTab
                key={`qa-${activeData.metadata?.fileName || 'data'}`}
                data={activeData}
                deep={activeDeep}
              />
            )}

            {activeTab === 'explorer' && (
              <DataExplorerTab
                key={`de-${activeData.metadata?.fileName || 'data'}`}
                data={activeData}
                deep={activeDeep}
              />
            )}
          </div>
        )}

        {/* Saved Reports Library */}
        <section className="bg-white/90 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Saved Reports Library</h2>
              <p className="text-xs text-slate-500">
                Re-open saved analyses in the interactive workspace or view executive report snapshots
              </p>
            </div>
            {savedReports.length > 0 && (
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Filter saved reports..."
                className="px-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
          </div>

          {filteredSavedReports.length === 0 ? (
            <p className="text-sm text-slate-500">
              {savedReports.length === 0
                ? 'No saved reports yet. Load a sample dataset or upload a file and click "Save Report".'
                : 'No saved reports match your search.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSavedReports.map((rep) => (
                <div
                  key={rep._id}
                  className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-xl hover:border-blue-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="font-semibold text-slate-900 line-clamp-1">{rep.title}</h3>
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 shrink-0">
                        {rep.fileType || 'csv'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mb-2">
                      {rep.data?.metadata?.rowCount ?? rep.data?.rows?.length ?? 0} rows •{' '}
                      {new Date(rep.createdAt).toLocaleDateString()}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-2 mb-4">
                      {rep.insights?.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200/70">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleLoadSavedReport(rep)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Explore
                      </button>
                      <button
                        onClick={() => router.push(`/dashboard/reports/${rep._id}`)}
                        className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                      >
                        Snapshot
                      </button>
                    </div>
                    <button
                      onClick={() => handleDeleteSavedReport(rep._id)}
                      title="Delete report"
                      className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Footer />
    </main>
  );
}
