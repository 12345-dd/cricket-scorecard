import nodemailer from 'nodemailer';

const TRIES = 3;
// Failures to connect, before anything was sent.
const NOT_CONNECTED = ['ECONNECTION', 'EDNS', 'ESOCKET', 'ETIMEDOUT'];

// Returns send({ to, subject, text, html }), or null when emails are not set up.
export function createMailer({ SMTP_URL, MAIL_FROM, NODE_ENV }) {
  if (SMTP_URL) {
    const transport = nodemailer.createTransport({ url: SMTP_URL, connectionTimeout: 10_000 }, { from: MAIL_FROM });
    return async (message) => {
      for (let tries = 1; ; tries += 1) {
        try {
          return await transport.sendMail(message);
        } catch (error) {
          if (!NOT_CONNECTED.includes(error.code) || error.command !== 'CONN' || tries === TRIES) throw error;
        }
      }
    };
  }
  if (NODE_ENV === 'production') return null;
  // While developing, emails appear in the terminal.
  return async ({ to, subject, text }) => console.log(`\nEmail to ${to}: ${subject}\n\n${text}\n`);
}
