const Groq = require('groq-sdk');
const { parseJsonReply, cleanText } = require('./ai.parse');
const { AiTruncatedError, logMessage } = require('./ai.errors');

// Single source of truth for the model name. Set GROQ_MODEL in server/.env to use another one.
// gpt-oss-20b: fast, follows JSON instructions well, and has a usable free-tier limit (8000 tokens per minute).
const DEFAULT_MODEL = 'openai/gpt-oss-20b';
const MODELS = {
  default: process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL,
};
MODELS.fast = MODELS.default;

// Fail fast: one retry, and give up after 20 seconds, so a busy or slow model never leaves a page hanging
const REQUEST_TIMEOUT_MS = 20 * 1000;
const MAX_RETRIES = 1;

let groq = null;

const getGroq = () => {
  if (!groq) {
    if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'your_groq_api_key_here') {
      throw new Error('GROQ_API_KEY is not configured. Get a free key at https://console.groq.com');
    }
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY, maxRetries: MAX_RETRIES, timeout: REQUEST_TIMEOUT_MS });
  }
  return groq;
};

// gpt-oss models are reasoning models: they think before they answer, and the thinking uses tokens and time.
// "low" keeps it short (measured: 2-4x faster, same quality for these tasks). Other models do not take this option.
const reasoningOptions = (model) => (/^openai\/gpt-oss/.test(model) ? { reasoning_effort: 'low' } : {});

const chat = async (messages, options = {}) => {
  const g = getGroq();
  const model = options.model || MODELS.default;
  const response = await g.chat.completions.create({
    model,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens || 1024,
    ...reasoningOptions(model),
  });
  const choice = response.choices[0];
  // A reply that hit max_tokens is cut off in the middle: never treat it as an answer
  if (choice?.finish_reason === 'length') throw new AiTruncatedError();
  // models that put their thinking in <think> blocks: the answer is what follows
  return cleanText(choice?.message?.content || '');
};

// Asks for JSON. Returns the parsed data after `validate` (from ai.parse.js) has checked its shape, or null when the
// reply is not usable. A failed request (or a cut-off reply) throws, see ai.errors.js. Never returns invented data.
const jsonChat = async (messages, options = {}) => {
  const { validate, ...chatOptions } = options;
  const text = await chat(messages, { ...chatOptions, model: options.model || MODELS.default });
  const value = parseJsonReply(text);
  const checked = value !== null && validate ? validate(value) : value;
  if (checked === null || checked === undefined) {
    console.warn('groq.client: reply was not usable JSON:', text.substring(0, 200));
    return null;
  }
  return checked;
};

// A short, secret-free reason for the server log (no API key, no organisation id)
const aiErrorMessage = (err) => logMessage(err, MODELS.default);

module.exports = { getGroq, chat, jsonChat, aiErrorMessage, MODELS, DEFAULT_MODEL };
