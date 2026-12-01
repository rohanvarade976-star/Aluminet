/**
 * What can go wrong when asking the model, and the message a user should see for each.
 * Pure functions (no network), so they can be tested without Groq.
 */

// The reply was cut off because it hit max_tokens (finish_reason "length"). It is never used as data.
class AiTruncatedError extends Error {
  constructor(message = 'The AI reply was cut off') {
    super(message);
    this.name = 'AiTruncatedError';
    this.kind = 'truncated';
  }
}

const MESSAGES = {
  busy: 'The AI is busy right now. Please try again in a moment.',
  timeout: 'The AI took too long to answer. Please try again in a moment.',
  unreadable: 'The AI gave an answer we could not read. Please try again.',
  unavailable: 'The AI service is unavailable right now. Please try again in a moment.',
};

// 'busy' (Groq rate limit), 'timeout', 'unreadable' (cut off) or 'unavailable' (anything else: bad key, outage...)
function classifyAiError(err) {
  if (err?.kind === 'truncated') return 'unreadable';
  if (err?.status === 429) return 'busy';
  if (err?.name === 'APIConnectionTimeoutError' || err?.code === 'ETIMEDOUT' || /timed? ?out/i.test(String(err?.message))) return 'timeout';
  return 'unavailable';
}

const userMessage = (err) => MESSAGES[classifyAiError(err)];

// A short reason for the server log: no key, no organisation id
const redact = (text) => String(text || '').replace(/org_[A-Za-z0-9]+/g, 'org_***').replace(/gsk_[A-Za-z0-9]+/g, 'gsk_***');

function logMessage(err, model) {
  const kind = classifyAiError(err);
  if (err?.status === 401) return 'Groq rejected the API key (401): it is invalid or expired. Create a new key at console.groq.com and set GROQ_API_KEY.';
  if (kind === 'busy') {
    // Groq's text says which limit, how much is used and when to retry, e.g. "tokens per minute (TPM): Limit 8000, Used ..."
    const retryAfter = err?.headers?.['retry-after'];
    return redact(`Groq rate limit (429) on ${model}: ${err.message}${retryAfter ? ` [retry-after ${retryAfter}s]` : ''}`).slice(0, 400);
  }
  if (kind === 'timeout') return `Groq did not answer in time (${model}).`;
  if (err?.status === 404 || err?.status === 400) return redact(`Groq refused the request (${err.status}): check the model name "${model}". ${String(err.message).slice(0, 160)}`);
  if (kind === 'unreadable') return `The ${model} reply was cut off (finish_reason "length"): raise max_tokens for this feature.`;
  return redact(String(err?.message || err)).slice(0, 200);
}

module.exports = { AiTruncatedError, MESSAGES, classifyAiError, userMessage, logMessage, redact };
