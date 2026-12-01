// The chatbot prompt: short answers, real AlumiNet paths, the right pages for each role.
const prompts = require('../src/modules/ai/ai.prompts');

const student = { name: 'Priya Sharma', role: 'student', department: 'Computer Engineering', skills: ['Python', 'Go', 'React', 'SQL', 'Docker', 'Rust', 'Kotlin'] };
const system = (user) => prompts.chatMessages(user, [], 'hi')[0].content;

describe('chat system prompt', () => {
  test('asks for short answers with the formatting rules', () => {
    const text = system(student);
    expect(text).toMatch(/80-120 words/);
    expect(text).toMatch(/No headings, no tables, no nested lists, at most one emoji/);
    expect(text).toMatch(/follow-up offer/);
    expect(text).toMatch(/explicitly asks for detail, a plan or a list/);
  });

  test('uses the first name only, and does not hand over the whole skill list', () => {
    const text = system(student);
    expect(text).toMatch(/first name Priya,/);
    expect(text).not.toMatch(/Sharma/);
    expect(text).toMatch(/Python, Go, React, SQL, Docker/);
    expect(text).not.toMatch(/Rust|Kotlin/); // only the first five
    expect(text).toMatch(/do not recite it back/i);
  });

  test('links students to the real routes of the app', () => {
    const text = system(student);
    for (const path of ['/interview-prep', '/skill-gap', '/resume', '/ai-jobs', '/mentors', '/jobs', '/study-groups', '/forum', '/events']) {
      expect(text).toContain(`](${path})`);
    }
  });

  test('students-only tools are not offered to alumni or admins', () => {
    const alumni = system({ name: 'Ravi K', role: 'alumni' });
    expect(alumni).toContain('](/sessions)');
    expect(alumni).not.toContain('/interview-prep');
    expect(alumni).not.toContain('/mentors');
    const admin = system({ name: 'Admin', role: 'admin' });
    expect(admin).toContain('](/admin/verify)');
    expect(admin).not.toContain('/skill-gap');
  });

  test('copes with a missing name, and keeps only the last 8 turns of history', () => {
    expect(system({ role: 'student' })).toMatch(/first name there,/);
    const history = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }));
    const messages = prompts.chatMessages(student, history, 'now');
    expect(messages).toHaveLength(1 + 8 + 1);
    expect(messages[1].content).toBe('m4');
    expect(messages.at(-1)).toEqual({ role: 'user', content: 'now' });
  });
});

describe('real links and no invented features', () => {
  test('asks for [Name](/path) links and shows an example', () => {
    const text = system(student);
    expect(text).toContain('[Interview Prep](/interview-prep)');
    expect(text).toMatch(/Never write "Interview Prep \(\/interview-prep\)"/);
  });

  test('tells the bot to stay with the listed features and describes what the pages do', () => {
    const text = system(student);
    expect(text).toMatch(/Do not invent features/);
    expect(text).toMatch(/does not have it/);
    expect(text).toMatch(/search by name, company, role or skill/);
    expect(text).toMatch(/generates 8 practice interview questions/);
  });

  test('alumni and admins get their own factual list', () => {
    expect(system({ name: 'Ravi K', role: 'alumni' })).toMatch(/accept or decline them/);
    expect(system({ name: 'Admin', role: 'admin' })).toMatch(/review student and alumni verification requests/);
  });
});
