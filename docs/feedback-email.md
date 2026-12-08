# Feedback by email

SudoStart has a “Send feedback” button at the top right of the landing page, catalogue, script review, and setup guide. Visitors submit a type, message, and optional reply email without leaving the app. The browser sends the form directly to EmailJS; there is no new server endpoint, Redis requirement, or email password in the app.

## Free account setup

1. Create a free account at https://www.emailjs.com/ and verify your email. The free plan currently includes 200 requests per month; check https://www.emailjs.com/pricing/ for current limits. Stay on Free and do not upgrade if you want no charges. When its allowance is exhausted, delivery may fail; the form shows an error instead of claiming success.
2. In **Email Services**, add your email provider (for example Gmail), connect the account, and send EmailJS's service test. Copy the **Service ID**. Grant access through EmailJS's connection flow; never give SudoStart your mailbox password.
3. In **Email Templates**, create a template. Set **To Email** to your own fixed destination email address. Do not use a visitor-controlled variable for the recipient. Set the sender using the connected service/default sender, with **From Name** set to `SudoStart Feedback`. Leave automatic replies disabled to preserve the free allowance.
4. Set the subject to `SudoStart feedback: {{feedback_type}}`. Use this body (the double braces escape user input; do not use triple braces or render submitted HTML):

   ```text
   Type: {{feedback_type}}
   Contact email: {{contact_email}}
   Page: {{page_path}}

   Feedback:
   {{message}}
   ```

   The optional visitor email is in the body so a blank field cannot break the Reply-To header. Copy it manually when replying.
5. Save the template and copy its **Template ID**. In account settings, copy your **Public Key**. No private key is needed; leave browser API access enabled.
6. Copy `.env.example` to `.env.local` if it does not exist. Set these three values (without the leading `#`):

   ```dotenv
   NEXT_PUBLIC_EMAILJS_SERVICE_ID=service_your_id
   NEXT_PUBLIC_EMAILJS_TEMPLATE_ID=template_your_id
   NEXT_PUBLIC_EMAILJS_PUBLIC_KEY=your_public_key
   ```

7. Restart the development server. On Vercel, set the same three variables for the deployment environments you use, then rebuild/redeploy. These `NEXT_PUBLIC_` values are embedded at build time. They are public identifiers; never use an EmailJS private key, mailbox password, or access token as a value.
8. Open **Send feedback**, submit one message, and check the destination inbox, spam folder, and EmailJS history. This sends a real email and uses one request. Verify a blank optional email works too.

Until all three settings exist, the form displays “Feedback is not available yet” and makes no delivery request.

## Abuse controls and privacy

The form has a hidden honeypot, message/email bounds, duplicate submission prevention, a 15-second timeout, and a one-minute browser cooldown after success. These are lightweight deterrents; browser code and public IDs cannot prevent deliberate quota abuse. Keep the destination fixed in the provider template and monitor EmailJS usage. Use provider-side origin restrictions if your plan offers them. Stronger protection needs provider-side CAPTCHA or a rate-limited server integration; enabling CAPTCHA alone without adding its token to this form will cause submissions to fail.

Only the feedback type, message, optional email, and current pathname are included. Query strings, URL fragments, selected tools, generated scripts, and credentials are not attached. EmailJS and the connected mail provider process submissions. No local copy or database backup is kept; closing the page before a successful send can lose the draft. Errors retain the form fields while it remains open. A timeout does not guarantee the provider failed to send, so the app does not retry automatically.

## Verification

Run `pnpm test tests/feedback.spec.ts`, `pnpm lint`, and `pnpm exec tsc --noEmit`. The tests use controlled fetch responses to verify validation, serialization, failure handling, and no automatic retries. They do not establish live inbox delivery. Perform step 8 after configuring your own account to verify that final connection.

For browser regressions, run `pnpm exec playwright install --no-shell chromium` once, then `pnpm test:browser`. The browser suite checks numeric typing, Ctrl/Cmd+Enter draft preservation, Escape dismissal, and category/navbar separation across mobile and desktop widths. It uses an isolated browser context and blocks EmailJS delivery requests. CI installs Chromium and runs this suite automatically. If no app is running, the test server starts with dummy EmailJS public settings.

Provider contract: https://www.emailjs.com/docs/rest-api/send/
