// Reading model replies: reasoning blocks, code fences, text around the JSON, invalid JSON, and the shape checks.
const parse = require('../src/modules/ai/ai.parse');

const JOBS = [{ title: 'Backend Engineer', match: 88, skills: ['Go'], avgSalary: '8-15 LPA', companies: ['Acme'], description: 'APIs', growth: 'High', difficulty: 'Medium' }];

describe('parseJsonReply', () => {
  test('plain JSON', () => {
    expect(parse.parseJsonReply(JSON.stringify(JOBS))).toEqual(JOBS);
  });

  test('removes <think> blocks, even when the thinking contains braces and brackets', () => {
    const reply = '<think>The user wants {"title": ...} so I should output [an array]. Let me think {about} it.</think>\n' + JSON.stringify(JOBS);
    expect(parse.parseJsonReply(reply)).toEqual(JOBS);
  });

  test('removes several think blocks and works across lines, any case', () => {
    const reply = '<THINK>\nfirst\n</THINK>\n<think>second [1,2]</think>\n{"ok": true}';
    expect(parse.parseJsonReply(reply)).toEqual({ ok: true });
  });

  test('a think block that never closes (the reply was cut off) gives null, not garbage', () => {
    expect(parse.parseJsonReply('<think>I am still thinking about {"a": 1')).toBeNull();
    expect(parse.parseJsonReply('{"a":1} <think>unfinished')).toEqual({ a: 1 });
  });

  test('code fences, with and without the json label', () => {
    expect(parse.parseJsonReply('```json\n{"a": 1}\n```')).toEqual({ a: 1 });
    expect(parse.parseJsonReply('```\n[1, 2]\n```')).toEqual([1, 2]);
    expect(parse.parseJsonReply('Here you go:\n```json\n{"a": 1}\n```\nHope that helps!')).toEqual({ a: 1 });
  });

  test('an opening fence that was never closed', () => {
    expect(parse.parseJsonReply('```json\n{"a": 1}')).toEqual({ a: 1 });
  });

  test('think block plus fence plus prose', () => {
    const reply = '<think>plan</think>\nSure! ```json\n' + JSON.stringify(JOBS) + '\n``` Anything else?';
    expect(parse.parseJsonReply(reply)).toEqual(JOBS);
  });

  test('JSON inside prose, and brackets inside strings do not end the value early', () => {
    expect(parse.parseJsonReply('The result is {"note": "use ] and } carefully", "n": 2} - done')).toEqual({ note: 'use ] and } carefully', n: 2 });
    expect(parse.parseJsonReply('Top picks (see below) [{"title":"A","match":1}] enjoy')).toEqual([{ title: 'A', match: 1 }]);
  });

  test('skips things in prose that only look like JSON', () => {
    expect(parse.parseJsonReply('Use [brackets] first, then {"a": 1}')).toEqual({ a: 1 });
  });

  test('invalid JSON, empty and non-text replies give null', () => {
    expect(parse.parseJsonReply('{"a": 1,}')).toBeNull();
    expect(parse.parseJsonReply('{"a": ')).toBeNull();
    expect(parse.parseJsonReply('no json here at all')).toBeNull();
    expect(parse.parseJsonReply('')).toBeNull();
    expect(parse.parseJsonReply(null)).toBeNull();
    expect(parse.parseJsonReply(undefined)).toBeNull();
  });
});

describe('cleanText', () => {
  test('removes reasoning from plain answers', () => {
    expect(parse.cleanText('<think>hmm</think>\nUse the Find Alumni page.')).toBe('Use the Find Alumni page.');
  });
});

describe('shape checks', () => {
  test('job recommendations: accepts a list or a wrapped list, cleans fields, drops bad items', () => {
    const messy = [{ title: ' Dev ', match: '91.4', skills: ['Go', 3, ''], companies: 'none' }, { match: 50 }, { title: 'No match' }, 'junk'];
    const out = parse.asJobRecs(messy);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ title: 'Dev', match: 91, skills: ['Go'], companies: [] });
    expect(parse.asJobRecs({ jobs: JOBS })).toHaveLength(1);
    expect(parse.asJobRecs({ something: 1 })).toBeNull();
    expect(parse.asJobRecs([])).toBeNull();
    expect(parse.asJobRecs('text')).toBeNull();
  });

  test('match scores are kept between 0 and 100', () => {
    expect(parse.asJobRecs([{ title: 'A', match: 250 }, { title: 'B', match: -4 }]).map((j) => j.match)).toEqual([100, 0]);
  });

  test('interview questions need a question text', () => {
    const out = parse.asInterviewQuestions({ questions: [{ question: 'Why?', type: 'behavioral' }, { tips: 'x' }] });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ question: 'Why?', difficulty: 'Medium' });
    expect(parse.asInterviewQuestions({})).toBeNull();
  });

  test('skill gap needs skills or a score, and accepts plain strings as skills', () => {
    const out = parse.asSkillGap({ missingSkills: ['Docker', { skill: 'AWS', priority: 'High' }], readinessScore: 140 });
    expect(out.missingSkills.map((s) => s.skill)).toEqual(['Docker', 'AWS']);
    expect(out.readinessScore).toBe(100);
    expect(parse.asSkillGap({ roadmap: ['x'] })).toBeNull();
    expect(parse.asSkillGap([])).toBeNull();
  });

  test('resume analysis needs a score', () => {
    expect(parse.asResumeAnalysis({ overallScore: 72.6, strengths: ['a'] })).toMatchObject({ overallScore: 73, strengths: ['a'], atsScore: null });
    expect(parse.asResumeAnalysis({ summary: 'no score' })).toBeNull();
  });
});
