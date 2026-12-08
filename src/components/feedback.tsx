'use client';

import { useRef, useState, type FormEvent } from 'react';
import { MessageSquare, X, LoaderCircle, CheckCircle2 } from 'lucide-react';
import { FEEDBACK_TYPES, isFeedbackConfigured, sendFeedback, type FeedbackType } from '@/lib/feedback';

const COOLDOWN_MS = 60_000;
const STORAGE_KEY = 'sudostart-feedback-last-sent';

export function Feedback() {
  const dialog = useRef<HTMLDialogElement>(null);
  const sendingRef = useRef(false);
  const lastSentRef = useRef(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const configured = isFeedbackConfigured();

  function open() {
    setSent(false);
    setError('');
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    let lastSent = lastSentRef.current;
    try {
      const stored = Number(localStorage.getItem(STORAGE_KEY));
      if (Number.isFinite(stored)) lastSent = Math.max(lastSent, stored);
    } catch { /* Storage can be unavailable in private browsing. */ }
    if (Date.now() - lastSent < COOLDOWN_MS) {
      setError('Please wait a minute before sending more feedback.');
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setError('');
    try {
      await sendFeedback({
        type: String(data.get('type')) as FeedbackType,
        message: String(data.get('message') ?? ''),
        email: String(data.get('email') ?? ''),
        website: String(data.get('website') ?? ''),
        page: window.location.pathname,
      });
      lastSentRef.current = Date.now();
      try { localStorage.setItem(STORAGE_KEY, String(lastSentRef.current)); } catch { /* Best effort. */ }
      form.reset();
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Feedback could not be sent. Please try again later.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const fieldClass = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary';

  return (
    <>
        <button type="button" onClick={open} aria-haspopup="dialog" aria-label="Send feedback" title="Send feedback"
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
          <MessageSquare className="h-4 w-4" aria-hidden="true" /> <span className="hidden lg:inline">Send feedback</span>
        </button>
      <dialog ref={dialog} onKeyDown={event => event.stopPropagation()} aria-labelledby="feedback-title" aria-describedby="feedback-description"
        onCancel={event => { if (sendingRef.current) event.preventDefault(); }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-black/60">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 id="feedback-title" className="text-xl font-semibold">Help improve SudoStart</h2>
          <button type="button" aria-label="Close feedback" disabled={sending} onClick={() => dialog.current?.close()}
            className="rounded-lg p-2 hover:bg-muted disabled:opacity-50">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p id="feedback-description" className="mb-5 text-sm text-muted-foreground">Report a bug, suggest a feature, or tell us how it went.</p>
        {sent ? (
          <div role="status" className="space-y-4 py-4">
            <CheckCircle2 className="h-8 w-8 text-primary" aria-hidden="true" />
            <p>Thanks! Your feedback was sent.</p>
            <button type="button" onClick={() => dialog.current?.close()} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Done</button>
          </div>
        ) : !configured ? (
          <p role="status" className="py-4 text-sm text-muted-foreground">Feedback is not available yet. Please check back soon.</p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <fieldset disabled={sending} className="space-y-4 disabled:opacity-60">
              <div>
                <label htmlFor="feedback-type" className="mb-1 block text-sm font-medium">Feedback type</label>
                <select id="feedback-type" name="type" className={fieldClass}>
                  {FEEDBACK_TYPES.map(type => <option key={type}>{type}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="feedback-message" className="mb-1 block text-sm font-medium">Your feedback</label>
                <textarea id="feedback-message" name="message" required minLength={10} maxLength={3000} rows={5}
                  placeholder="What happened, or what would you like to see?" className={fieldClass} aria-describedby="feedback-message-help" />
                <p id="feedback-message-help" className="mt-1 text-xs text-muted-foreground">10–3,000 characters. Please leave out passwords, API keys, and other sensitive information.</p>
              </div>
              <div>
                <label htmlFor="feedback-email" className="mb-1 block text-sm font-medium">Email for a reply <span className="text-muted-foreground">(optional)</span></label>
                <input id="feedback-email" name="email" type="email" maxLength={254} autoComplete="email" className={fieldClass} />
              </div>
              <div hidden aria-hidden="true">
                <label htmlFor="feedback-website">Leave this blank</label>
                <input id="feedback-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
              </div>
              <p className="text-xs text-muted-foreground">Your message, optional email, and current page path are sent through EmailJS to the SudoStart team.</p>
              <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                {sending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {sending ? 'Sending…' : 'Send feedback'}
              </button>
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </form>
        )}
      </dialog>
    </>
  );
}
