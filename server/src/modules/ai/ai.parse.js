/**
 * Turning a model reply into data, and checking its shape. Pure functions, no network, so they are easy to test.
 *
 * Models answer in many styles: plain JSON, JSON inside ```json fences, text around the JSON, and reasoning models
 * (Qwen, DeepSeek) put their thinking first inside <think>...</think>. parseJsonReply handles all of those and
 * returns null for anything it cannot read, so a bad reply is never mistaken for data.
 */

// Reasoning blocks. A block that never closes (the reply was cut off while thinking) leaves nothing usable.
function stripThinking(text) {
  let out = String(text ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  const open = out.search(/<think>/i);
  if (open !== -1) out = out.slice(0, open);
  return out.trim();
}

// ```json ... ``` (or plain ```): keep what is inside the first fence; without a fence, return the text unchanged
function stripFences(text) {
  const fenced = text.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  return text.replace(/```(?:json|JSON)?/g, '').trim(); // an opening fence that was never closed
}

// The end index of the JSON value that starts at `start` ([ or {), skipping brackets inside strings; -1 if unbalanced
function balancedEnd(text, start) {
  const open = text[start];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) return i; }
  }
  return -1;
}

// The first thing in the text that parses as a JSON array or object
function extractJson(text) {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '[' && text[i] !== '{') continue;
    const end = balancedEnd(text, i);
    if (end === -1) continue;
    try { return JSON.parse(text.slice(i, end + 1)); } catch { /* not JSON (for example "[1]" in prose): keep looking */ }
  }
  return null;
}

function parseJsonReply(text) {
  const cleaned = stripFences(stripThinking(text));
  if (!cleaned) return null;
  try { return JSON.parse(cleaned); } catch { /* fall through: there is text around the JSON */ }
  return extractJson(cleaned);
}

// ── Shape checks: each returns clean data, or null when the reply is not what the feature needs ──
const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
const str = (v, fallback = '') => (typeof v === 'string' ? v.trim() : fallback);
const strList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : []);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// A model sometimes wraps the list: {"jobs": [...]}
const unwrapList = (value, ...keys) => {
  if (Array.isArray(value)) return value;
  if (isObject(value)) for (const k of keys) if (Array.isArray(value[k])) return value[k];
  return null;
};

function asJobRecs(value) {
  const list = unwrapList(value, 'jobs', 'recommendations');
  if (!list) return null;
  const jobs = list.filter(isObject).map((j) => {
    const match = num(j.match);
    return {
      title: str(j.title),
      match: match === null ? null : clamp(Math.round(match), 0, 100),
      skills: strList(j.skills),
      avgSalary: str(j.avgSalary),
      companies: strList(j.companies),
      description: str(j.description),
      growth: str(j.growth),
      difficulty: str(j.difficulty),
    };
  }).filter((j) => j.title && j.match !== null);
  return jobs.length ? jobs : null;
}

function asInterviewQuestions(value) {
  const list = unwrapList(value, 'questions');
  if (!list) return null;
  const questions = list.filter(isObject).map((q) => ({
    question: str(q.question),
    type: str(q.type, 'general'),
    tips: str(q.tips),
    difficulty: str(q.difficulty, 'Medium'),
  })).filter((q) => q.question);
  return questions.length ? questions : null;
}

function asSkillGap(value) {
  if (!isObject(value)) return null;
  const missingSkills = (Array.isArray(value.missingSkills) ? value.missingSkills : [])
    .map((s) => (typeof s === 'string' ? { skill: s } : s))
    .filter((s) => isObject(s) && str(s.skill))
    .map((s) => ({ skill: str(s.skill), priority: str(s.priority, 'Medium'), learningTime: str(s.learningTime), resources: strList(s.resources) }));
  const readiness = num(value.readinessScore);
  if (!missingSkills.length && readiness === null) return null;
  return {
    missingSkills,
    existingSkills: strList(value.existingSkills),
    readinessScore: readiness === null ? null : clamp(Math.round(readiness), 0, 100),
    roadmap: strList(value.roadmap),
    timeToReady: str(value.timeToReady),
  };
}

function asResumeAnalysis(value) {
  if (!isObject(value)) return null;
  const overall = num(value.overallScore);
  if (overall === null) return null;
  const ats = num(value.atsScore);
  return {
    overallScore: clamp(Math.round(overall), 0, 100),
    atsScore: ats === null ? null : clamp(Math.round(ats), 0, 100),
    summary: str(value.summary),
    strengths: strList(value.strengths),
    weaknesses: strList(value.weaknesses),
    suggestions: strList(value.suggestions),
    missingSkills: strList(value.missingSkills),
    recommendedRoles: strList(value.recommendedRoles),
    keywordsFound: strList(value.keywordsFound),
    keywordsMissing: strList(value.keywordsMissing),
  };
}

// For plain-text answers (chat, forum): remove reasoning blocks, nothing else
const cleanText = (text) => stripThinking(text);

module.exports = {
  stripThinking, stripFences, extractJson, parseJsonReply, cleanText,
  asJobRecs, asInterviewQuestions, asSkillGap, asResumeAnalysis,
};
