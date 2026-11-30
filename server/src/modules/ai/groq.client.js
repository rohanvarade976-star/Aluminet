const Groq = require('groq-sdk');
const { parseJsonReply, cleanText } = require('./ai.parse');

// Single source of truth for model names
const MODELS = {
  default: 'qwen/qwen3.8-27b',
  fast:    'qwen/qwen3.8-27b',
};

let groq = null;

const getGroq = () => {
  if (!groq) {
    if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'your_groq_api_key_here') {
      throw new Error('GROQ_API_KEY is not configured. Get a free key at https://console.groq.com');
    }
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return groq;
};

const chat = async (messages, options = {}) => {
  const g = getGroq();
  const response = await g.chat.completions.create({
    model: options.model || MODELS.default,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens || 1024,
  });
  // reasoning models put their thinking in <think> blocks: the answer is what follows
  return cleanText(response.choices[0]?.message?.content || '');
};

// Asks for JSON. Returns the parsed data after `validate` (from ai.parse.js) has checked its shape, or null when the
// reply is not usable. A failed request throws (see aiErrorMessage). Never returns invented data.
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

// A short, secret-free reason for the server log. A 401 means the key itself is the problem.
const aiErrorMessage = (err) => {
  if (err?.status === 401) return 'Groq rejected the API key (401): it is invalid or expired. Create a new key at console.groq.com and set GROQ_API_KEY.';
  if (err?.status === 404 || err?.status === 400) return `Groq refused the request (${err.status}): check the model name "${MODELS.default}". ${String(err.message).slice(0, 160)}`;
  if (err?.status === 429) return 'Groq rate limit reached (429).';
  return String(err?.message || err).slice(0, 200);
};

module.exports = { getGroq, chat, jsonChat, aiErrorMessage, MODELS };
