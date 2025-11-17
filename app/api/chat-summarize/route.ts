import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { NextRequest } from 'next/server';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

export async function POST(req: NextRequest) {
  if (!OPENAI_API_KEY) {
    return new Response(
      JSON.stringify({ error: 'OPENAI_API_KEY not configured' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let text = '';
  try {
    const body = await req.json();
    text = body.text || '';
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid request body' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  if (!text || typeof text !== 'string') {
    return new Response(
      JSON.stringify({ error: 'Text is required' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const openai = createOpenAI({
      apiKey: OPENAI_API_KEY,
    });

    const result = await generateText({
      model: openai('gpt-4o-mini'),
      prompt: `Summarize the following in exactly 30 characters or less (including spaces). Return only the summary in all lowercase with no period at the end:\n\n${text}`,
    });

    let summary = result.text.trim().toLowerCase();
    // Remove trailing period if present
    if (summary.endsWith('.')) {
      summary = summary.slice(0, -1);
    }
    const truncated = summary.length > 30 ? summary.substring(0, 27).trim() + '...' : summary;

    return new Response(
      JSON.stringify({ summary: truncated }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Summarization error:', error);
    // Fallback to truncation
    let truncated = text.length > 30 ? text.substring(0, 27).trim() + '...' : text;
    truncated = truncated.toLowerCase();
    // Remove trailing period if present
    if (truncated.endsWith('.')) {
      truncated = truncated.slice(0, -1);
    }
    return new Response(
      JSON.stringify({ summary: truncated }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

