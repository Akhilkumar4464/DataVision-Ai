'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { exportReportAsPDF, exportReportAsDOCX } from '@/lib/utils/export';
import { generateReport } from '@/lib/utils/reportGenerator';
import { analyzeDataset } from '@/lib/utils/analyticsEngine';
import KpiCardsStrip from '@/components/dashboard/KpiCardsStrip';
import ForecastChart from '@/components/charts/ForecastChart';
import ParetoChart from '@/components/charts/ParetoChart';
import { Download, ArrowLeft, Trash2 } from 'lucide-react';

export default function ReportDetailPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const params = useParams();
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = useCallback(async () => {
    try {
      const response = await fetch(`/api/reports/${params.id}`);
      if (response.ok) {
        const data = await response.json();
        setReport(data);
      } else {
        setError('Report not found');
      }
    } catch {
      setError('Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    if (session && params.id) {
      fetchReport();
    }
  }, [session, params.id, fetchReport]);

  const deepInsights = useMemo(() => {
    if (!report) return null;
    if (report.insights?.deepInsights) return report.insights.deepInsights;
    if (report.data?.columns && report.data?.rows) {
      return analyzeDataset(report.data);
    }
    return null;
  }, [report]);

  const reportContent = useMemo(() => {
    if (!report) return null;
    const base = generateReport(
      report.title,
      report.data || { columns: [], rows: [], metadata: { fileName: report.fileName, fileType: report.fileType, rowCount: 0, columnCount: 0 } },
      { ...report.insights, deepInsights: deepInsights || undefined },
      report.charts
    );
    return { ...base, generatedAt: new Date(report.createdAt) };
  }, [report, deepInsights]);

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this report?')) return;

    try {
      const response = await fetch(`/api/reports/${params.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        router.push('/dashboard');
      } else {
        alert('Failed to delete report');
      }
    } catch {
      alert('Error deleting report');
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto" />
          <p className="mt-4 text-slate-600">Loading report...</p>
        </div>
      </main>
    );
  }

  if (error || !report || !reportContent) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/50">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-20 text-center">
          <h1 className="text-3xl font-bold text-slate-900 mb-4">Report Not Found</h1>
          <p className="text-slate-600 mb-8">{error || 'The report you are looking for does not exist.'}</p>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
        <Footer />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/50">
      <Navbar />

      <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <button
          onClick={() => router.push('/dashboard')}
          className="flex items-center text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </button>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/95 border border-slate-200/80 p-6 sm:p-8 rounded-2xl shadow-soft-lg"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-1">{report.title}</h1>
              <p className="text-sm text-slate-500">
                {report.fileName} • Created {new Date(report.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => exportReportAsPDF(reportContent)}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors flex items-center"
              >
                <Download className="w-4 h-4 mr-2" />
                PDF
              </button>
              <button
                onClick={() => exportReportAsDOCX(reportContent)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center"
              >
                <Download className="w-4 h-4 mr-2" />
                DOCX
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 bg-rose-50 text-rose-700 text-sm font-medium rounded-xl hover:bg-rose-100 transition-colors flex items-center"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </button>
            </div>
          </div>

          {deepInsights?.kpis && <KpiCardsStrip kpis={deepInsights.kpis} />}

          {(deepInsights?.forecasts?.[0] || deepInsights?.segments?.[0]) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              {deepInsights?.forecasts?.[0] && (
                <div className="p-4 bg-slate-50/70 border border-slate-200/70 rounded-xl">
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">
                    {deepInsights.forecasts[0].metric.replace(/_/g, ' ')} Trajectory & Forecast
                  </h3>
                  <ForecastChart
                    points={deepInsights.forecasts[0].points}
                    metricName={deepInsights.forecasts[0].metric}
                    height={260}
                  />
                </div>
              )}
              {deepInsights?.segments?.[0] && (
                <div className="p-4 bg-slate-50/70 border border-slate-200/70 rounded-xl">
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">
                    {deepInsights.segments[0].metric.replace(/_/g, ' ')} by {deepInsights.segments[0].dimension}
                  </h3>
                  <ParetoChart
                    items={deepInsights.segments[0].items}
                    metricName={deepInsights.segments[0].metric}
                    height={260}
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            {reportContent.sections.map((section, idx) => (
              <div key={idx} className="p-5 bg-slate-50/80 border border-slate-200/60 rounded-xl">
                <h2 className="text-base font-semibold text-slate-900 mb-2">{section.heading}</h2>
                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{section.content}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <Footer />
    </main>
  );
}
