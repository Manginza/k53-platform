/**
 * lib/contact.ts — WhatsApp purchase contact details + headline price.
 *
 * Paid access is arranged over WhatsApp or via Yoco card payment. The price
 * is ACCESS_PRICE and the window is ACCESS_DURATION_DAYS; both are defined
 * below and every surface reads them rather than restating the numbers.
 */
/**
 * THE WhatsApp number. Every WhatsApp link on the site follows this: contact,
 * checkout, checkout support, retrieve login and class booking. Change it here
 * and the whole site moves with it.
 *
 * Each of those jobs still has its own setting below, pointing at this one.
 * If a job ever needs a different number, give just that setting its own value
 * and the rest stay on the main line.
 */
export const WHATSAPP_MAIN_NUMBER  = '27631721259'     // +27 63 172 1259
export const WHATSAPP_MAIN_DISPLAY = '+27 63 172 1259'
/** The same number written the local way, for copy that reads "call 0xx…". */
export const WHATSAPP_MAIN_DISPLAY_LOCAL = '063 172 1259'

/** General "WhatsApp us" contact: homepage contact block and class popup text. */
export const WHATSAPP_NUMBER = WHATSAPP_MAIN_NUMBER
/** The same line as it is written on screen. */
export const WHATSAPP_DISPLAY = WHATSAPP_MAIN_DISPLAY
/** Plain contact link to WHATSAPP_NUMBER, no message prefilled. */
export const WHATSAPP_LINK = `https://wa.me/${WHATSAPP_NUMBER}`

/**
 * Checkout line: every "Pay via WhatsApp" / buy-on-WhatsApp link (pricing page,
 * paywall, locked-content screen, footer, contact page, homepage buy button)
 * and, below, checkout support.
 */
export const WHATSAPP_CHECKOUT_NUMBER = WHATSAPP_MAIN_NUMBER
export const WHATSAPP_MESSAGE = "I'm interested in buying the course for R99 (special, down from R150)."
export const WHATSAPP_URL =
  `https://wa.me/${WHATSAPP_CHECKOUT_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`

/**
 * Community WhatsApp group. Every visitor is invited once on their first
 * visit, and the floating join button keeps the invitation available on every
 * visit after that.
 */
export const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/Kruy1Kw8iQ40VbJNvRlfeY'

/** Learners Licence preparation group. Shown only to paid members on /group. */
export const WHATSAPP_PREP_GROUP_URL = 'https://chat.whatsapp.com/EB22ntfNb6o9Pg7q2f54l6'

/**
 * Each Once Special: free registration that unlocks one full attempt at each
 * Code 8 / Code 10 practice test (see lib/trial.ts). Used by the hero button
 * and the visitor popup.
 */
export const EACH_ONCE_REGISTER_URL = '/register?trial=1&next=/courses'

/**
 * Temporary takeover of the first-visit popup.
 *
 * While this window is open the popup promotes the live YouTube session
 * instead of the WhatsApp group. It reverts on its own at LIVE_TAKEOVER_UNTIL
 * with no deploy needed, and dismissing the live popup does NOT use up a
 * visitor's one-time WhatsApp group invite — the two remember separately.
 *
 * To end it early, set LIVE_TAKEOVER_UNTIL to ''. To run another one, set a
 * new URL and a new end time.
 */
export const LIVE_TAKEOVER_URL   = 'https://youtube.com/live/vVb45qsgIGk?feature=share'
export const LIVE_TAKEOVER_FROM  = '2026-09-28T21:00:00+02:00'  // 9pm SAST (Sun 28 Sep) — the lesson starts
export const LIVE_TAKEOVER_UNTIL = '2026-09-29T00:00:00+02:00'  // 12am SAST

/**
 * Identifies THIS takeover so the popup treats each one as a new campaign.
 *
 * The dismissal is remembered against this rather than a fixed name. Without
 * it, everyone who closed the previous takeover would silently never see the
 * next one, because they would already be marked as having dismissed it.
 */
export const LIVE_TAKEOVER_ID =
  `${LIVE_TAKEOVER_FROM}${LIVE_TAKEOVER_UNTIL}`.replace(/[^0-9A-Za-z]/g, '')

/**
 * True while the popup should show the live session rather than the group.
 *
 * FROM is honoured as well as UNTIL, so a takeover can be deployed in advance
 * and switch itself on at the hour the lesson starts rather than nagging
 * everyone who visits during the day.
 */
export function isLiveTakeoverActive(): boolean {
  if (!LIVE_TAKEOVER_UNTIL || !LIVE_TAKEOVER_URL) return false
  const until = Date.parse(LIVE_TAKEOVER_UNTIL)
  if (!Number.isFinite(until) || Date.now() >= until) return false
  const from = LIVE_TAKEOVER_FROM ? Date.parse(LIVE_TAKEOVER_FROM) : 0
  return !Number.isFinite(from) || Date.now() >= from
}

/**
 * Support line for checkout / payment queries — the number shown to someone
 * who has paid but cannot get in. Deliberately separate from
 * WHATSAPP_NUMBER, which is the sales line: these reach different people and
 * changing one must not silently change the other.
 */
/** Card payers who cannot get in. Its own line (067 960 9012) since 7 Dec 2026. */
export const PAID_SUPPORT_NUMBER = '27679609012'
export const PAID_SUPPORT_DISPLAY_LOCAL = '067 960 9012'
export const WHATSAPP_QUERIES_NUMBER = PAID_SUPPORT_NUMBER  // checkout support
export const WHATSAPP_QUERIES_MESSAGE = 'Hi, I have a query about my course payment / checkout.'
export const WHATSAPP_QUERIES_URL =
  `https://wa.me/${WHATSAPP_QUERIES_NUMBER}?text=${encodeURIComponent(WHATSAPP_QUERIES_MESSAGE)}`

/**
 * Where "Still can't log in?" requests go. The client's own email app sends
 * the message here, with their name, surname and a link to the proof of
 * payment they uploaded on /still-cant-login.
 */
export const ACCESS_HELP_EMAIL = 'lungi09@gmail.com'

/**
 * Retrieve-login line: a customer who has paid but cannot get into their
 * account. They are sent here rather than to an emailed password reset,
 * because a buyer who cannot reach the inbox they signed up with cannot
 * complete a reset either, and most of them reach us on WhatsApp anyway.
 *
 * Its own setting even though it currently follows the main number: these
 * are two different jobs, and one must be movable without the other. Same
 * rule as the sales line above.
 */
export const WHATSAPP_LOGIN_NUMBER = PAID_SUPPORT_NUMBER
export const WHATSAPP_LOGIN_DISPLAY = PAID_SUPPORT_DISPLAY_LOCAL
export const WHATSAPP_LOGIN_MESSAGE =
  'Hi, I have paid for the K53 course but I cannot log in. Please help me retrieve my login.'
export const WHATSAPP_LOGIN_URL =
  `https://wa.me/${WHATSAPP_LOGIN_NUMBER}?text=${encodeURIComponent(WHATSAPP_LOGIN_MESSAGE)}`

/** Our live sessions on YouTube (the channel's live/streams tab). */
export const LIVE_SESSIONS_URL = 'https://www.youtube.com/@lungi09/streams'

/**
 * Learners Licence class booking line (the first-visit popup CTA). Booked over
 * WhatsApp at the special R99 price (down from R150).
 */
export const WHATSAPP_CLASS_NUMBER = WHATSAPP_MAIN_NUMBER
export const WHATSAPP_CLASS_MESSAGE =
  "Hi, I'd like to join the Learners Licence class for R99 (special, down from R150)."
export const WHATSAPP_CLASS_URL =
  `https://wa.me/${WHATSAPP_CLASS_NUMBER}?text=${encodeURIComponent(WHATSAPP_CLASS_MESSAGE)}`

/** Live online evening study sessions on YouTube. */
export const LIVE_SESSION_URL = 'https://www.skdriving.co.za/videos'
export const LIVE_SESSION_SCHEDULE = 'Every day, 8pm–9pm'
export const LIVE_SESSION_NOTE = 'Sessions are recorded, so you can catch up if you miss one.'
/** Recording of the live session on YouTube. */
export const LIVE_SESSION_RECORDING_URL = 'https://www.skdriving.co.za/videos'
export const LIVE_SESSION_RECORDING_FILE_ID = ''

/**
 * Free-access promotion window. During [FREE_PROMO_FROM, FREE_PROMO_UNTIL)
 * the entire course (practice tests, Live Notes, Road Rules, Resources,
 * Videos) is unlocked for EVERYONE — no payment required. Outside the
 * window it auto-reverts to the normal paid model.
 *
 * - FREE_PROMO_FROM  = '' → promo is open the moment the deploy lands
 * - FREE_PROMO_UNTIL = '' → promo is disabled entirely
 * - Both set        → the promo activates automatically at FROM and
 *                     shuts down at UNTIL, no code change needed.
 */
// Free-access window. FROM is blank so the promo has been live since deploy;
// UNTIL is the moment the platform returns to the paid model. At UNTIL the
// paywall reinstates automatically (server-side, per request) — no cron, no
// further deploy. All the checkout / Yoco / PayFast code is untouched and
// resumes immediately.
//
// TO GO FREE AGAIN: push UNTIL far into the future (e.g. 2099-...).
// TO DISABLE THE PROMO ENTIRELY: set FREE_PROMO_UNTIL = ''.
export const FREE_PROMO_FROM  = ''                            // live on deploy
export const FREE_PROMO_UNTIL = '2026-12-28T17:00:00+02:00'   // paywall returns at 5pm SAST, 28 Dec 2026

export function isFreePromoActive(): boolean {
  if (!FREE_PROMO_UNTIL) return false
  const now = Date.now()
  const from = FREE_PROMO_FROM ? Date.parse(FREE_PROMO_FROM) : 0
  const until = Date.parse(FREE_PROMO_UNTIL)
  return now >= from && now < until
}

/**
 * Open-ended free access ("free forever" rather than a timed promo). True when
 * the window ends more than a year out. The banner and popup read this to drop
 * the countdown and the "until <time>" wording, since there is no deadline to
 * show. Reverting FREE_PROMO_UNTIL to a near/past date turns this off too.
 */
export function isFreePromoPermanent(): boolean {
  if (!FREE_PROMO_UNTIL) return false
  return Date.parse(FREE_PROMO_UNTIL) - Date.now() > 365 * 24 * 60 * 60 * 1000
}

/** Headline price for full access (discounted from ACCESS_PRICE_ORIGINAL). */
export const ACCESS_PRICE = 'R99'
export const ACCESS_PRICE_CENTS = 9900            // R99.00 in ZAR cents (Yoco)
/**
 * Every price we have ever charged for full access, in cents. A checkout is
 * created at the price current at that moment, but may be PAID after a price
 * change deploys (buyer opens checkout, pays a few minutes later). Verifying
 * against the current price alone rejected those genuine payments. Add the
 * old price here whenever ACCESS_PRICE_CENTS changes.
 */
export const ACCEPTED_ACCESS_PRICES_CENTS: readonly number[] = [ACCESS_PRICE_CENTS, 13900, 15000]
export const ACCESS_PRICE_ORIGINAL = 'R150'       // shown struck-through
export const ACCESS_DISCOUNT_LABEL = 'Save R51'   // (R150 − R99); ~34% off
/**
 * How long one full-access purchase lasts.
 *
 * Changing this only affects checkouts created from now on. A checkout
 * carries its own durationDays in its Yoco metadata, and checkoutDurationDays()
 * in lib/payments.ts prefers that, so anyone who bought at the old length
 * still gets the length they paid for even if their payment is applied later.
 */
export const ACCESS_DURATION_DAYS = 30

/**
 * The window customers were buying before it was shortened. Anyone who had
 * already paid keeps this on every future purchase — see lib/entitlement.ts.
 */
export const LEGACY_ACCESS_DURATION_DAYS = 60

/**
 * The moment the shorter window took effect.
 *
 * SET THIS TO THE DATE THIS ACTUALLY GOES LIVE. Anyone whose first payment
 * predates it is treated as being on the old plan and keeps the longer
 * window. Because the shorter window does not exist until this ships, every
 * payment before that moment was by definition made on the old plan, so a
 * cutover equal to the deploy date classifies everyone correctly.
 *
 * Setting it EARLIER than the deploy date is the harmful mistake: customers
 * who bought the long plan in the gap would be renewed on the short one.
 *
 * ⚠️ BUMP THIS TO THE EXACT GO-LIVE DAY WHEN YOU MERGE THIS STACK TO main.
 * It is deliberately set to a forward date so that, until it ships, every
 * live purchase (still the 60-day plan in production) stays grandfathered.
 * A date slightly after deploy is safe — at worst a few brand-new buyers get
 * the longer window. A date before deploy is NOT safe: it short-changes real
 * 60-day customers, which is the mistake this guard exists to prevent.
 */
export const LEGACY_PLAN_CUTOVER = '2026-09-15T00:00:00+02:00'
