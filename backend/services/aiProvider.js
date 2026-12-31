/**
 * ============================================================================
 * Pluggable AI Provider Adapter
 * ============================================================================
 * Supports:
 *   - Google Gemini (Default, model: gemini-2.0-flash / gemini-1.5-flash)
 *   - OpenAI (Alternate, model: gpt-4o-mini / gpt-4o)
 *   - Heuristic / Offline Fallback (Guaranteed viva safety without API key)
 * ============================================================================
 */

const { GoogleGenAI } = require('@google/genai');
const OpenAI = require('openai');

// Blank left in a rewrite for the user to fill in. The AI cannot know the project's real value.
const VALUE_PLACEHOLDER = '[value]';

// The V&V methods in the website menu (template Appendix B.6, from ISO 13482:2014).
// The names must stay the same as the menu options, because Apply Rewrite writes them into the requirement.
const VNV_METHODS = [
  { name: 'A: Inspection', use: 'looking at or listening to the robot when it is not operating, without special equipment (appearance, labels, unusual sounds)' },
  { name: 'B: Practical tests', use: 'testing under normal and abnormal conditions, including functional, cyclic and performance tests (functions, durability, performance)' },
  { name: 'C: Measurement', use: 'comparing actual values to specified limits (speed, time, distance, mass, accuracy)' },
  { name: 'D: Observation during operation', use: 'watching functions while the robot operates under various conditions, including rated payload, overload and impact' },
  { name: 'E: Examination of circuit diagrams', use: 'reviewing circuit diagram design and specifications' },
  { name: 'F: Examination of software', use: 'reviewing software code design and specifications' },
  { name: 'G: Review of task-based risk-assessment', use: 'reviewing risk analysis, estimation and documentation' },
  { name: 'H: Examination of layout drawings', use: 'reviewing layout drawings and relevant documents' }
];

/**
 * Returns the exact menu name for a V&V method, or '' when it is not one of the eight methods.
 * Compares the words and not the letter, because "D: Analysis" is not "D: Observation during operation".
 */
function toMenuVnV(method) {
  const words = (text) => String(text || '').toLowerCase().replace(/^\s*[a-h]\s*:\s*/, '').replace(/[^a-z]+/g, ' ').trim();
  const wanted = words(method);
  if (wanted === 'test' || wanted === 'testing') return 'B: Practical tests';
  return VNV_METHODS.find(item => words(item.name) === wanted)?.name || '';
}

const NUMBER_PATTERN = /\d+(?:,\d{3})*(?:\.\d+)?/g;
const toNumber = (text) => parseFloat(text.replace(/,/g, ''));
const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10
};

/**
 * Replaces every number in the rewrite that is not in the original requirement with [value].
 * Numbers that belong to a name are kept, such as ROS2, SYR_1 or ISO 13482.
 */
function blankInventedValues(originalText, rewriteText) {
  if (!rewriteText || typeof rewriteText !== 'string') return rewriteText;
  const original = String(originalText || '');

  const allowed = new Set((original.match(NUMBER_PATTERN) || []).map(toNumber));
  Object.entries(NUMBER_WORDS).forEach(([word, value]) => {
    if (new RegExp(`\\b${word}\\b`, 'i').test(original)) allowed.add(value);
  });

  return rewriteText.replace(NUMBER_PATTERN, (match, offset, whole) => {
    const before = whole.slice(0, offset);
    const isPartOfName = /[A-Za-z_]-?$/.test(before);
    const isStandardNumber = /\b(?:ISO|IEC|IEEE|ANSI|EN)[A-Z\d\s/:.-]*$/.test(before);
    if (isPartOfName || isStandardNumber || allowed.has(toNumber(match))) return match;
    return VALUE_PLACEHOLDER;
  });
}

/**
 * A rewrite is only safe to offer when it keeps every number the user wrote
 * and has no leftover template text such as [Sub-system].
 */
function isSafeRewrite(originalText, rewriteText) {
  if (!rewriteText || typeof rewriteText !== 'string') return false;
  const rewriteNumbers = new Set((rewriteText.match(NUMBER_PATTERN) || []).map(toNumber));
  const keepsNumbers = (String(originalText || '').match(NUMBER_PATTERN) || [])
    .every(number => rewriteNumbers.has(toNumber(number)));
  const hasTemplateText = /\[(?!value\])[^\]]*\]/i.test(rewriteText);
  return keepsNumbers && !hasTemplateText;
}

/**
 * Cleans an online AI answer before it is returned to the website
 */
function finaliseAudit(parsed, requirement) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('AI returned an unreadable answer');
  }
  const original = requirement?.description;
  const rewrite = blankInventedValues(original, parsed.suggestedRewrite);
  const issues = Array.isArray(parsed.issues) ? parsed.issues : [];
  // Keep the user's own method unless the AI reports a V&V problem and suggests a method from the menu
  const currentVnV = requirement?.vv || '';
  const canChangeVnV = !currentVnV || issues.some(issue => issue?.type === 'vv_mismatch');
  return {
    ...parsed,
    issues,
    suggestedVnV: (canChangeVnV && toMenuVnV(parsed.suggestedVnV)) || currentVnV,
    suggestedRewrite: isSafeRewrite(original, rewrite) ? rewrite : ''
  };
}

// Heuristic Fallback Engine (Offline / Safe Mode)
function runHeuristicEvaluation({ sectionId, sectionTitle, requirement, guidelines, parentCandidates = [] }) {
  const desc = (requirement?.description || '').trim();
  const currentVnV = requirement?.vv || 'A: Inspection';
  const linkage = requirement?.linkage || '';
  
  const issues = [];
  
  // Ambiguous words list according to ISO/IEC/IEEE 29148 standards
  const ambiguityDictionary = [
    { word: 'fast', suggestion: 'specify measurable velocity (e.g., ≥ 1.0 m/s)' },
    { word: 'slow', suggestion: 'specify maximum allowable velocity or duration' },
    { word: 'easy', suggestion: 'specify user task completion time or maximum steps' },
    { word: 'user-friendly', suggestion: 'define usability metrics (e.g., task success rate ≥ 95%)' },
    { word: 'robust', suggestion: 'specify mean time between failures (MTBF) or error tolerance' },
    { word: 'approximately', suggestion: 'specify exact tolerance range (e.g., ± 5%)' },
    { word: 'approx', suggestion: 'specify exact numerical tolerance bounds' },
    { word: 'sufficient', suggestion: 'specify quantified minimum capacity or threshold' },
    { word: 'adequate', suggestion: 'specify quantified minimum criteria' },
    { word: 'flexible', suggestion: 'define specific supported formats, interfaces, or configurations' },
    { word: 'real-time', suggestion: 'specify maximum response latency (e.g., ≤ 20 ms)' },
    { word: 'lightweight', suggestion: 'specify maximum mass in kilograms (e.g., ≤ 55 kg)' },
    { word: 'efficient', suggestion: 'specify energy consumption in Watts or duty cycle' },
    { word: 'reliable', suggestion: 'specify availability percentage (e.g., 99.5% uptime)' },
    { word: 'seamless', suggestion: 'specify transition time or protocol handoff latency' }
  ];

  const lowerDesc = desc.toLowerCase();
  ambiguityDictionary.forEach(item => {
    const regex = new RegExp(`\\b${item.word}\\b`, 'i');
    if (regex.test(lowerDesc)) {
      issues.push({
        type: 'ambiguity',
        severity: 'high',
        flaggedWord: item.word,
        message: `The term '${item.word}' is subjective and unverifiable under IEEE 29148. Recommendation: ${item.suggestion}.`
      });
    }
  });

  // V&V method verification check
  const hasNumericalMetric = /\b(\d+(\.\d+)?)\s*(m\/s|km\/h|ms|s|sec|seconds|minutes|hours|kg|g|mm|cm|m|v|volt|watts|w|ah|mah|hz|khz|fps|%|deg|degrees)\b/i.test(desc) ||
    /(>=|<=|>|<|=|equal to|greater than|less than)/i.test(desc);

  let suggestedVnV = currentVnV;
  const currentMethod = toMenuVnV(currentVnV);
  if (hasNumericalMetric && currentMethod === 'A: Inspection') {
    issues.push({
      type: 'vv_mismatch',
      severity: 'high',
      flaggedWord: currentVnV,
      message: "Inspection cannot check a measured value. Use 'B: Practical tests' or 'C: Measurement'."
    });
    suggestedVnV = 'B: Practical tests';
  } else if (!hasNumericalMetric && (lowerDesc.includes('label') || lowerDesc.includes('color') || lowerDesc.includes('dimension') || lowerDesc.includes('marking')) && currentMethod === 'B: Practical tests') {
    issues.push({
      type: 'vv_mismatch',
      severity: 'medium',
      flaggedWord: currentVnV,
      message: "Physical aesthetics, markings, and dimensions are typically verified by 'A: Inspection'."
    });
    suggestedVnV = 'A: Inspection';
  }

  // Linkage check (Orphan requirement)
  let suggestedParentLink = linkage;
  const isRootRequirement = (requirement?.reqId || '').startsWith('BR_') || (sectionId || '').toString().startsWith('3.');

  if (!isRootRequirement && !linkage && parentCandidates.length > 0) {
    // Pick the most relevant parent candidate
    suggestedParentLink = parentCandidates[0]?.reqId || parentCandidates[0] || '';
    if (suggestedParentLink) {
      issues.push({
        type: 'orphan_warning',
        severity: 'medium',
        flaggedWord: 'None',
        message: `Missing parent linkage in RTM. Suggested link to parent: '${suggestedParentLink}'.`
      });
    }
  } else if (isRootRequirement) {
    suggestedParentLink = '';
  }

  // Level Fit Check (ISO/IEC/IEEE 29148 hierarchy)
  let suggestedLevel = null;
  let levelFitStatus = 'Fits Current Level';

  const secStr = String(sectionId || '');
  const reqIdStr = String(requirement?.reqId || '');
  const isBusinessLevel = secStr.startsWith('3.') || reqIdStr.startsWith('BR_');
  const isStakeholderLevel = secStr.startsWith('4.') || reqIdStr.startsWith('StkR_');
  const isSoftwareLevel = secStr.startsWith('6.') || reqIdStr.startsWith('SwR_');

  // Software implementation signals
  const softwareSignals = /\b(ros2|dds|kalman|slam|algorithm|algorithms|kinematics|api|rest|endpoint|socket|json|sql|database|firmware|middleware|driver|tcp\/ip|udp|buffer|class|node|nodes|topic|topics|pubsub)\b/i;
  // Business ROI / Commercial signals
  const businessSignals = /\b(roi|revenue|operating cost|operating expenses|profit|margin|sales|market share|commercial launch|ticket sales|capex|opex|cost reduction)\b/i;

  const hasSoftwareSignals = softwareSignals.test(desc);
  const hasBusinessSignals = businessSignals.test(desc);

  // Check for conflated / mixed-level requirement ("fits no single level")
  if (hasBusinessSignals && hasSoftwareSignals) {
    levelFitStatus = 'Spans Multiple Levels (Decompose)';
    issues.push({
      type: 'level_mismatch',
      severity: 'high',
      flaggedWord: desc.match(softwareSignals)?.[0] || 'Mixed Levels',
      message: 'This requirement spans multiple abstraction levels (Business ROI and Software Architecture). Under ISO/IEC/IEEE 29148, decompose it into separate requirements at Level 1 and Level 4.'
    });
  } else if ((isBusinessLevel || isStakeholderLevel) && hasSoftwareSignals) {
    levelFitStatus = 'Belongs to Another Level';
    suggestedLevel = 'Software Requirements Specification (Section 6)';
    const flagged = desc.match(softwareSignals)?.[0] || 'Software Term';
    issues.push({
      type: 'level_mismatch',
      severity: 'medium',
      flaggedWord: flagged,
      message: `Specifies internal software implementation details ('${flagged}'). Under IEEE 29148, software architecture belongs in Level 4: Section 6 (Software Requirements Specification).`
    });
  } else if (isSoftwareLevel && hasBusinessSignals) {
    levelFitStatus = 'Belongs to Another Level';
    suggestedLevel = 'Business Requirements Specification (Section 3)';
    const flagged = desc.match(businessSignals)?.[0] || 'Business Term';
    issues.push({
      type: 'level_mismatch',
      severity: 'medium',
      flaggedWord: flagged,
      message: `Specifies high-level business goals or commercial ROI ('${flagged}'). Under IEEE 29148, business objectives belong in Level 1: Section 3 (Business Requirements Specification).`
    });
  }

  // Generate EARS-compliant rewrite
  let suggestedRewrite = desc;
  if (issues.length > 0 && desc.length > 0) {
    let clean = desc
      .replace(/\bshould\b/gi, 'shall')
      .replace(/\bmove fast\b/gi, 'move at a speed of at least [value] m/s')
      .replace(/\buser-friendly\b/gi, 'usable without help by at least [value]% of users')
      .replace(/\brobust\b/gi, 'operational with a mean time between failures of at least [value] hours')
      .replace(/\bapproximately\b/gi, 'within a tolerance of ±[value]%');

    if (!/\bshall\b/i.test(clean)) {
      clean = clean.replace(/^(the\s+[^]+?\s+)(is|will|must|should|can)/i, '$1shall');
    }
    suggestedRewrite = clean;
  }

  const isCompliant = issues.length === 0;

  return {
    provider: 'heuristic_fallback',
    isCompliant,
    issues,
    suggestedRewrite,
    suggestedVnV,
    suggestedParentLink,
    suggestedLevel,
    levelFitStatus,
    explanation: isCompliant 
      ? 'Requirement adheres to standard IEEE 29148 verifiable phrasing.'
      : 'Identified non-verifiable terms and recommended EARS-compliant specifications.'
  };
}

/**
 * Safe JSON extractor helper
 */
function parseJsonSafely(text) {
  if (!text) return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch (e) {
    // Strip markdown code fences if present (```json ... ```)
    const cleaned = trimmed.replace(/^```json\s*/i, '').replace(/```$/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch (e2) {
      // Find first { and last }
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end > start) {
        return JSON.parse(cleaned.substring(start, end + 1));
      }
      throw e2;
    }
  }
}

/**
 * Shared OpenAI-compatible client caller (handles Groq, xAI Grok, and OpenAI)
 */
async function callOpenAICompatible({ candidate, systemPrompt, userPrompt, jsonMode = false, temperature = 0.2 }) {
  const client = new OpenAI({
    apiKey: candidate.key,
    ...(candidate.baseURL ? { baseURL: candidate.baseURL } : {})
  });
  const payload = {
    model: candidate.model || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature
  };
  if (jsonMode) {
    payload.response_format = { type: 'json_object' };
  }
  const completion = await client.chat.completions.create(payload);
  return completion.choices[0].message.content;
}

/**
 * Resolves configured Groq and optional xAI Grok keys.
 * A `gsk_` key placed in GROK_API_KEY is treated automatically as Groq.
 */
function resolveSecondaryKeys() {
  const rawGroq = (process.env.GROQ_API_KEY || '').trim();
  const rawGroqBackup = (process.env.GROQ_API_KEY_BACKUP || '').trim();
  const rawLegacyGrok = (process.env.GROK_API_KEY || '').trim();
  const rawLegacyGrokBackup = (process.env.GROK_API_KEY_BACKUP || '').trim();
  const rawXai = (process.env.XAI_API_KEY || '').trim();

  const groqPrimary = rawGroq || (rawLegacyGrok.startsWith('gsk_') ? rawLegacyGrok : '');
  const groqBackup = rawGroqBackup || (rawLegacyGrokBackup.startsWith('gsk_') ? rawLegacyGrokBackup : '');
  const grokPrimary = rawXai || (!rawLegacyGrok.startsWith('gsk_') ? rawLegacyGrok : '');
  const grokBackup = !rawLegacyGrokBackup.startsWith('gsk_') ? rawLegacyGrokBackup : '';

  return { groqPrimary, groqBackup, grokPrimary, grokBackup };
}

/**
 * Builds the prioritized chain of AI providers and fallback keys
 */
function getFailoverChain(runtimeProvider, runtimeApiKey) {
  const preferred = runtimeProvider || process.env.AI_PROVIDER || 'gemini';
  const groqModel = (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim();
  const geminiPrimary = process.env.GEMINI_API_KEY;
  const geminiBackup = process.env.GEMINI_API_KEY_BACKUP || process.env.GEMINI_API_KEY_2;
  const { groqPrimary, groqBackup, grokPrimary, grokBackup } = resolveSecondaryKeys();
  const openAiKey = process.env.OPENAI_API_KEY;

  const candidates = [];

  // If user provided a specific runtime key in request, try it first
  if (runtimeApiKey && runtimeApiKey.trim()) {
    const trimmedKey = runtimeApiKey.trim();
    const rawType = runtimeProvider || (trimmedKey.startsWith('gsk_') ? 'groq' : 'gemini');
    const type = rawType === 'grok' && trimmedKey.startsWith('gsk_') ? 'groq' : rawType;
    candidates.push({
      type,
      key: trimmedKey,
      label: `Runtime ${type.toUpperCase()} Key`,
      baseURL: type === 'groq' ? 'https://api.groq.com/openai/v1' : (type === 'grok' ? 'https://api.x.ai/v1' : undefined),
      model: type === 'groq' ? groqModel : (type === 'grok' ? 'grok-2-latest' : (type === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash'))
    });
  }

  const pool = {
    gemini_primary: geminiPrimary ? {
      type: 'gemini',
      key: geminiPrimary.trim(),
      model: 'gemini-2.5-flash',
      label: 'Google Gemini (Primary Key)'
    } : null,
    gemini_backup: geminiBackup ? {
      type: 'gemini',
      key: geminiBackup.trim(),
      model: 'gemini-2.5-flash',
      label: 'Google Gemini (Backup Key)'
    } : null,
    groq_primary: groqPrimary ? {
      type: 'groq',
      key: groqPrimary,
      baseURL: 'https://api.groq.com/openai/v1',
      model: groqModel,
      label: 'Groq (Primary Key)'
    } : null,
    groq_backup: groqBackup ? {
      type: 'groq',
      key: groqBackup,
      baseURL: 'https://api.groq.com/openai/v1',
      model: groqModel,
      label: 'Groq (Backup Key)'
    } : null,
    grok_primary: grokPrimary ? {
      type: 'grok',
      key: grokPrimary,
      baseURL: 'https://api.x.ai/v1',
      model: 'grok-2-latest',
      label: 'xAI Grok (Primary Key)'
    } : null,
    grok_backup: grokBackup ? {
      type: 'grok',
      key: grokBackup,
      baseURL: 'https://api.x.ai/v1',
      model: 'grok-2-latest',
      label: 'xAI Grok (Backup Key)'
    } : null,
    openai: openAiKey ? {
      type: 'openai',
      key: openAiKey.trim(),
      model: 'gpt-4o-mini',
      label: 'OpenAI GPT-4o'
    } : null
  };

  // Prioritize based on preferred provider
  if (preferred === 'groq' || preferred === 'grop') {
    if (pool.groq_primary) candidates.push(pool.groq_primary);
    if (pool.groq_backup) candidates.push(pool.groq_backup);
    if (pool.gemini_primary) candidates.push(pool.gemini_primary);
    if (pool.gemini_backup) candidates.push(pool.gemini_backup);
    if (pool.grok_primary) candidates.push(pool.grok_primary);
    if (pool.openai) candidates.push(pool.openai);
  } else if (preferred === 'grok') {
    if (pool.grok_primary) candidates.push(pool.grok_primary);
    if (pool.grok_backup) candidates.push(pool.grok_backup);
    if (pool.groq_primary) candidates.push(pool.groq_primary);
    if (pool.gemini_primary) candidates.push(pool.gemini_primary);
    if (pool.gemini_backup) candidates.push(pool.gemini_backup);
    if (pool.openai) candidates.push(pool.openai);
  } else if (preferred === 'openai' || preferred === 'gpt') {
    if (pool.openai) candidates.push(pool.openai);
    if (pool.groq_primary) candidates.push(pool.groq_primary);
    if (pool.grok_primary) candidates.push(pool.grok_primary);
    if (pool.gemini_primary) candidates.push(pool.gemini_primary);
    if (pool.gemini_backup) candidates.push(pool.gemini_backup);
  } else {
    // Default: Gemini primary -> Gemini backup -> Groq -> xAI Grok -> OpenAI
    if (pool.gemini_primary) candidates.push(pool.gemini_primary);
    if (pool.gemini_backup) candidates.push(pool.gemini_backup);
    if (pool.groq_primary) candidates.push(pool.groq_primary);
    if (pool.groq_backup) candidates.push(pool.groq_backup);
    if (pool.grok_primary) candidates.push(pool.grok_primary);
    if (pool.grok_backup) candidates.push(pool.grok_backup);
    if (pool.openai) candidates.push(pool.openai);
  }

  // Deduplicate candidates by key
  const seenKeys = new Set();
  return candidates.filter(c => {
    if (!c.key || seenKeys.has(c.key)) return false;
    seenKeys.add(c.key);
    return true;
  });
}

/**
 * Execute AI structured completion with automatic multi-tier failover and fallback
 */
async function generateStructuredAudit({
  sectionId,
  sectionTitle,
  requirement,
  guidelines,
  parentCandidates = [],
  runtimeProvider,
  runtimeApiKey
}) {
  const chain = getFailoverChain(runtimeProvider, runtimeApiKey);

  const systemPrompt = `You are HumanoidReqSpec Copilot, an autonomous Requirements Engineering Quality Auditor for Humanoid Robots complying with ISO/IEC/IEEE 29148 and ISO 13482 (Robotics Safety).
Analyze the given requirement entered into a specific section of a multi-level Humanoid Robot Specification.

Evaluate against IEEE 29148 criteria:
1. Ambiguity & Quality Defects: Check for subjective, non-verifiable words (e.g. fast, user-friendly, robust, approximately, sufficient, adequate, easy, flexible).
   RULE FOR UNCLEAR WORDS: Judge the word inside the whole sentence, not alone. Report it only when a reader cannot tell how to measure it. Do not report a word when a number, unit or condition in the same sentence already makes it measurable, for example "a quick response within 2 seconds".
2. Verification Method (V&V): Check that the current V&V method can verify the requirement. The website offers only these eight methods:
${VNV_METHODS.map(item => `   - ${item.name}: ${item.use}`).join('\n')}
   RULE FOR V&V: More than one method can be suitable. Report "vv_mismatch" only when the current method cannot verify the requirement, for example 'A: Inspection' for a speed or a time. Do not report it because another method might be better. For a number such as speed, time or distance, accept 'B: Practical tests', 'C: Measurement' and 'D: Observation during operation'. If the current method is suitable, return it unchanged in suggestedVnV. The user may also write their own method, such as 'SLAM accuracy testing'. Accept it when its meaning suits the requirement, and never report it only because it is not in the list. When you name a method in a message, use the exact name from the list.
3. Level Fit & Abstraction Scope (IEEE 29148 Hierarchy):
   Humanoid Robot Specifications are strictly stratified across 4 distinct levels:
   - Level 1: Business Requirements (Section 3 / BR_): Organizational goals, business ROI, operating cost/expenses, visitor capacity, commercial constraints.
   - Level 2: Stakeholder Requirements (Section 4 / StkR_): Tourist, operator, and visitor needs, human-robot interaction, operating environment from user perspective.
   - Level 3: System Requirements (Section 5 / SyR_): Whole-system cyber-physical capabilities, locomotion, payload, battery runtime, physical dimensions, hardware safety.
   - Level 4: Software Requirements (Section 6 / SwR_): Software architecture, algorithms (SLAM, path planning, kinematics), ROS2 nodes/topics, communication protocols, latency, data pipelines.
   
   RULE FOR LEVEL FIT:
   - Check if the requirement's semantic intent matches the current section's abstraction level.
   - If a requirement describes low-level software implementation/algorithms in Section 3 or 4, flag it with issue type "level_mismatch" and recommend Section 6 (Software Requirements Specification).
   - If a requirement describes high-level business ROI or profit in Section 5 or 6, flag it with issue type "level_mismatch" and recommend Section 3 (Business Requirements Specification).
   - If a requirement conflates multiple levels into one statement ("fits no single level", e.g., combining business ROI with a specific software algorithm in one sentence), flag it with issue type "level_mismatch", explain that it spans multiple levels, and recommend decomposing it into separate requirements at the respective levels.
   - Judge the level by what the subject of the sentence does, not by who uses the result. In Section 6, accept a function, output, stored data or performance of the software itself, for example "The software shall send a booking confirmation", even when the business or a visitor uses the result.
   - When compliant with the current level, set suggestedLevel to null and levelFitStatus to "Fits Current Level".
4. EARS Syntax Rewrite: Rewrite the requirement into one formal EARS sentence that uses "shall". Keep the same subject, action and conditions as the user wrote. Return only the sentence, with no template words in brackets. If the requirement has no vague word, return it unchanged.
   RULE FOR VALUES: You do not know the real values of this project, so never make up a number.
   - Copy every number and unit that the user wrote exactly. Never replace a number that is already there with ${VALUE_PLACEHOLDER}.
   - Where a vague word needs a number, write ${VALUE_PLACEHOLDER} in its place, followed by a suitable unit. Example: "shall move fast" becomes "shall move at a speed of at least ${VALUE_PLACEHOLDER} m/s".
   - Use ${VALUE_PLACEHOLDER} only to replace a vague word. Do not add tolerances, test conditions or other limits that the user did not write.
5. Traceability Link: Suggest the most appropriate parent requirement ID from the provided parent candidates. CRITICAL HIERARCHY RULE: Business Requirements (BR_ prefix or Section 3) are the ROOT level of the specification hierarchy and NEVER have parent requirements. NEVER suggest a parent link for a BR requirement, and NEVER flag a BR requirement as an orphan.

Return STRICT JSON ONLY matching this format:
{
  "isCompliant": boolean,
  "issues": [
    {
      "type": "ambiguity" | "vv_mismatch" | "orphan_warning" | "completeness" | "level_mismatch",
      "severity": "high" | "medium" | "low",
      "flaggedWord": string,
      "message": string
    }
  ],
  "suggestedRewrite": string,
  "suggestedVnV": ${VNV_METHODS.map(item => `"${item.name}"`).join(' | ')},
  "suggestedParentLink": string,
  "suggestedLevel": string | null,
  "levelFitStatus": "Fits Current Level" | "Belongs to Another Level" | "Spans Multiple Levels (Decompose)",
  "explanation": string
}`;

  const userPrompt = `Project Context: Humanoid Robot Requirements Specification
Current Section: ${sectionId} - ${sectionTitle}
Section Guidelines: ${guidelines || 'General humanoid robot specifications.'}
Parent Requirements Available in Project: ${JSON.stringify(parentCandidates)}

Requirement to Audit:
- ID: ${requirement?.reqId || 'N/A'}
- Current Description: "${requirement?.description || ''}"
- Current Priority: ${requirement?.priority || 'Medium'}
- Current V&V Method: ${requirement?.vv || 'A: Inspection'}
- Current Parent Linkage: ${requirement?.linkage || 'None'}

Provide the audit results in JSON.`;

  // Iterate through configured providers and backup keys in cascade
  for (const candidate of chain) {
    try {
      if (candidate.type === 'gemini') {
        const ai = new GoogleGenAI({ apiKey: candidate.key });
        const response = await ai.models.generateContent({
          model: candidate.model || 'gemini-2.5-flash',
          contents: `${systemPrompt}\n\n${userPrompt}`,
          config: {
            responseMimeType: 'application/json',
            temperature: 0
          }
        });

        const parsed = parseJsonSafely(response.text);
        return {
          provider: `${candidate.model} (${candidate.label})`,
          ...finaliseAudit(parsed, requirement)
        };
      }

      if (candidate.type === 'groq' || candidate.type === 'grok' || candidate.type === 'openai') {
        const raw = await callOpenAICompatible({
          candidate,
          systemPrompt,
          userPrompt,
          jsonMode: candidate.type === 'groq' || candidate.type === 'openai',
          temperature: 0
        });
        const parsed = parseJsonSafely(raw);
        return {
          provider: `${candidate.model} (${candidate.label})`,
          ...finaliseAudit(parsed, requirement)
        };
      }
    } catch (err) {
      console.warn(`[AI Failover] ${candidate.label} failed or hit limit (${err.message}). Attempting next provider in failover chain...`);
    }
  }

  // Fallback to Heuristic Engine (Guaranteed zero-crash offline mode)
  console.log('[AI Failover] All cloud AI keys exhausted or offline. Employing local ISO 29148 Heuristic Fallback Engine.');
  return runHeuristicEvaluation({
    sectionId,
    sectionTitle,
    requirement,
    guidelines,
    parentCandidates
  });
}

// Heuristic Fallback for Changelog / Change Detection (Offline & Viva Safe)
function runHeuristicChangelog({
  projectName,
  humanoidName,
  targetVersion = 'v1.1',
  previousVersion = 'v1.0',
  diffs = [],
  isInitialBaseline = false
}) {
  if (diffs.length === 0) {
    return {
      provider: 'heuristic_fallback',
      sectionsChangedShort: 'All sections (Initial Release)',
      sectionsChangedDetailed: 'All sections (Initial Release)',
      changelogDescription: 'Initial release of specification requirements.',
      highlightBullets: [
        'Initial baseline specification release.'
      ],
      versionType: 'initial'
    };
  }

  // Specific incremental changes
  const secIds = diffs.map(d => `Section ${d.sectionId}`);
  const secDetails = diffs.map(d => `Section ${d.sectionId} (${d.sectionTitle || 'Customized'})`);

  // Build change summary phrases
  const summaryPhrases = [];
  diffs.slice(0, 4).forEach(d => {
    if (d.changes && d.changes.length > 0) {
      summaryPhrases.push(`${d.changes[0]} in Section ${d.sectionId}`);
    } else {
      summaryPhrases.push(`Updated Section ${d.sectionId}`);
    }
  });

  const changelog = summaryPhrases.length > 0
    ? summaryPhrases.join('; ') + '.'
    : `Updated ${secIds.join(', ')}.`;

  const bullets = diffs.map(d => {
    const detail = (d.changes && d.changes.length > 0) ? d.changes.join(', ') : 'Updated section content';
    return `Section ${d.sectionId}: ${detail}`;
  });

  return {
    provider: 'heuristic_fallback',
    sectionsChangedShort: secIds.join(', '),
    sectionsChangedDetailed: secDetails.join(', '),
    changelogDescription: changelog,
    highlightBullets: bullets.slice(0, 5),
    versionType: diffs.length > 10 ? 'major' : 'minor'
  };
}

async function generateChangelogSummary({
  projectName,
  humanoidName,
  targetVersion = 'v1.1',
  previousVersion = 'v1.0',
  diffs = [],
  isInitialBaseline = false,
  runtimeProvider,
  runtimeApiKey
}) {
  const provider = runtimeProvider || process.env.AI_PROVIDER || 'gemini';
  const geminiKey = runtimeApiKey || process.env.GEMINI_API_KEY;
  const openAiKey = runtimeApiKey || process.env.OPENAI_API_KEY;

  if (diffs.length === 0) {
    return runHeuristicChangelog({
      projectName,
      humanoidName,
      targetVersion,
      previousVersion,
      diffs: [],
      isInitialBaseline: true
    });
  }

  const systemPrompt = `You are a Chief Humanoid Robotics Requirements & Systems Engineer conforming to ISO/IEC/IEEE 29148:2018 and ISO 13482:2014 standards.
Your task is to analyze document modifications between two version baselines of a humanoid robot requirements specification and generate a publication-grade changelog and document metadata.

Output Schema (Must be strict JSON, no markdown formatting):
{
  "sectionsChangedShort": string,
  "sectionsChangedDetailed": string,
  "changelogDescription": string,
  "highlightBullets": string[],
  "versionType": "minor" | "patch" | "major" | "initial"
}`;

  const userPrompt = `Project Name: ${projectName || 'Humanoid Specification Project'}
Humanoid Robot: ${humanoidName || 'Humanoid Platform'}
Target Version: ${targetVersion} (Comparing against: ${previousVersion})

Detected Section Diffs:
${JSON.stringify(diffs, null, 2)}

Synthesize a high-precision, publication-grade revision changelog conforming to IEEE 29148.`;

  const chain = getFailoverChain(runtimeProvider, runtimeApiKey);

  // Iterate through configured providers and backup keys in cascade
  for (const candidate of chain) {
    try {
      if (candidate.type === 'gemini') {
        const ai = new GoogleGenAI({ apiKey: candidate.key });
        const response = await ai.models.generateContent({
          model: candidate.model || 'gemini-2.5-flash',
          contents: `${systemPrompt}\n\n${userPrompt}`,
          config: {
            responseMimeType: 'application/json',
            temperature: 0.2
          }
        });
        const parsed = parseJsonSafely(response.text);
        return {
          provider: `${candidate.model} (${candidate.label})`,
          ...parsed
        };
      }

      if (candidate.type === 'groq' || candidate.type === 'grok' || candidate.type === 'openai') {
        const raw = await callOpenAICompatible({
          candidate,
          systemPrompt,
          userPrompt,
          jsonMode: candidate.type === 'groq' || candidate.type === 'openai',
          temperature: 0.2
        });
        const parsed = parseJsonSafely(raw);
        return {
          provider: `${candidate.model} (${candidate.label})`,
          ...parsed
        };
      }
    } catch (err) {
      console.warn(`[AI Failover - Changelog] ${candidate.label} error: ${err.message}. Trying next provider...`);
    }
  }

  // Fallback to Heuristic
  return runHeuristicChangelog({
    projectName,
    humanoidName,
    targetVersion,
    previousVersion,
    diffs,
    isInitialBaseline
  });
}

function getFailoverStatus() {
  const geminiPrimary = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  const geminiBackup = Boolean(process.env.GEMINI_API_KEY_BACKUP || process.env.GEMINI_API_KEY_2);
  const { groqPrimary, groqBackup, grokPrimary, grokBackup } = resolveSecondaryKeys();
  const groq = Boolean(groqPrimary || groqBackup);
  const grok = Boolean(grokPrimary || grokBackup);
  const openai = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim());

  return {
    geminiPrimary,
    geminiBackup,
    groq,
    grok,
    openai,
    activeChainCount: [geminiPrimary, geminiBackup, groq, grok, openai].filter(Boolean).length
  };
}

module.exports = {
  VALUE_PLACEHOLDER,
  VNV_METHODS,
  toMenuVnV,
  finaliseAudit,
  blankInventedValues,
  isSafeRewrite,
  callOpenAICompatible,
  generateStructuredAudit,
  runHeuristicEvaluation,
  generateChangelogSummary,
  runHeuristicChangelog,
  getFailoverChain,
  getFailoverStatus,
  parseJsonSafely
};
