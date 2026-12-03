'use client';

import { useState } from 'react';
import { Send, Sparkles, MessageSquare } from 'lucide-react';
import { ParsedData } from '@/lib/utils/dataParser';
import { DeepInsights } from '@/lib/utils/analyticsEngine';
import { answerDataQuestion, QueryAnswer } from '@/lib/utils/dataQueryEngine';

interface AskAnalystTabProps {
  data: ParsedData;
  deep: DeepInsights;
}

interface Message {
  role: 'user' | 'assistant';
  text: string;
  result?: QueryAnswer;
}

export default function AskAnalystTab({ data, deep }: AskAnalystTabProps) {
  const starterQuestions = [
    `What drives ${deep.primaryMetricColumn.replace(/_/g, ' ')}?`,
    deep.segments[0]
      ? `Break down ${deep.segments[0].metric.replace(/_/g, ' ')} by ${deep.segments[0].dimension}`
      : `Show summary stats for ${deep.primaryMetricColumn.replace(/_/g, ' ')}`,
    'Which rows have anomalies or outliers?',
    `Forecast ${deep.primaryMetricColumn.replace(/_/g, ' ')} for upcoming periods`,
    'How healthy and complete is this dataset?',
  ];

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: `Ready to analyze ${data.metadata?.fileName || 'your dataset'} (${data.rows.length} rows × ${data.columns.length} columns). Ask a question below or pick a quick prompt.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);

  const handleAsk = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || asking) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setAsking(true);

    try {
      const response = await fetch('/api/insights/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, data }),
      });

      if (response.ok) {
        const resData: QueryAnswer = await response.json();
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: resData.answer, result: resData },
        ]);
      } else {
        const fallback = answerDataQuestion(q, data, deep);
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: fallback.answer, result: fallback },
        ]);
      }
    } catch {
      const fallback = answerDataQuestion(q, data, deep);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: fallback.answer, result: fallback },
      ]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare className="w-5 h-5 text-blue-600" />
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Ask DataVision Analyst</h3>
          <p className="text-xs text-slate-500">
            Query drivers, segment breakdowns, anomalies, forecasts, or column stats in plain English
          </p>
        </div>
      </div>

      {/* Starter prompt pills */}
      <div className="flex flex-wrap gap-2 mb-5">
        {starterQuestions.map((sq, i) => (
          <button
            key={i}
            onClick={() => handleAsk(sq)}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 rounded-full transition-colors flex items-center gap-1.5"
          >
            <Sparkles className="w-3 h-3 text-blue-500" />
            {sq}
          </button>
        ))}
      </div>

      {/* Thread */}
      <div className="space-y-4 max-h-[460px] overflow-y-auto mb-5 pr-1">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-3xl rounded-2xl px-4 py-3 text-sm ${
                m.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-50 border border-slate-200/80 text-slate-800'
              }`}
            >
              <p className="leading-relaxed">{m.text}</p>

              {m.result?.highlights && m.result.highlights.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                  {m.result.highlights.map((h, i) => (
                    <div key={i} className="bg-white border border-slate-200 rounded-xl p-2.5">
                      <div className="text-[11px] text-slate-500">{h.label}</div>
                      <div className="text-sm font-bold text-slate-900">{h.value}</div>
                    </div>
                  ))}
                </div>
              )}

              {m.result?.table && (
                <div className="mt-3 overflow-x-auto bg-white border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-600">
                      <tr>
                        {m.result.table.columns.map((c) => (
                          <th key={c} className="px-3 py-2 font-semibold whitespace-nowrap">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {m.result.table.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 text-slate-800 whitespace-nowrap">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ))}
        {asking && (
          <div className="text-xs text-slate-500 italic">Computing answer from dataset...</div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(input);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g. 'What drives Profit?' or 'Top Segment by MRR'..."
          className="flex-1 px-4 py-2.5 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={!input.trim() || asking}
          className="px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
        >
          <Send className="w-4 h-4" />
          Ask
        </button>
      </form>
    </div>
  );
}
