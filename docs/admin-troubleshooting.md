# Admin troubleshooting runbook

A practical guide for handling learner access problems on SK Driving / SA Learners
Licence (the `sa-learners-licence` deployment, Supabase project `k53-learners-licence`).

The fastest tool for most of these is the **Learner troubleshooter**:
**`/admin/troubleshoot`** (primary admin only — there's a link in the admin
dashboard header). Search a learner by email, read the diagnosis, and act.

---

## 1. "I get an error page when I reset my password" / "reset link doesn't work"

This is the most common report. Work through it in this order.

### Quick fix for one learner (no waiting on email)
1. Open **`/admin/troubleshoot`** and search their **exact email** (the From
   address on their email to you).
2. Read the diagnosis:
   - **"Signs in with Google"** → there is *no password to reset*. Tell them to
     tap **"Continue with Google"** on the login page, not the password form.
     This alone explains many "reset doesn't work" reports.
   - **"Email not confirmed"** → click **Confirm email**, then they can sign in
     or reset.
   - **"Normal email + password account"** → click **Generate recovery link**,
     **Copy** it, and paste it into your reply. The link works once, for about
     an hour, and **bypasses the reset email entirely** — so it works even when
     email delivery or the reset redirect is broken.
3. If **no account** is found, the email they gave you isn't the one they signed
   up with. Ask them to confirm it, or create the account from the dashboard's
   **Grant access** form.

### The underlying cause of a literal "error page" on the reset link
The reset email's link goes through Supabase, which only honours a `redirectTo`
that is on its **Redirect URLs allow list**. Anything else is silently replaced
with the project **Site URL**. The link origin is set by
`AUTH_REDIRECT_ORIGIN` (see `app/api/auth/forgot-password/route.ts`), defaulting
to `https://sa-learners-licence.vercel.app`.

If learners hit an error/404/login-wall when they click the link, check — in order:

1. **Vercel → `sa-learners-licence` → Settings → Deployment Protection.** If the
   `*.vercel.app` URL is password/SSO protected, the reset link lands on Vercel's
   auth wall = "error page". Either disable protection for that URL, or (better)
   switch the reset origin to the real domain (step 3).
2. **Supabase → Authentication → URL Configuration → Redirect URLs.** Make sure
   the reset target is allow-listed, e.g.
   `https://www.skdriving.co.za/**` and `https://sa-learners-licence.vercel.app/**`.
   **Site URL** should be `https://www.skdriving.co.za`.
3. **Prefer the real domain.** Once `https://www.skdriving.co.za/**` is on the
   allow list, set `AUTH_REDIRECT_ORIGIN=https://www.skdriving.co.za` in Vercel
   (Production) and redeploy. Reset links then land on the live site.

> Generated recovery links from the troubleshooter use the **same**
> `AUTH_REDIRECT_ORIGIN`, so fixing the allow-list helps both paths.

---

## 2. "I paid but my account is still locked"

1. `/admin/troubleshoot` → search their email → look at **Paid access**.
   - **Active** → they're unlocked; the problem is they're signing into the
     *wrong account/email*, or need to log out and back in. Confirm the email.
   - **None active** → grant it from the dashboard's **Grant access** form
     (tick "this member paid us" if it was a WhatsApp/EFT sale so it's counted).
2. If they say they paid by card but have no access, check **Payments health**
   and **Reconcile** on the dashboard (primary admin) before granting manually.

---

## 3. "I never get the confirmation / reset email"

- Email delivery is out of our code's hands once Supabase accepts the request.
  Don't make the learner wait: use **Generate recovery link** (for reset) or
  **Confirm email** (for a stuck signup) in the troubleshooter and send/act
  directly.
- Reset requests are rate-limited (one per address per 60s, a few per network
  per hour). If they clicked "resend" many times, only the **newest** link
  works — tell them to open the latest email, or just send them a fresh link.

---

## 4. "I can't log in at all"

1. Confirm the account exists and the **exact** email (troubleshooter search).
2. Check **Signs in with** — Google users must use the Google button.
3. Check **Email confirmed** — confirm if needed.
4. Still stuck → send a recovery link so they set a new password.

---

## Notes
- The troubleshooter is **primary admin only** and the recovery link is a
  credential — send it to the learner privately, never post it publicly.
- It changes nothing until you click an action; searching is read-only.
- Account identity, access grants and auth settings live in Supabase project
  `k53-learners-licence` (`wzqgjzqylkbwyvzyzywu`).
