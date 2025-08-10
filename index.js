const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json());

let tokens = [];

const ADMIN_KEY = process.env.ADMIN_API_KEY || 'change_this_now';

function adminAuth(req, res, next) {
  const key = req.header('x-admin-key');
  if (!key || key !== ADMIN_KEY) return res.status(401).json({ error: 'Admin key required' });
  next();
}

app.post('/admin/generate-token', adminAuth, (req, res) => {
  const { role = 'conversation', metadata = {} } = req.body || {};
  const token = crypto.randomBytes(32).toString('hex');
  tokens.push({ token, role, metadata, createdAt: new Date().toISOString() });
  res.json({ token, role, metadata });
});

app.post('/admin/revoke-token', adminAuth, (req, res) => {
  const { token } = req.body || {};
  if (!token) return res.status(400).json({ error: 'token required' });
  tokens = tokens.filter(t => t.token !== token);
  res.json({ ok: true });
});

function authToken(req, res, next) {
  const auth = req.header('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing Bearer token' });
  const token = auth.slice(7);
  const found = tokens.find(t => t.token === token && t.role === 'conversation');
  if (!found) return res.status(401).json({ error: 'Invalid token' });
  req.tokenInfo = found;
  next();
}

app.post('/converse', authToken, (req, res) => {
  const { message = '' } = req.body || {};
  if (!message) return res.status(400).json({ error: 'message required' });

  const reply = generateReply(message);

  res.json({
    reply,
    meta: {
      tokenRole: req.tokenInfo.role,
      tokenMeta: req.tokenInfo.metadata,
    },
  });
});

function generateReply(message) {
  const m = (message || '').toLowerCase();
  if (m.includes('bonjour') || m.includes('salut')) return "Salut ! Comment puis-je t'aider ?";
  if (m.includes('qui es') || m.includes('tu es')) return "Je suis ton assistant privé, hébergé par toi.";
  if (m.includes('aide') || m.includes('comment')) return "D'accord — dis-moi précisément ce que tu veux faire.";
  return `Tu as dit : "${message}". (Réponse automatique basique — remplace-moi par un vrai modèle plus tard.)`;
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
