// The real Groq client (the global test mock is bypassed) with the SDK itself stubbed:
// model choice, fail-fast settings, reasoning effort, and cut-off replies.
const mockCreate = jest.fn();
const mockCtor = jest.fn();
jest.mock('groq-sdk', () => function Groq(options) { mockCtor(options); this.chat = { completions: { create: mockCreate } }; });

const load = () => {
  let client;
  jest.isolateModules(() => { client = jest.requireActual('../src/modules/ai/groq.client'); });
  return client;
};
const reply = (content, finish = 'stop') => ({ choices: [{ message: { content }, finish_reason: finish }] });

beforeEach(() => { mockCreate.mockReset(); mockCtor.mockReset(); delete process.env.GROQ_MODEL; });

describe('model', () => {
  test('defaults to openai/gpt-oss-20b', () => {
    expect(load().MODELS.default).toBe('openai/gpt-oss-20b');
  });

  test('GROQ_MODEL overrides it', () => {
    process.env.GROQ_MODEL = ' qwen/some-model ';
    expect(load().MODELS.default).toBe('qwen/some-model');
  });

  test('an empty GROQ_MODEL falls back to the default', () => {
    process.env.GROQ_MODEL = '   ';
    expect(load().MODELS.default).toBe('openai/gpt-oss-20b');
  });
});

describe('fail fast', () => {
  test('one retry and a 20 second timeout', async () => {
    mockCreate.mockResolvedValue(reply('hi'));
    await load().chat([{ role: 'user', content: 'x' }]);
    expect(mockCtor).toHaveBeenCalledWith(expect.objectContaining({ maxRetries: 1, timeout: 20000 }));
  });
});

describe('reasoning effort', () => {
  test('low for gpt-oss models', async () => {
    mockCreate.mockResolvedValue(reply('hi'));
    await load().chat([{ role: 'user', content: 'x' }]);
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ model: 'openai/gpt-oss-20b', reasoning_effort: 'low' }));
  });

  test('not sent to other models, which would refuse it', async () => {
    process.env.GROQ_MODEL = 'qwen/some-model';
    mockCreate.mockResolvedValue(reply('hi'));
    await load().chat([{ role: 'user', content: 'x' }]);
    expect(mockCreate.mock.calls[0][0].reasoning_effort).toBeUndefined();
  });
});

describe('cut-off replies', () => {
  test('finish_reason "length" is an error, never an answer', async () => {
    mockCreate.mockResolvedValue(reply('{"jobs": [{"title": "Back', 'length'));
    const { chat, jsonChat } = load();
    await expect(chat([{ role: 'user', content: 'x' }])).rejects.toMatchObject({ kind: 'truncated' });
    await expect(jsonChat([{ role: 'user', content: 'x' }])).rejects.toMatchObject({ kind: 'truncated' });
  });

  test('a cut-off reply that happens to be valid JSON is still refused', async () => {
    mockCreate.mockResolvedValue(reply('[1, 2, 3]', 'length'));
    await expect(load().jsonChat([{ role: 'user', content: 'x' }])).rejects.toMatchObject({ kind: 'truncated' });
  });

  test('a normal reply is cleaned and parsed', async () => {
    mockCreate.mockResolvedValue(reply('<think>plan</think>```json\n{"a": 1}\n```'));
    await expect(load().jsonChat([{ role: 'user', content: 'x' }])).resolves.toEqual({ a: 1 });
  });

  test('an unreadable reply gives null, an invalid shape gives null', async () => {
    const { jsonChat } = load();
    mockCreate.mockResolvedValue(reply('not json at all'));
    await expect(jsonChat([{ role: 'user', content: 'x' }])).resolves.toBeNull();
    mockCreate.mockResolvedValue(reply('{"a": 1}'));
    await expect(jsonChat([{ role: 'user', content: 'x' }], { validate: () => null })).resolves.toBeNull();
  });
});
