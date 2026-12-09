const MAX_BODY_BYTES = 16384;

export async function handleComplianceAiPost(
  request,
  {
    getAccessToken,
    env = process.env,
    fetchImpl = fetch,
    requestOrigin,
  },
) {
  const expectedOrigin = env.PUBLIC_WEB_URL
    ? new URL(env.PUBLIC_WEB_URL).origin
    : requestOrigin || new URL(request.url).origin;

  if (request.headers.get('origin') !== expectedOrigin) {
    return { status: 403, body: { error: 'Origine refusée.' } };
  }

  const token = await getAccessToken();
  const localDevelopment =
    env.NODE_ENV === 'development' && env.DEV_AUTH_ENABLED === 'true';
  if (!token && !localDevelopment) {
    return { status: 401, body: { error: 'Connexion requise.' } };
  }

  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return { status: 415, body: { error: 'Contenu JSON requis.' } };
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > MAX_BODY_BYTES) {
    return { status: 413, body: { error: 'Requête trop volumineuse.' } };
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { error: 'Corps JSON invalide.' } };
  }

  const question = String(body?.question || '').trim();
  const jurisdiction = String(body?.jurisdiction || 'CI').trim().slice(0, 32);
  if (!question || question.length > 2000) {
    return { status: 400, body: { error: 'Question invalide ou trop longue (max 2 000 caractères).' } };
  }

  const gatewayKey = env.AI_GATEWAY_API_KEY || env.OPENAI_API_KEY;
  if (!gatewayKey) {
    return {
      status: 503,
      body: {
        error:
          'Le service d’analyse IA n’est pas configuré sur cet environnement. Aucune réponse réglementaire non vérifiée n’a été générée.',
      },
    };
  }

  try {
    const endpoint = env.AI_GATEWAY_API_KEY
      ? 'https://ai-gateway.vercel.sh/v1/chat/completions'
      : 'https://api.openai.com/v1/chat/completions';
    const model = env.AI_GATEWAY_API_KEY ? 'openai/gpt-4o-mini' : 'gpt-4o-mini';

    const aiRes = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${gatewayKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content:
              'Tu es un assistant d’aide à la conformité QHSE. Réponds en français clair et concis. Rappelle explicitement que toute réponse IA est une aide à la décision non vérifiée juridiquement qui doit être contrôlée par un responsable habilité sur les textes officiels. N’invente jamais de numéro de loi ou de décret.',
          },
          {
            role: 'user',
            content: `Juridiction : ${jurisdiction}\nSecteurs : ${(Array.isArray(body?.sectors) ? body.sectors : []).slice(0, 10).join(', ') || 'Général'}\nQuestion : ${question}`,
          },
        ],
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });

    if (!aiRes.ok) {
      return { status: 502, body: { error: 'Le fournisseur IA est temporairement indisponible.' } };
    }

    const data = await aiRes.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return { status: 502, body: { error: 'Réponse IA vide.' } };
    }

    return {
      status: 200,
      body: {
        answer: content,
        verified: false,
        citations: [],
        disclaimer:
          'Aide à la décision générée par IA — non vérifiée juridiquement. Contrôlez les textes officiels avant toute décision.',
        engine: env.AI_GATEWAY_API_KEY ? 'Vercel AI Gateway' : 'OpenAI API',
      },
    };
  } catch {
    return { status: 503, body: { error: 'Impossible de joindre le service IA.' } };
  }
}
