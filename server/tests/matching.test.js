const { matchMentors, findMatchesForStudent } = require('../src/modules/mentorship/matching.engine');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus } = require('./helpers/users');

// matchMentors is pure: score = skills overlap / student's skills * 60 + interests overlap / student's interests * 40,
// rounded, capped at 99, and only scores of 70 or more are kept.
const student = { skills: ['Python', 'Go'], interests: ['AI', 'Cloud'] };
const mentor = (name, skills, interests) => ({ _id: name, name, skills, interests });

describe('matchMentors scoring', () => {
  test('skills are worth 60 and interests 40: half the skills plus all interests is exactly 70', () => {
    const [m] = matchMentors(student, [mentor('A', ['Python'], ['AI', 'Cloud'])]);
    expect(m.matchScore).toBe(70);
  });

  test('all skills and one of two interests is 80', () => {
    const [m] = matchMentors(student, [mentor('A', ['Python', 'Go'], ['AI'])]);
    expect(m.matchScore).toBe(80);
  });

  test('a perfect match is capped at 99, never 100', () => {
    const [m] = matchMentors(student, [mentor('A', ['Python', 'Go'], ['AI', 'Cloud'])]);
    expect(m.matchScore).toBe(99);
  });

  test('below the 70% cutoff a mentor is left out: skills alone (60) or interests alone (40) never qualify', () => {
    const result = matchMentors(student, [
      mentor('skills-only', ['Python', 'Go'], []),
      mentor('interests-only', [], ['AI', 'Cloud']),
      mentor('half-and-half', ['Python'], ['AI']),
    ]);
    expect(result).toEqual([]);
  });

  test('comparison ignores case and surrounding spaces', () => {
    const [m] = matchMentors(student, [mentor('A', [' PYTHON ', 'go'], ['ai ', ' CLOUD'])]);
    expect(m.matchScore).toBe(99);
  });

  test('reports which skills and interests the two have in common', () => {
    const [m] = matchMentors(student, [mentor('A', ['Python', 'Rust'], ['AI', 'Cloud'])]);
    expect(m.commonSkills).toEqual(['Python']);
    expect(m.commonInterests).toEqual(['AI', 'Cloud']);
  });
});

describe('matchMentors edge cases', () => {
  test('a student with no skills and no interests matches nobody', () => {
    expect(matchMentors({ skills: [], interests: [] }, [mentor('A', ['Python'], ['AI'])])).toEqual([]);
    expect(matchMentors({}, [mentor('A', ['Python'], ['AI'])])).toEqual([]);
  });

  test('a student with only interests can reach at most 40, so nobody qualifies', () => {
    expect(matchMentors({ skills: [], interests: ['AI'] }, [mentor('A', ['Python'], ['AI'])])).toEqual([]);
  });

  test('a mentor with missing skills or interests does not crash and does not match', () => {
    expect(matchMentors(student, [{ _id: 'x', name: 'No data' }])).toEqual([]);
  });

  test('no mentors, no matches', () => {
    expect(matchMentors(student, [])).toEqual([]);
  });

  test('results are best first and limited to 10', () => {
    const mentors = Array.from({ length: 12 }, (_, i) => mentor(`M${i}`, ['Python', 'Go'], i % 2 ? ['AI', 'Cloud'] : ['AI']));
    const result = matchMentors(student, mentors);
    expect(result).toHaveLength(10);
    const scores = result.map((r) => r.matchScore);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });
});

describe('findMatchesForStudent (with the database)', () => {
  beforeAll(connectDb);
  afterAll(disconnectDb);

  test('only approved, active, unflagged alumni can be matched', async () => {
    const perfect = { skills: ['Python', 'Go'], interests: ['AI', 'Cloud'] };
    const me = await createStudent(perfect);
    const good = await createAlumnus({ name: 'Good Mentor', ...perfect });
    await createAlumnus({ name: 'Pending Mentor', verificationStatus: 'pending', ...perfect });
    await createAlumnus({ name: 'Inactive Mentor', isActive: false, ...perfect });
    await createAlumnus({ name: 'Flagged Mentor', isFlagged: true, ...perfect });
    await createStudent({ name: 'A Student', ...perfect });

    const matches = await findMatchesForStudent(me);
    expect(matches.map((m) => m.mentor.name)).toEqual(['Good Mentor']);
    expect(String(matches[0].mentor._id)).toBe(String(good._id));
  });
});
