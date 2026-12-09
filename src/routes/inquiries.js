const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Inquiry = require('../models/Inquiry');
const { connectDB } = require('../db');
const { notify } = require('../mailer');

const router = express.Router();

/* ---------- helpers ---------- */
function clean(value, max, multiline) {
  if (typeof value !== 'string') return '';
  let v = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  if (!multiline) v = v.replace(/\s+/g, ' ');
  return v.trim().slice(0, max);
}

function validate(body) {
  const errors = {};
  const data = {
    name: clean(body.name, 100),
    company: clean(body.company, 150),
    contact: clean(body.contact, 150),
    message: clean(body.message, 3000, true),
    services: Array.isArray(body.services)
      ? [...new Set(body.services.filter((s) => Inquiry.SERVICES.includes(s)))].slice(0, 5)
      : []
  };
  if (data.name.length < 2) errors.name = 'Please enter your name.';
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact);
  const phoneOk = data.contact.replace(/\D/g, '').length >= 7 && /^[\d\s()+.\-]+$/.test(data.contact);
  if (!emailOk && !phoneOk) errors.contact = 'Enter a valid email address or phone number.';
  if (data.message.length < 10) errors.message = 'Please describe your project in a few words.';
  return { errors, data };
}

function hashIp(ip) {
  const salt = process.env.IP_SALT || process.env.ADMIN_KEY || 'nova';
  return crypto.createHash('sha256').update(salt + '|' + ip).digest('hex').slice(0, 32);
}

function sha(v) {
  return crypto.createHash('sha256').update(String(v)).digest();
}

function requireAdmin(req, res, next) {
  const key = process.env.ADMIN_KEY || '';
  if (key.length < 16) return res.status(503).json({ error: 'Admin access is not configured on the server.' });
  if (!crypto.timingSafeEqual(sha(req.get('x-admin-key') || ''), sha(key))) {
    return res.status(401).json({ error: 'Invalid admin key.' });
  }
  next();
}

/* ---------- public: submit an enquiry ---------- */
router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    // Hidden "website" field: real visitors leave it empty, bots fill it in.
    if (clean(body.website, 200)) return res.status(201).json({ ok: true });

    const { errors, data } = validate(body);
    if (Object.keys(errors).length) {
      return res.status(400).json({ error: 'Please check the highlighted fields.', errors });
    }

    await connectDB();

    const ipHash = hashIp(req.ip || 'unknown');
    const limit = Number(process.env.MAX_PER_HOUR || 5);
    const recent = await Inquiry.countDocuments({ ipHash, createdAt: { $gte: new Date(Date.now() - 3600 * 1000) } });
    if (recent >= limit) {
      return res.status(429).json({ error: 'Too many enquiries from your network. Please try again later.' });
    }

    const doc = await Inquiry.create({ ...data, ipHash, userAgent: clean(req.get('user-agent'), 300) });

    try {
      await notify(doc);
    } catch (mailErr) {
      // The enquiry is already saved; a mail problem must not fail the visitor's request.
      console.error('Email notification failed:', mailErr.message);
    }

    res.status(201).json({ ok: true, id: doc._id });
  } catch (err) {
    next(err);
  }
});

/* ---------- admin: list, update, delete ---------- */
router.get('/', requireAdmin, async (req, res, next) => {
  try {
    await connectDB();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = Inquiry.STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
    const [items, total] = await Promise.all([
      Inquiry.find(filter, '-ipHash -userAgent -__v').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Inquiry.countDocuments(filter)
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
    const status = req.body && req.body.status;
    if (!Inquiry.STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    await connectDB();
    const doc = await Inquiry.findByIdAndUpdate(req.params.id, { status }, { new: true, projection: '-ipHash -userAgent -__v' }).lean();
    if (!doc) return res.status(404).json({ error: 'Enquiry not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
    await connectDB();
    const doc = await Inquiry.findByIdAndDelete(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: 'Enquiry not found.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
