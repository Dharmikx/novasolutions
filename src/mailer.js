const nodemailer = require('nodemailer');

let transporter;
function getTransport() {
  if (!process.env.SMTP_HOST || !process.env.NOTIFY_TO) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000
    });
  }
  return transporter;
}

// Sends the owner an email for each new enquiry. Does nothing if SMTP is not configured.
async function notify(doc) {
  const tr = getTransport();
  if (!tr) return;
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(doc.contact);
  const text = [
    'New enquiry on the Nova Solutions website',
    '',
    `Name: ${doc.name}`,
    `Company: ${doc.company || '-'}`,
    `Contact: ${doc.contact}`,
    `Needs: ${doc.services.length ? doc.services.join(', ') : '-'}`,
    '',
    'Details:',
    doc.message,
    '',
    `Received: ${new Date(doc.createdAt).toISOString()}`,
    `Reference: ${doc._id}`
  ].join('\n');
  await tr.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: process.env.NOTIFY_TO,
    replyTo: isEmail ? doc.contact : undefined,
    subject: `New enquiry from ${doc.name}${doc.company ? ' (' + doc.company + ')' : ''}`,
    text
  });
}

module.exports = { notify };
