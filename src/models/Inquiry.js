const mongoose = require('mongoose');

const SERVICES = ['ERP / Stockpilot', 'Website / Web app', 'Automation', 'IT solutions', 'Business process'];
const STATUSES = ['new', 'contacted', 'closed'];

const inquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    company: { type: String, trim: true, maxlength: 150, default: '' },
    contact: { type: String, required: true, trim: true, maxlength: 150 },
    services: { type: [{ type: String, enum: SERVICES }], default: [] },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: STATUSES, default: 'new', index: true },
    ipHash: { type: String, index: true },
    userAgent: { type: String, maxlength: 300 }
  },
  { timestamps: true }
);
inquirySchema.index({ createdAt: -1 });

const Inquiry = mongoose.models.Inquiry || mongoose.model('Inquiry', inquirySchema);
Inquiry.SERVICES = SERVICES;
Inquiry.STATUSES = STATUSES;
module.exports = Inquiry;
