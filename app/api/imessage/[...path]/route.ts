import { NextRequest, NextResponse } from 'next/server';

const BRIDGE_SERVER_URL = process.env.IMESSAGE_BRIDGE_URL || 'http://localhost:8765';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> | { path: string[] } }
) {
  const resolvedParams = await Promise.resolve(params);
  const path = Array.isArray(resolvedParams.path) 
    ? resolvedParams.path.join('/') 
    : resolvedParams.path;
  const url = `${BRIDGE_SERVER_URL}/${path}${request.nextUrl.search}`;

  try {
    console.log(`[Bridge Proxy] GET ${url}`);
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      // Add timeout
      signal: AbortSignal.timeout(10000), // 10 second timeout
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      console.error(`[Bridge Proxy] Error ${response.status}:`, errorText);
      return NextResponse.json(
        { error: `Bridge server returned ${response.status}: ${errorText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('[Bridge Proxy] Connection error:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { 
        error: `Failed to connect to bridge server at ${url}`,
        details: errorMessage,
        hint: 'Make sure the bridge server is running on your 2nd computer and ngrok is active'
      },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> | { path: string[] } }
) {
  const resolvedParams = await Promise.resolve(params);
  const path = Array.isArray(resolvedParams.path) 
    ? resolvedParams.path.join('/') 
    : resolvedParams.path;
  const url = `${BRIDGE_SERVER_URL}/${path}`;

  try {
    const body = await request.json();
    console.log(`[Bridge Proxy] POST ${url}`, body);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      // Add timeout
      signal: AbortSignal.timeout(10000), // 10 second timeout
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      console.error(`[Bridge Proxy] Error ${response.status}:`, errorText);
      return NextResponse.json(
        { error: `Bridge server returned ${response.status}: ${errorText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('[Bridge Proxy] Connection error:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { 
        error: `Failed to connect to bridge server at ${url}`,
        details: errorMessage,
        hint: 'Make sure the bridge server is running on your 2nd computer and ngrok is active'
      },
      { status: 500 }
    );
  }
}

