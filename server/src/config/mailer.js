import nodemailer from 'nodemailer';

// Returns send({ to, subject, text }), or null when emails are not set up.
export function createMailer({ SMTP_URL, MAIL_FROM, NODE_ENV }) {
  if (SMTP_URL) {
    const transport = nodemailer.createTransport(SMTP_URL, { from: MAIL_FROM });
    return (message) => transport.sendMail(message);
  }
  if (NODE_ENV === 'production') return null;
  // While developing, emails appear in the terminal.
  return async ({ to, subject, text }) => console.log(`\nEmail to ${to}: ${subject}\n\n${text}\n`);
}
