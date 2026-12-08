import { test, expect } from '@playwright/test';
import { sendFeedback, validateFeedback, isFeedbackConfigured, type FeedbackInput } from '../src/lib/feedback';

const config = { serviceId: 'service_test', templateId: 'template_test', publicKey: 'public_test' };
const input: FeedbackInput = {
  type: 'Bug report', message: '  The cURL link does not load.  ', email: '', website: '',
  page: '/how-it-works?token=secret#private',
};

test('validation blocks spam and invalid input before making a request', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('Must not send'); };
  try {
    for (const invalid of [
      { ...input, website: 'https://spam.test' },
      { ...input, message: 'short' },
      { ...input, message: 'a'.repeat(3001) },
      { ...input, email: 'invalid-email' },
      { ...input, type: 'Other' as FeedbackInput['type'] },
    ]) {
      expect(validateFeedback(invalid)).not.toBeNull();
      await expect(sendFeedback(invalid, config)).rejects.toThrow();
    }
    expect(isFeedbackConfigured({ ...config, publicKey: ' ' })).toBe(false);
    await expect(sendFeedback(input, { ...config, publicKey: '' })).rejects.toThrow('not available');
    expect(calls).toBe(0);
  } finally { globalThis.fetch = originalFetch; }
});

test('delivery uses a fixed template and excludes private URL data', async () => {
  const originalFetch = globalThis.fetch;
  let payload: Record<string, unknown> = {};
  globalThis.fetch = async (url, options) => {
    expect(url).toBe('https://api.emailjs.com/api/v1.0/email/send');
    expect(options?.method).toBe('POST');
    expect(options?.signal).toBeTruthy();
    payload = JSON.parse(String(options?.body));
    return new Response('OK');
  };
  try {
    await sendFeedback(input, config);
    expect(payload).toEqual({
      service_id: 'service_test', template_id: 'template_test', user_id: 'public_test',
      template_params: {
        feedback_type: 'Bug report', message: 'The cURL link does not load.',
        contact_email: 'Not provided', page_path: '/how-it-works',
      },
    });
  } finally { globalThis.fetch = originalFetch; }
});

test('provider errors and network failures never claim success or retry', async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const status of [400, 429, 500]) {
      let calls = 0;
      globalThis.fetch = async () => { calls++; return new Response('provider detail', { status }); };
      await expect(sendFeedback(input, config)).rejects.toThrow(status === 429 ? 'busy' : 'could not be sent');
      expect(calls).toBe(1);
    }
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new DOMException('Timeout', 'TimeoutError'); };
    await expect(sendFeedback(input, config)).rejects.toThrow('Could not confirm delivery');
    expect(calls).toBe(1);
  } finally { globalThis.fetch = originalFetch; }
});
