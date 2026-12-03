import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { ParsedData } from '@/lib/utils/dataParser';
import { generateInsights, Insights } from '@/lib/utils/insights';
import { DeepInsights, formatMetricValue } from '@/lib/utils/analyticsEngine';

interface InsightsRequest {
  data: ParsedData;
}

export async function POST(request: NextRequest) {
  let requestData: ParsedData | null = null;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: InsightsRequest = await request.json();
    const { data } = body;
    requestData = data;

    if (!data || !data.columns || !data.rows) {
      return NextResponse.json({ error: 'Invalid data format' }, { status: 400 });
    }

    // Compute exact statistical & analytical insights first
    const baselineInsights = generateInsights(data);
    const openaiApiKey = process.env.OPENAI_API_KEY;

    if (!openaiApiKey || !baselineInsights.deepInsights) {
      return NextResponse.json(baselineInsights);
    }

    const dataSummary = prepareRichStatisticalDigest(data, baselineInsights.deepInsights);

    try {
      const aiNarrative = await generateAIInsights(dataSummary, openaiApiKey);
      const merged: Insights = {
        summary: aiNarrative.summary || baselineInsights.summary,
        trends: aiNarrative.trends?.length ? aiNarrative.trends : baselineInsights.trends,
        anomalies: aiNarrative.anomalies?.length ? aiNarrative.anomalies : baselineInsights.anomalies,
        recommendations: aiNarrative.recommendations?.length
          ? aiNarrative.recommendations
          : baselineInsights.recommendations,
        deepInsights: baselineInsights.deepInsights,
      };
      return NextResponse.json(merged);
    } catch (aiError: any) {
      console.warn('OpenAI enrichment skipped, using quantitative engine:', aiError.message);
      return NextResponse.json(baselineInsights);
    }
  } catch (error: any) {
    console.error('Error generating insights:', error);

    if (requestData) {
      try {
        return NextResponse.json(generateInsights(requestData));
      } catch (fallbackError) {
        console.error('Fallback insights generation failed:', fallbackError);
      }
    }

    return NextResponse.json({ error: 'Failed to generate insights' }, { status: 500 });
  }
}

function prepareRichStatisticalDigest(data: ParsedData, deep: DeepInsights): string {
  const lines: string[] = [];
  lines.push(`File: ${data.metadata?.fileName || 'Unknown'}`);
  lines.push(`Shape: ${data.rows.length} rows × ${data.columns.length} columns`);
  lines.push(`Data Health Score: ${deep.dataHealth.score}/100 (Completeness: ${deep.dataHealth.completenessPct}%, Duplicates: ${deep.dataHealth.duplicateRows})`);
  lines.push('');

  if (deep.kpis.length > 0) {
    lines.push('KPI Metrics:');
    deep.kpis.forEach((k) => {
      lines.push(
        `- ${k.label}: Total=${formatMetricValue(k.total, k.type)}, Mean=${formatMetricValue(k.mean, k.type)}, Median=${formatMetricValue(k.median, k.type)}, Growth=${k.growthPct.toFixed(1)}%, R2=${k.rSquared}`
      );
    });
    lines.push('');
  }

  if (deep.correlations.length > 0) {
    lines.push('Key Correlations:');
    deep.correlations.slice(0, 5).forEach((c) => {
      lines.push(`- ${c.interpretation}`);
    });
    lines.push('');
  }

  if (deep.segments.length > 0) {
    lines.push('Segment Breakdown:');
    deep.segments.forEach((s) => {
      lines.push(
        `- ${s.metric} by ${s.dimension}: Top="${s.topSegment.name}" (${s.topSegment.sharePct.toFixed(1)}%), Bottom="${s.bottomSegment.name}" (${s.bottomSegment.sharePct.toFixed(1)}%), Pareto=${s.paretoCount} segments drive ${s.paretoSharePct}%`
      );
    });
    lines.push('');
  }

  if (deep.anomaliesDetailed.length > 0) {
    lines.push('Top Anomalies:');
    deep.anomaliesDetailed.slice(0, 5).forEach((a) => {
      lines.push(`- ${a.description}`);
    });
    lines.push('');
  }

  lines.push('Sample Rows (first 8):');
  lines.push(data.columns.join(' | '));
  data.rows.slice(0, 8).forEach((r) => lines.push(r.join(' | ')));

  return lines.join('\n');
}

async function generateAIInsights(dataSummary: string, apiKey: string) {
  const prompt = `You are a principal business & data analyst. Using the verified statistical digest below, produce executive-level insights in strict JSON:
{
  "summary": "2-3 crisp executive sentences citing exact totals, growth rates, and key drivers.",
  "trends": ["3-5 specific quantified trend findings"],
  "anomalies": ["1-5 specific outlier findings with row context"],
  "recommendations": ["3-5 concrete, impact-oriented business actions tied to the numbers"]
}

Statistical Digest:
${dataSummary}

Respond ONLY with valid JSON, no markdown.`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a principal data analyst. Respond strictly with valid JSON.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
      max_tokens: 1000,
    }),
  });

  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`OpenAI API error: ${response.status} - ${errorData}`);
  }

  const result = await response.json();
  const content = result.choices[0]?.message?.content;
  if (!content) throw new Error('No content in OpenAI response');

  let jsonContent = content.trim();
  if (jsonContent.startsWith('```json')) {
    jsonContent = jsonContent.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  } else if (jsonContent.startsWith('```')) {
    jsonContent = jsonContent.replace(/```\n?/g, '').trim();
  }

  const parsed = JSON.parse(jsonContent);
  if (
    !parsed.summary ||
    !Array.isArray(parsed.trends) ||
    !Array.isArray(parsed.anomalies) ||
    !Array.isArray(parsed.recommendations)
  ) {
    throw new Error('Invalid insights structure from AI');
  }

  return parsed;
}
