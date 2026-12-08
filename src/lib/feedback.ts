export const FEEDBACK_TYPES = ['Bug report', 'Feature request', 'General feedback'] as const;
export type FeedbackType = typeof FEEDBACK_TYPES[number];

export interface FeedbackInput {
  type: FeedbackType;
  message: string;
  email: string;
  website: string;
  page: string;
}

export interface FeedbackConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
}

export const feedbackConfig: FeedbackConfig = {
  serviceId: process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ?? '',
  templateId: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ?? '',
  publicKey: process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ?? '',
};

export function isFeedbackConfigured(config = feedbackConfig): boolean {
  return Object.values(config).every(value => value.trim().length > 0);
}

export function validateFeedback(input: FeedbackInput): string | null {
  if (input.website) return 'Unable to submit this feedback.';
  if (!FEEDBACK_TYPES.includes(input.type)) return 'Choose a feedback type.';
  if (input.message.trim().length < 10) return 'Please enter at least 10 characters.';
  if (input.message.length > 3000) return 'Please keep your feedback under 3,000 characters.';
  if (input.email && (input.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()))) {
    return 'Enter a valid email address or leave it blank.';
  }
  return null;
}

/** Only the pathname is sent: query strings can contain private tokens. */
export async function sendFeedback(input: FeedbackInput, config = feedbackConfig): Promise<void> {
  const error = validateFeedback(input);
  if (error) throw new Error(error);
  if (!isFeedbackConfigured(config)) throw new Error('Feedback is not available yet. Please try again later.');

  let response: Response;
  try {
    response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        service_id: config.serviceId,
        template_id: config.templateId,
        user_id: config.publicKey,
        template_params: {
          feedback_type: input.type,
          message: input.message.trim(),
          contact_email: input.email.trim() || 'Not provided',
          page_path: input.page.split(/[?#]/, 1)[0].slice(0, 500),
        },
      }),
    });
  } catch {
    // Do not retry automatically: the provider may already have sent the email.
    throw new Error('Could not confirm delivery. Please check your connection and try again later.');
  }
  if (!response.ok) {
    throw new Error(response.status === 429
      ? 'Feedback is busy right now. Please try again later.'
      : 'Your feedback could not be sent. Please try again later.');
  }
}
