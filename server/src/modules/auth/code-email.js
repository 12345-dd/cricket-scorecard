import { APP_NAME, RESET_CODE } from '@cricket/shared';
import { theme } from '../../../../client/theme.js';
import { buildPalette } from '../../../../client/vite/palette.js';

const colour = buildPalette(theme);
const HEADING = 'Choose a new password';
const INTRO = `We got a request to change the password of your ${APP_NAME} account. Enter this code in the app to continue:`;
const LIFE = `This code works once, for ${RESET_CODE.minutes} minutes.`;
const SAFETY = 'Never share this code. We will never ask you for it.';
const NOT_YOU = 'Did not ask for this? You can ignore this email. Your password has not changed.';

const box = (digit) =>
  `<td align="center" width="42" height="50" style="width:42px;height:50px;background:${colour['primary-50']};border:2px solid ${colour['primary-600']};border-radius:10px;font-size:26px;font-weight:bold;color:${colour['primary-600']}">${digit}</td>`;

// Email apps ignore style sheets and modern layout, so this uses tables and inline styles.
// It must not include the person's name: anyone can sign up with someone else's email and write a message there.
export const codeEmail = (code) => ({
  subject: `${code} is your ${APP_NAME} code`,
  text: ['Hello,', INTRO, code, LIFE, SAFETY, NOT_YOU, `Team ${APP_NAME}`].join('\n\n'),
  html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${HEADING}</title></head>
<body style="margin:0;background:${colour['primary-50']}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colour['primary-50']}"><tr><td align="center" style="padding:24px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:18px;overflow:hidden;font-family:'Plus Jakarta Sans',Arial,sans-serif;font-size:16px;line-height:1.5;color:#3f3f46">
<tr><td style="background:${colour['primary-600']};border-bottom:4px solid ${colour['highlight-400']};padding:20px 24px;font-size:19px;font-weight:bold;color:#ffffff">${APP_NAME}</td></tr>
<tr><td style="padding:28px 16px 8px 24px">
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:27px;line-height:1.2;color:#18181b">${HEADING}</h1>
<p style="margin:0 0 12px">Hello,</p>
<p style="margin:0">${INTRO}</p>
</td></tr>
<tr><td align="center" style="padding:16px 4px"><table role="presentation" cellpadding="0" cellspacing="6"><tr>${[...code].map(box).join('')}</tr></table></td></tr>
<tr><td style="padding:4px 24px 28px">
<p style="margin:0 0 12px;text-align:center;font-weight:bold;color:#18181b">${LIFE}</p>
<p style="margin:0 0 20px;text-align:center">${SAFETY}</p>
<p style="margin:0;padding-top:16px;border-top:1px solid #e4e4e7;font-size:14px;color:#52525b">${NOT_YOU}</p>
<p style="margin:16px 0 0;font-size:14px;color:#52525b">Team ${APP_NAME}</p>
</td></tr></table>
</td></tr></table>
</body></html>`,
});
