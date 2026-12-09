/**
 * The one reminder sent when someone opens card checkout and does not pay.
 * Marketing mail under POPIA: it names who it is from and how to opt out.
 */
import { ACCESS_DURATION_DAYS, ACCESS_PRICE, PAID_SUPPORT_DISPLAY_LOCAL } from '@/lib/contact'
import { sendEmail, type EmailResult } from '@/lib/email'

export interface ReminderEmailInput {
  to: string
  baseUrl: string
  unsubscribeUrl: string
  idempotencyKey: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function reminderEmailText(input: Omit<ReminderEmailInput, 'to' | 'idempotencyKey'>): string {
  const payUrl = `${input.baseUrl}/pricing?pay=1`
  return [
    'Hi,',
    '',
    `You started checkout for full K53 access (${ACCESS_PRICE} for ${ACCESS_DURATION_DAYS} days) and did not finish.`,
    'Your card was not charged.',
    '',
    'Unlimited timed tests and full explanations are ready when you are:',
    payUrl,
    '',
    'If you already paid, you can ignore this email. Your access is tied to the account you paid with.',
    '',
    `Questions? WhatsApp us on ${PAID_SUPPORT_DISPLAY_LOCAL}.`,
    '',
    'To stop these checkout reminders:',
    input.unsubscribeUrl,
    '',
    'SK Driving',
    input.baseUrl,
    `${input.baseUrl}/privacy-policy`,
  ].join('\n')
}

export function reminderEmailHtml(input: Omit<ReminderEmailInput, 'to' | 'idempotencyKey'>): string {
  const payUrl = escapeHtml(`${input.baseUrl}/pricing?pay=1`)
  const unsubscribe = escapeHtml(input.unsubscribeUrl)
  const home = escapeHtml(input.baseUrl)
  const privacy = escapeHtml(`${input.baseUrl}/privacy-policy`)
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1f2937">
  <h1 style="font-size:20px;margin:0 0 16px">Your practice tests are ready when you are</h1>
  <p style="font-size:15px;line-height:1.6;margin:0 0 16px">
    You started checkout for full K53 access
    (<strong>${ACCESS_PRICE} for ${ACCESS_DURATION_DAYS} days</strong>) and did not finish.
    Your card was not charged.
  </p>
  <p style="margin:0 0 20px">
    <a href="${payUrl}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:12px">
      Continue to payment
    </a>
  </p>
  <p style="font-size:14px;line-height:1.6;color:#4b5563;margin:0 0 16px">
    Unlimited timed tests and full explanations are included. If you already paid, you can ignore this email.
  </p>
  <p style="font-size:14px;line-height:1.6;color:#4b5563;margin:0 0 16px">
    Questions? WhatsApp us on ${PAID_SUPPORT_DISPLAY_LOCAL}.
  </p>
  <p style="font-size:12px;line-height:1.6;color:#6b7280;margin:24px 0 0">
    SK Driving · <a href="${home}" style="color:#1d4ed8">${home.replace(/^https?:\/\//, '')}</a><br>
    <a href="${privacy}" style="color:#1d4ed8">Privacy policy</a><br>
    <a href="${unsubscribe}" style="color:#1d4ed8">Unsubscribe from checkout reminders</a>
  </p>
</div>`
}

export async function sendAbandonedCheckoutEmail(input: ReminderEmailInput): Promise<EmailResult> {
  const content = { baseUrl: input.baseUrl, unsubscribeUrl: input.unsubscribeUrl }
  return sendEmail({
    to: input.to,
    subject: `Your K53 access (${ACCESS_PRICE}) is one step away`,
    text: reminderEmailText(content),
    html: reminderEmailHtml(content),
    idempotencyKey: input.idempotencyKey,
    headers: {
      'List-Unsubscribe': `<${input.unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  })
}
