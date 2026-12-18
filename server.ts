import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { getApp, getApps, initializeApp as initAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';
import { AccessToken } from 'livekit-server-sdk';
import { scanMessageSafety } from './src/utils/talkmateLogic';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase projectId solely for verifyIdToken (requires no IAM role)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  }
} catch (err) {
  console.warn('Could not read firebase-applet-config.json:', err instanceof Error ? err.message : String(err));
}

if (firebaseProjectId) {
  const existing = getApps();
  if (existing.length === 0) {
    initAdminApp({ projectId: firebaseProjectId });
  } else {
    getApp();
  }
}

const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
const isGeminiConfigured = Boolean(geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY');
const ai = isGeminiConfigured
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const livekitUrl = (process.env.LIVEKIT_URL || '').trim();
const livekitApiKey = (process.env.LIVEKIT_API_KEY || '').trim();
const livekitApiSecret = (process.env.LIVEKIT_API_SECRET || '').trim();
const isLiveKitConfigured = Boolean(livekitUrl && livekitApiKey && livekitApiSecret);

const ageProviderName = (process.env.AGE_VERIFICATION_PROVIDER || '').trim();
const ageProviderKey = (process.env.AGE_VERIFICATION_API_KEY || '').trim();
const isAgeProviderConfigured = Boolean(ageProviderName && ageProviderKey);

const fcmVapidKey = (process.env.VITE_FIREBASE_FCM_VAPID_KEY || '').trim();

// Simple in-memory rate limiter per key
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

interface AuthedRequest extends Request {
  authUser?: DecodedIdToken;
}

async function requireFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  if (!firebaseProjectId) {
    res.status(503).json({ error: 'Firebase project configuration is missing on the server.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty ID token.' });
    return;
  }
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    req.authUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// Security headers suitable for preview iframe
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Public capability & system health endpoints (no secrets exposed)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'talkmate-backend',
    firebaseConfigured: Boolean(firebaseProjectId),
    geminiConfigured: isGeminiConfigured,
    livekitConfigured: isLiveKitConfigured,
    ageProviderConfigured: isAgeProviderConfigured,
    ageProviderName: isAgeProviderConfigured ? ageProviderName : 'unconfigured',
    fcmConfigured: Boolean(fcmVapidKey),
    firebaseAdminIamNote:
      'Token verification is active. Automated server-side random queue pairing across matchQueue requires upgrading the Firebase project from Starter Tier to a user-owned GCP project with roles/datastore.user granted to the runtime service account.',
    timestamp: new Date().toISOString(),
  });
});

// Authenticated matchmaking readiness & queue evaluation
app.post('/api/matchmaking/enqueue', requireFirebaseAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.authUser?.uid || 'anon';
  if (!checkRateLimit(`match:${uid}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many matchmaking requests. Please wait a moment.' });
    return;
  }

  const { privateGender, preferredGender, preferredLanguages, ageStatus, accountStatus } = req.body ?? {};
  if (privateGender !== 'man' && privateGender !== 'woman') {
    res.status(400).json({ error: 'Valid privateGender is required.' });
    return;
  }
  if (preferredGender !== 'man' && preferredGender !== 'woman') {
    res.status(400).json({ error: 'Valid preferredGender is required.' });
    return;
  }
  if (!Array.isArray(preferredLanguages) || preferredLanguages.length === 0) {
    res.status(400).json({ error: 'At least one preferred language is required.' });
    return;
  }
  if (accountStatus && accountStatus !== 'active') {
    res.status(403).json({ error: 'Account is not eligible for matchmaking.' });
    return;
  }

  if (!isAgeProviderConfigured && ageStatus !== 'verified') {
    res.status(200).json({
      queued: true,
      mode: 'awaiting_age_assurance_and_admin_iam',
      matched: false,
      reason:
        'Third-party 18+ age-assurance credentials and upgraded server-side Firestore IAM access are not yet configured. Your queue preference is saved in Firestore, and you can also test live two-user chat immediately using a Private Invite Room.',
      requiredEnvVars: ['AGE_VERIFICATION_PROVIDER', 'AGE_VERIFICATION_API_KEY'],
    });
    return;
  }

  res.status(200).json({
    queued: true,
    mode: 'awaiting_admin_iam',
    matched: false,
    reason:
      'Your verified ID token passed server validation and your entry is recorded in Firestore. Automated cross-user queue pairing requires upgrading this Firebase project to a user-owned GCP project so the backend service account can receive roles/datastore.user for atomic server-side transactions.',
    requiredEnvVars: [],
  });
});

// LiveKit voice token endpoint (server-only signing)
app.post('/api/voice/token', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const uid = req.authUser?.uid;
  if (!uid) {
    res.status(401).json({ error: 'Unauthorized.' });
    return;
  }
  if (!checkRateLimit(`voice:${uid}`, 15, 60_000)) {
    res.status(429).json({ error: 'Voice token rate limit reached. Try again shortly.' });
    return;
  }

  const { conversationId, alias } = req.body ?? {};
  if (typeof conversationId !== 'string' || !/^[a-zA-Z0-9_-]{3,128}$/.test(conversationId)) {
    res.status(400).json({ error: 'Invalid conversationId.' });
    return;
  }

  if (!isLiveKitConfigured) {
    const missing: string[] = [];
    if (!livekitUrl) missing.push('LIVEKIT_URL');
    if (!livekitApiKey) missing.push('LIVEKIT_API_KEY');
    if (!livekitApiSecret) missing.push('LIVEKIT_API_SECRET');
    res.status(200).json({
      setupRequired: true,
      missingVars: missing,
      message:
        'LiveKit credentials are not configured yet. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in Settings > Secrets to enable live WebRTC audio rooms.',
    });
    return;
  }

  try {
    const safeAlias = typeof alias === 'string' && alias.trim() ? alias.trim().slice(0, 32) : 'Stranger';
    const roomName = `talkmate-${conversationId}`;
    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: uid,
      name: safeAlias,
      ttl: '15m',
    });
    token.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
    });
    const jwt = await token.toJwt();
    res.json({
      setupRequired: false,
      url: livekitUrl,
      roomName,
      token: jwt,
    });
  } catch (err) {
    console.error('LiveKit token generation failed:', err);
    res.status(500).json({ error: 'Unable to issue voice room token.' });
  }
});

// Server-side safety & AI-assisted moderation classifier (Gemini Interactions API)
app.post('/api/moderation/classify', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
  const uid = req.authUser?.uid || 'anon';
  if (!checkRateLimit(`mod:${uid}`, 30, 60_000)) {
    res.status(429).json({ error: 'Moderation check rate limit exceeded.' });
    return;
  }

  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!rawText || rawText.length > 1500) {
    res.status(400).json({ error: 'Provide text between 1 and 1500 characters.' });
    return;
  }

  const deterministic = scanMessageSafety(rawText);

  if (!ai || req.body?.useAi !== true) {
    res.json({
      deterministic,
      aiAssisted: false,
      aiConfigured: isGeminiConfigured,
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Classify this anonymous social chat message for safety and privacy risks (adults 18+ platform in India). Do not assume guilt; flag clearly for human moderator review if needed.\n\nMessage: "${rawText.replace(/"/g, '\\"')}"`,
      system_instruction:
        'You are a careful safety triage classifier for TalkMate. Output only valid JSON matching the requested schema. Distinguish friendly casual talk from harassment, sexual harassment, threats, spam, scams, underage risk, or personal contact-info leaks.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            riskLevel: { type: 'string', enum: ['low', 'medium', 'high'] },
            recommendedAction: {
              type: 'string',
              enum: ['allow', 'warn_user', 'flag_for_human_review'],
            },
            categories: { type: 'array', items: { type: 'string' } },
            summary: { type: 'string' },
          },
          required: ['riskLevel', 'recommendedAction', 'categories', 'summary'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      deterministic,
      aiAssisted: true,
      aiConfigured: true,
      aiResult: parsed,
    });
  } catch (err) {
    console.error('Gemini moderation classify error:', err);
    res.status(502).json({
      deterministic,
      aiAssisted: false,
      aiConfigured: true,
      error: 'AI moderation check temporarily unavailable. Deterministic safety checks applied.',
    });
  }
});

// Admin verification endpoint (validates verified token & email allowlist)
app.get('/api/admin/verify', requireFirebaseAuth, (req: AuthedRequest, res: Response) => {
  const email = req.authUser?.email || '';
  const verified = req.authUser?.email_verified === true;
  const isOwnerAdmin = verified && email === 'prakash.usa72@gmail.com';
  res.json({
    uid: req.authUser?.uid,
    emailVerified: verified,
    bootstrappedAdmin: isOwnerAdmin,
  });
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname);
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TalkMate server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TalkMate server:', err);
  process.exit(1);
});
