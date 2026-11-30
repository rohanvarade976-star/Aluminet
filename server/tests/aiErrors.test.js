// How AI failures are told apart, what the user is shown, and that nothing secret reaches the log.
const errors = require('../src/modules/ai/ai.errors');

const rateLimit = Object.assign(new Error('429 {"error":{"message":"Rate limit reached for model `openai/gpt-oss-20b` in organization `org_01abcdef123` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Used 7900, Requested 500. Please try again in 4s."}}'), { status: 429, headers: { 'retry-after': '4' } });

describe('classifyAiError', () => {
  test('429 is busy, whatever the text', () => {
    expect(errors.classifyAiError(rateLimit)).toBe('busy');
    expect(errors.userMessage(rateLimit)).toBe('The AI is busy right now. Please try again in a moment.');
  });

  test('timeouts (the SDK error, a socket error, or the word in the message)', () => {
    expect(errors.classifyAiError(Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' }))).toBe('timeout');
    expect(errors.classifyAiError(Object.assign(new Error('x'), { code: 'ETIMEDOUT' }))).toBe('timeout');
    expect(errors.classifyAiError(new Error('Request timed out.'))).toBe('timeout');
    expect(errors.userMessage(new Error('Request timed out.'))).toMatch(/took too long/i);
  });

  test('a cut-off reply is unreadable', () => {
    expect(errors.classifyAiError(new errors.AiTruncatedError())).toBe('unreadable');
    expect(errors.userMessage(new errors.AiTruncatedError())).toMatch(/could not read/i);
  });

  test('anything else (bad key, outage, network) is unavailable', () => {
    expect(errors.classifyAiError(Object.assign(new Error('Invalid API Key'), { status: 401 }))).toBe('unavailable');
    expect(errors.classifyAiError(Object.assign(new Error('boom'), { status: 500 }))).toBe('unavailable');
    expect(errors.classifyAiError(undefined)).toBe('unavailable');
    expect(errors.userMessage(new Error('boom'))).toMatch(/unavailable/i);
  });
});

describe('logMessage', () => {
  test('rate limit details are logged, without the organisation id', () => {
    const text = errors.logMessage(rateLimit, 'openai/gpt-oss-20b');
    expect(text).toMatch(/429/);
    expect(text).toMatch(/Limit 8000, Used 7900, Requested 500/);
    expect(text).toMatch(/retry-after 4s/);
    expect(text).not.toMatch(/org_01abcdef123/);
    expect(text).toMatch(/org_\*\*\*/);
  });

  test('an API key that appears in an error is hidden', () => {
    const text = errors.logMessage(new Error('bad header gsk_AbCd1234EfGh5678'), 'm');
    expect(text).not.toMatch(/gsk_AbCd/);
    expect(text).toMatch(/gsk_\*\*\*/);
  });

  test('a 401 points at the key, a cut-off reply at max_tokens', () => {
    expect(errors.logMessage(Object.assign(new Error('x'), { status: 401 }), 'm')).toMatch(/invalid or expired/);
    expect(errors.logMessage(new errors.AiTruncatedError(), 'm')).toMatch(/max_tokens/);
  });
});
