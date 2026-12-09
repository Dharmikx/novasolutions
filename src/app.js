require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const inquiries = require('./routes/inquiries');
const { connectDB } = require('./db');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use('/api', helmet());

// Optional CORS, only when the website and API live on different domains.
app.use('/api', (req, res, next) => {
  const origin = process.env.ALLOWED_ORIGIN;
  if (origin) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.set('Vary', 'Origin');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
});

app.use('/api', express.json({ limit: '20kb' }));

app.get('/api/health', async (req, res) => {
  try {
    await connectDB();
    res.json({ ok: true, db: true });
  } catch (err) {
    console.error('Health check failed:', err.message);
    res.status(503).json({ ok: false, db: false });
  }
});

app.use('/api/inquiries', inquiries);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Message is too long.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again in a moment.' });
});

module.exports = app;
