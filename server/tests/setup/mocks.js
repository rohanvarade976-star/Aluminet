// Loaded for every test file: nothing may talk to Groq or send an email.
jest.mock('../../src/modules/ai/groq.client', () => ({
  getGroq: jest.fn(),
  chat: jest.fn(async () => 'mocked reply'),
  jsonChat: jest.fn(async () => null),
  aiErrorMessage: jest.fn((e) => String(e?.message || e)),
  MODELS: { default: 'test-model', fast: 'test-model' },
}));

jest.mock('../../src/services/emailService', () => ({
  sendEmail: jest.fn(async () => ({ ok: true })),
  isEmailConfigured: jest.fn(() => false),
}));
