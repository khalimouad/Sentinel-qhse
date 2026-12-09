import { NextRequest, NextResponse } from 'next/server';
import { accessToken } from '../../../../lib/session';
import { handleComplianceAiPost } from '../../../../lib/compliance-ai-handler.mjs';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const result = await handleComplianceAiPost(request, {
    getAccessToken: () => accessToken(),
    requestOrigin: request.nextUrl.origin,
  });
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}
