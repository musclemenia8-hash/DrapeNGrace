import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const UPLOADS_DIR = path.resolve(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_IMAGE_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/avif': '.avif',
};

const ALLOWED_VIDEO_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50mb' }));

  // Serve admin-uploaded media assets
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  // WESTRO payment gateway configuration status (never exposes secrets)
  app.get('/api/payments/status', (_req: Request, res: Response) => {
    const westroReady = Boolean(process.env.WESTRO_MERCHANT_ID && process.env.WESTRO_API_KEY);
    res.json({
      provider: 'WESTRO',
      westroReady,
      liveGatewayEnabled: westroReady,
      codAllowed: false,
      policy: 'PREPAID_ONLY',
    });
  });

  // WESTRO prepaid payment initiation (returns honest configuration notice when credentials are absent)
  app.post('/api/payments/create-order', (req: Request, res: Response) => {
    const { amount, orderNumber, method } = req.body ?? {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0 || numAmount > 5000000) {
      res.status(400).json({ error: 'Invalid order amount.' });
      return;
    }
    if (method === 'cod' || method === 'cash_on_delivery') {
      res.status(400).json({ error: 'Cash on Delivery is not available. Prepaid orders via WESTRO only.' });
      return;
    }
    if (method && method !== 'prepaid_westro') {
      res.status(400).json({ error: 'Only WESTRO prepaid payment is supported.' });
      return;
    }
    const westroReady = Boolean(process.env.WESTRO_MERCHANT_ID && process.env.WESTRO_API_KEY);

    if (!westroReady) {
      res.status(200).json({
        provider: 'WESTRO',
        gatewayConfigured: false,
        paymentStatus: 'awaiting_gateway_setup',
        orderNumber: String(orderNumber || ''),
        message:
          'WESTRO merchant payment credentials are not connected yet. Your order request has been saved as awaiting WESTRO payment verification — no payment has been charged.',
      });
      return;
    }

    res.status(200).json({
      provider: 'WESTRO',
      gatewayConfigured: true,
      paymentStatus: 'pending_verification',
      orderNumber: String(orderNumber || ''),
      message: 'Complete prepaid payment verification through WESTRO.',
    });
  });

  // Safe local upload endpoint for product images, product videos, and 3 hero videos
  app.post('/api/admin/upload-media', (req: Request, res: Response) => {
    try {
      const { dataUrl, kind } = req.body ?? {};
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
        res.status(400).json({ error: 'Invalid media payload.' });
        return;
      }

      const match = /^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Malformed base64 data URL.' });
        return;
      }

      const mimeType = match[1].toLowerCase();
      const base64Data = match[2];
      const extMap = kind === 'video' ? ALLOWED_VIDEO_EXT : ALLOWED_IMAGE_EXT;
      const ext = extMap[mimeType];
      if (!ext) {
        res.status(400).json({ error: `Unsupported ${kind === 'video' ? 'video' : 'image'} format: ${mimeType}` });
        return;
      }

      const buffer = Buffer.from(base64Data, 'base64');
      const maxBytes = kind === 'video' ? 35 * 1024 * 1024 : 10 * 1024 * 1024;
      if (buffer.byteLength === 0 || buffer.byteLength > maxBytes) {
        res.status(400).json({
          error: `File size exceeds limit (${kind === 'video' ? '35MB' : '10MB'}).`,
        });
        return;
      }

      const safeName = `${kind === 'video' ? 'vid' : 'img'}_${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, safeName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      res.json({
        url: `/uploads/${safeName}`,
        mimeType,
        bytes: buffer.byteLength,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      res.status(500).json({ error: msg });
    }
  });

  // AI-powered product photography analysis & grouping using Gemini Interactions API
  app.post('/api/admin/analyze-products', async (req: Request, res: Response) => {
    try {
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const { images, existingNames } = req.body ?? {};
      if (!Array.isArray(images) || images.length === 0 || images.length > 12) {
        res.status(400).json({ error: 'Upload between 1 and 12 product photographs per analysis batch.' });
        return;
      }

      const inputBlocks: Array<
        { type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }
      > = [];

      images.forEach((img: { dataUrl?: string; name?: string }, idx: number) => {
        if (typeof img?.dataUrl !== 'string') return;
        const m = /^data:(image\/(?:png|jpeg|webp|avif));base64,(.+)$/i.exec(img.dataUrl);
        if (!m) return;
        inputBlocks.push({ type: 'text', text: `Image index ${idx} (file: ${String(img.name || `photo_${idx}`).slice(0, 80)}):` });
        inputBlocks.push({ type: 'image', mime_type: m[1].toLowerCase(), data: m[2] });
      });

      if (inputBlocks.length === 0) {
        res.status(400).json({ error: 'No valid PNG, JPG, WebP, or AVIF photographs found.' });
        return;
      }

      const avoidList = Array.isArray(existingNames)
        ? existingNames.slice(0, 40).map(String).join(', ')
        : '';

      inputBlocks.push({
        type: 'text',
        text: `Analyze these Indian women's ethnic fashion photographs for the luxury brand DRAPE N GRACE.
Group photographs that clearly show the EXACT same garment (front, back, side, close-up) into one group. NEVER mix two different garments.
If you are uncertain whether a photo belongs to a group, set needsConfirmation to true and explain briefly in notes.
Avoid repeating these existing product names: ${avoidList || 'none'}.
Rules:
- Only describe visually verifiable attributes (color, pattern, silhouette, visible embroidery/border, occasion suitability).
- Do NOT invent exact fabric composition, thread counts, or certifications; set fabric to "Configurable in Admin" when uncertain.
- Suggest an initial demo price strictly between 1000 and 1500 INR (distinct per product).
- Choose category from: Kurtis, Ethnic Wear, New Arrivals, Trending Collection.`,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a luxury Indian ethnic fashion catalog merchandiser. Return strictly valid JSON matching the requested schema.',
        input: inputBlocks,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              groups: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    suggestedSku: { type: 'string' },
                    name: { type: 'string' },
                    category: { type: 'string' },
                    description: { type: 'string' },
                    visibleColors: { type: 'array', items: { type: 'string' } },
                    pattern: { type: 'string' },
                    occasion: { type: 'string' },
                    fabricNote: { type: 'string' },
                    suggestedDemoPrice: { type: 'number' },
                    imageIndices: { type: 'array', items: { type: 'integer' } },
                    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                    needsConfirmation: { type: 'boolean' },
                    notes: { type: 'string' },
                  },
                  required: [
                    'suggestedSku',
                    'name',
                    'category',
                    'description',
                    'visibleColors',
                    'pattern',
                    'occasion',
                    'fabricNote',
                    'suggestedDemoPrice',
                    'imageIndices',
                    'confidence',
                    'needsConfirmation',
                  ],
                },
              },
            },
            required: ['groups'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{"groups":[]}';
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI analysis failed.';
      res.status(500).json({ error: msg });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DRAPE N GRACE server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
