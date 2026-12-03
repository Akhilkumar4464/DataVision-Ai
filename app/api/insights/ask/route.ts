import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { ParsedData } from '@/lib/utils/dataParser';
import { analyzeDataset } from '@/lib/utils/analyticsEngine';
import { answerDataQuestion } from '@/lib/utils/dataQueryEngine';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { question, data } = (await request.json()) as {
      question: string;
      data: ParsedData;
    };

    if (!question || !data?.columns || !data?.rows) {
      return NextResponse.json({ error: 'Missing question or dataset' }, { status: 400 });
    }

    const deep = analyzeDataset(data);
    const localAnswer = answerDataQuestion(question, data, deep);

    const openaiApiKey = process.env.OPENAI_API_KEY;
    if (!openaiApiKey) {
      return NextResponse.json(localAnswer);
    }

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are a concise, quantitative data analyst. Refine or answer the user question in 2-4 crisp sentences grounded strictly in the computed numbers.',
            },
            {
              role: 'user',
              content: `Question: ${question}\n\nComputed Analysis:\n${JSON.stringify(localAnswer)}\n\nExecutive Headline: ${deep.executiveHeadline}`,
            },
          ],
          temperature: 0.3,
          max_tokens: 300,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        const aiText = result.choices?.[0]?.message?.content?.trim();
        if (aiText) {
          return NextResponse.json({ ...localAnswer, answer: aiText });
        }
      }
    } catch {
      // Fall back silently to deterministic local answer
    }

    return NextResponse.json(localAnswer);
  } catch (error: any) {
    console.error('Error answering question:', error);
    return NextResponse.json({ error: 'Failed to answer question' }, { status: 500 });
  }
}
