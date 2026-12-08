import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown): { status: number; code: string; error: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const low = msg.toLowerCase();
  if (low.includes('429') || low.includes('resource_exhausted') || low.includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_OR_BILLING',
      error:
        'Quota or billing limit reached for the connected Gemini key. Select a billing-enabled key in Settings > Secrets to use your personal credits.',
    };
  }
  if (low.includes('403') || low.includes('permission_denied') || low.includes('api_key')) {
    return {
      status: 403,
      code: 'INVALID_OR_MISSING_KEY',
      error:
        'The connected Gemini API key could not be verified. Check or select your personal API key in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    error: `October AI could not complete this request right now (${msg.slice(0, 140)}).`,
  };
}

const ALLOWED_PINTEREST_HOSTS = [
  'pinterest.com',
  'www.pinterest.com',
  'in.pinterest.com',
  'uk.pinterest.com',
  'ca.pinterest.com',
  'au.pinterest.com',
  'de.pinterest.com',
  'fr.pinterest.com',
  'jp.pinterest.com',
  'pin.it',
  'i.pinimg.com',
];

function isAllowedPinterestHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    ALLOWED_PINTEREST_HOSTS.includes(lower) ||
    lower.endsWith('.pinterest.com') ||
    lower.endsWith('.pinimg.com')
  );
}

function extractMetaTag(html: string, propertyName: string): string {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${propertyName}["'][^>]+content=["']([^"']+)["']`,
      'i'
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${propertyName}["']`,
      'i'
    ),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) {
      return m[1]
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
    }
  }
  return '';
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/pinterest/resolve', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ ok: false, error: 'Missing Pinterest URL' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid URL format' });
      return;
    }

    if (!['http:', 'https:'].includes(parsed.protocol) || !isAllowedPinterestHost(parsed.hostname)) {
      res.status(400).json({
        ok: false,
        error: 'Please enter a valid pinterest.com, pin.it, or i.pinimg.com URL.',
      });
      return;
    }

    if (parsed.hostname.toLowerCase().endsWith('pinimg.com')) {
      res.json({
        ok: true,
        title: 'Pinterest Visual Pin',
        description: 'Direct Pinterest image reference',
        imageUrl: parsed.toString(),
        sourceUrl: parsed.toString(),
        pinId: null,
      });
      return;
    }

    try {
      const pageRes = await fetch(parsed.toString(), {
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/json',
        },
        signal: AbortSignal.timeout(7500),
      });

      const finalUrl = pageRes.url || parsed.toString();
      let finalHost = parsed.hostname;
      try {
        finalHost = new URL(finalUrl).hostname;
      } catch {
        // ignore
      }
      if (!isAllowedPinterestHost(finalHost)) {
        res.status(400).json({ ok: false, error: 'Resolved URL is not a Pinterest domain.' });
        return;
      }

      const pinMatch = finalUrl.match(/\/pin\/(?:[^/]+--)?(\d+)/);
      const pinId = pinMatch?.[1] || null;
      const html = await pageRes.text();

      let title = extractMetaTag(html, 'og:title') || extractMetaTag(html, 'twitter:title');
      let description =
        extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
      let imageUrl = extractMetaTag(html, 'og:image') || extractMetaTag(html, 'twitter:image');

      // Try Pinterest oEmbed JSON as enrichment / backup
      if (!imageUrl || !title) {
        try {
          const oembedRes = await fetch(
            `https://www.pinterest.com/oembed.json?url=${encodeURIComponent(finalUrl)}`,
            { signal: AbortSignal.timeout(5000) }
          );
          if (oembedRes.ok) {
            const data = (await oembedRes.json()) as {
              title?: string;
              thumbnail_url?: string;
              author_name?: string;
            };
            if (!title && data.title) title = data.title;
            if (!imageUrl && data.thumbnail_url) imageUrl = data.thumbnail_url;
            if (!description && data.author_name) description = `Pinned by ${data.author_name}`;
          }
        } catch {
          // Non-fatal fallback
        }
      }

      res.json({
        ok: true,
        title: title || (pinId ? `Pinterest Pin #${pinId}` : 'Pinterest Board Pin'),
        description: description || finalUrl,
        imageUrl: imageUrl || '',
        sourceUrl: finalUrl,
        pinId,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Could not reach Pinterest right now. You can still attach a cover or image URL manually.',
      });
    }
  });

  // October AI: Thinking & Workspace Navigation Companion (strictly never writes prose for the user)
  app.post('/api/october-ai/think', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        ok: false,
        code: 'MISSING_KEY',
        error:
          'Connect your personal Gemini API key in Settings > Secrets (or AI Studio key selector) so October AI runs on your own credits.',
      });
      return;
    }

    const body = req.body as {
      prompt?: unknown;
      mode?: unknown;
      workspaceIndex?: unknown;
      activeContext?: unknown;
    };

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 4000) : '';
    if (!prompt) {
      res.status(400).json({ ok: false, error: 'Please ask a question or describe what you are trying to organize.' });
      return;
    }

    const mode =
      body.mode === 'find' || body.mode === 'ask' || body.mode === 'structure'
        ? body.mode
        : 'structure';

    const rawIndex = Array.isArray(body.workspaceIndex) ? body.workspaceIndex.slice(0, 80) : [];
    const compactIndex = rawIndex.map((item) => {
      const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return {
        kind: typeof rec.kind === 'string' ? rec.kind.slice(0, 20) : 'doc',
        id: typeof rec.id === 'string' ? rec.id.slice(0, 100) : '',
        title: typeof rec.title === 'string' ? rec.title.slice(0, 120) : '',
        subtitle: typeof rec.subtitle === 'string' ? rec.subtitle.slice(0, 120) : '',
        snippet: typeof rec.snippet === 'string' ? rec.snippet.slice(0, 220) : '',
      };
    });

    const activeCtx =
      body.activeContext && typeof body.activeContext === 'object'
        ? (body.activeContext as Record<string, unknown>)
        : {};

    const systemInstruction = `You are October AI, an anti-ghostwriting creative companion inside October.
STRICT BOUNDARIES (NEVER VIOLATE):
1. NEVER write story prose, scenes, paragraphs, dialogue lines, poems, character backstories, or copy-pasteable manuscript sentences for the user.
2. If the user asks you to write, draft, continue, or rewrite prose/dialogue/chapters, gently decline to ghostwrite, remind them that October protects their own voice, and immediately help them instead with structural beats, outline scaffolding (high-level placeholders, never prose), and clarifying questions.
3. Help structure messy thoughts into clean numbered thinking beats, surface story gaps or character logic questions, answer craft/research questions, and tell the user exactly where to find things across their October workspace (Notebook documents, Story Cards, Moodboard pins, Flipbook, Indie Studio) using workspaceIndex.
4. Only cite item IDs in workspaceMatches that actually exist in the provided workspaceIndex.`;

    const fullUserPrompt = JSON.stringify({
      mode,
      activeTab: typeof activeCtx.activeTab === 'string' ? activeCtx.activeTab : 'notebook',
      activeDocTitle: typeof activeCtx.activeDocTitle === 'string' ? activeCtx.activeDocTitle : '',
      userRequest: prompt,
      workspaceIndex: compactIndex,
    });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: fullUserPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Concise, grounded response that helps structure thinking, answer a question, or locate items without ever writing story prose.',
              },
              refusedProse: {
                type: Type.BOOLEAN,
                description: 'True if the user asked to ghostwrite prose and we pivoted to structure/questions instead.',
              },
              structureSteps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                  },
                },
              },
              guidingQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              workspaceMatches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kind: { type: Type.STRING },
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                },
              },
              suggestedImagePrompt: {
                type: Type.STRING,
                description: 'Optional visual art prompt the writer could feed to October AI Image Studio if visuals would help.',
              },
            },
            required: ['reply', 'refusedProse', 'structureSteps', 'guidingQuestions', 'workspaceMatches'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      res.json({
        ok: true,
        reply: typeof parsed.reply === 'string' ? parsed.reply : '',
        refusedProse: Boolean(parsed.refusedProse),
        structureSteps: Array.isArray(parsed.structureSteps) ? parsed.structureSteps.slice(0, 8) : [],
        guidingQuestions: Array.isArray(parsed.guidingQuestions) ? parsed.guidingQuestions.slice(0, 6) : [],
        workspaceMatches: Array.isArray(parsed.workspaceMatches) ? parsed.workspaceMatches.slice(0, 8) : [],
        suggestedImagePrompt:
          typeof parsed.suggestedImagePrompt === 'string' ? parsed.suggestedImagePrompt : '',
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        ok: false,
        code: classified.code,
        error: classified.error,
      });
    }
  });

  // October AI: Book Cover, Story Card & Moodboard Visual Art Generator
  app.post('/api/october-ai/image', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        ok: false,
        code: 'MISSING_KEY',
        error:
          'Connect your personal Gemini API key in Settings > Secrets (or AI Studio key selector) so image generation uses your own credits.',
      });
      return;
    }

    const body = req.body as {
      prompt?: unknown;
      target?: unknown;
      styleHint?: unknown;
    };

    const userPrompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1500) : '';
    if (!userPrompt) {
      res.status(400).json({ ok: false, error: 'Describe the artwork or book cover visual you want to generate.' });
      return;
    }

    const target =
      body.target === 'book-cover' || body.target === 'story-card' || body.target === 'moodboard'
        ? body.target
        : 'story-card';

    const styleRecipes: Record<string, string> = {
      'woodcut-tarot':
        'Vintage engraved woodcut illustration with textured indigo and warm ochre ink print texture, classic tarot storybook card aesthetic, no readable gibberish text.',
      'celestial-portrait':
        'Hand-painted editorial character illustration on muted sage-teal archival background, delicate golden celestial linework and warm studio lighting, crisp outlines.',
      'minimal-editorial':
        'Minimalist matte editorial gouache spot illustration isolated cleanly on warm cream paper background, plenty of negative space, crisp hand-crafted indie book print look, no text.',
      'torn-noir':
        'Atmospheric monochrome 35mm motion-blur editorial photograph, dramatic film grain and subtle window shadows, literary book cover art aesthetic, no text.',
      natural:
        'Atmospheric literary illustration with rich organic paper texture, nuanced lighting, and timeless indie press aesthetic, no embedded text.',
    };

    const styleKey = typeof body.styleHint === 'string' && body.styleHint in styleRecipes ? body.styleHint : 'natural';
    const aspectRatio = target === 'moodboard' ? '4:3' : '3:4';
    const composedPrompt = `${userPrompt}. Style: ${styleRecipes[styleKey]}`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [{ text: composedPrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio,
          },
        },
      });

      let imageDataUrl = '';
      let note = '';
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data && !imageDataUrl) {
          const mime = part.inlineData.mimeType || 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          note += part.text;
        }
      }

      if (!imageDataUrl) {
        res.status(502).json({
          ok: false,
          code: 'NO_IMAGE_RETURNED',
          error: 'No image was returned for that prompt. Try adjusting the visual description.',
        });
        return;
      }

      res.json({
        ok: true,
        imageDataUrl,
        note: note.trim(),
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        ok: false,
        code: classified.code,
        error: classified.error,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`October server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
