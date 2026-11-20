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
  if (hasNumericalMetric && currentVnV.includes('Inspection')) {
    issues.push({
      type: 'vv_mismatch',
      severity: 'high',
      flaggedWord: currentVnV,
      message: "Inspection cannot empirically measure numerical/dynamic metrics. Verification method should be 'Test' or 'Analysis'."
    });
    suggestedVnV = 'B: Test';
  } else if (!hasNumericalMetric && (lowerDesc.includes('label') || lowerDesc.includes('color') || lowerDesc.includes('dimension') || lowerDesc.includes('marking')) && currentVnV.includes('Test')) {
    issues.push({
      type: 'vv_mismatch',
      severity: 'medium',
      flaggedWord: currentVnV,
      message: "Physical aesthetics, markings, and dimensions are typically verified by 'Inspection'."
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
      .replace(/\bmove fast\b/gi, 'achieve a nominal forward walking velocity of ≥ 1.0 m/s')
      .replace(/\buser-friendly\b/gi, 'interactive with visual and auditory feedback')
      .replace(/\brobust\b/gi, 'operational with MTBF ≥ 500 hours')
      .replace(/\bapproximately\b/gi, 'within a tolerance of ±5%');

    if (!/\bshall\b/i.test(clean)) {
      clean = clean.replace(/^(the\s+[^]+?\s+)(is|will|must|should|can)/i, '$1shall');
    }
    suggestedRewrite = clean;
  }

  const isCompliant = issues.length === 0;
  const healthScore = Math.max(20, 100 - (issues.length * 25));

  return {
    provider: 'heuristic_fallback',
    isCompliant,
    healthScore,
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
 * Builds the prioritized chain of AI providers and fallback keys
 */
function getFailoverChain(runtimeProvider, runtimeApiKey) {
  const preferred = runtimeProvider || process.env.AI_PROVIDER || 'gemini';
  const geminiPrimary = process.env.GEMINI_API_KEY;
  const geminiBackup = process.env.GEMINI_API_KEY_BACKUP || process.env.GEMINI_API_KEY_2;
  const grokKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
  const grokBackup = process.env.GROK_API_KEY_BACKUP;
  const openAiKey = process.env.OPENAI_API_KEY;

  const candidates = [];

  // If user provided a specific runtime key in request, try it first
  if (runtimeApiKey && runtimeApiKey.trim()) {
    const type = runtimeProvider || 'gemini';
    candidates.push({
      type,
      key: runtimeApiKey.trim(),
      label: `Runtime ${type.toUpperCase()} Key`,
      baseURL: type === 'grok' ? 'https://api.x.ai/v1' : undefined,
      model: type === 'grok' ? 'grok-2-latest' : (type === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash')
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
    grok_primary: grokKey ? {
      type: 'grok',
      key: grokKey.trim(),
      baseURL: 'https://api.x.ai/v1',
      model: 'grok-2-latest',
      label: 'xAI Grok (Primary Key)'
    } : null,
    grok_backup: grokBackup ? {
      type: 'grok',
      key: grokBackup.trim(),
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
  if (preferred === 'grok') {
    if (pool.grok_primary) candidates.push(pool.grok_primary);
    if (pool.grok_backup) candidates.push(pool.grok_backup);
    if (pool.gemini_primary) candidates.push(pool.gemini_primary);
    if (pool.gemini_backup) candidates.push(pool.gemini_backup);
    if (pool.openai) candidates.push(pool.openai);
  } else if (preferred === 'openai' || preferred === 'gpt') {
    if (pool.openai) candidates.push(pool.openai);
    if (pool.grok_primary) candidates.push(pool.grok_primary);
    if (pool.gemini_primary) candidates.push(pool.gemini_primary);
    if (pool.gemini_backup) candidates.push(pool.gemini_backup);
  } else {
    // Default: Gemini primary -> Gemini backup -> Grok -> OpenAI
    if (pool.gemini_primary) candidates.push(pool.gemini_primary);
    if (pool.gemini_backup) candidates.push(pool.gemini_backup);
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
2. Verification Method (V&V): Ensure the V&V method (Inspection, Test, Demonstration, Analysis) matches the claim (e.g. numerical rates and speed require 'B: Test', not 'A: Inspection').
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
   - When compliant with the current level, set suggestedLevel to null and levelFitStatus to "Fits Current Level".
4. EARS Syntax Rewrite: Rewrite the requirement into formal EARS syntax ("The [Sub-system] shall [action] [under conditions/triggers]") with explicit quantitative bounds.
5. Traceability Link: Suggest the most appropriate parent requirement ID from the provided parent candidates. CRITICAL HIERARCHY RULE: Business Requirements (BR_ prefix or Section 3) are the ROOT level of the specification hierarchy and NEVER have parent requirements. NEVER suggest a parent link for a BR requirement, and NEVER flag a BR requirement as an orphan.

Return STRICT JSON ONLY matching this format:
{
  "isCompliant": boolean,
  "healthScore": number (0 to 100),
  "issues": [
    {
      "type": "ambiguity" | "vv_mismatch" | "orphan_warning" | "completeness" | "level_mismatch",
      "severity": "high" | "medium" | "low",
      "flaggedWord": string,
      "message": string
    }
  ],
  "suggestedRewrite": string,
  "suggestedVnV": "A: Inspection" | "B: Test" | "C: Demonstration" | "D: Analysis",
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
            temperature: 0.2
          }
        });

        const parsed = parseJsonSafely(response.text);
        return {
          provider: `${candidate.model} (${candidate.label})`,
          ...parsed
        };
      }

      if (candidate.type === 'grok') {
        const grok = new OpenAI({
          apiKey: candidate.key,
          baseURL: candidate.baseURL || 'https://api.x.ai/v1'
        });
        const completion = await grok.chat.completions.create({
          model: candidate.model || 'grok-2-latest',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.2
        });

        const parsed = parseJsonSafely(completion.choices[0].message.content);
        return {
          provider: `${candidate.model} (${candidate.label})`,
          ...parsed
        };
      }

      if (candidate.type === 'openai') {
        const openai = new OpenAI({ apiKey: candidate.key });
        const completion = await openai.chat.completions.create({
          model: candidate.model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          response_format: { type: 'json_object' },
          temperature: 0.2
        });

        const parsed = parseJsonSafely(completion.choices[0].message.content);
        return {
          provider: `${candidate.model} (${candidate.label})`,
          ...parsed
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

      if (candidate.type === 'grok') {
        const grok = new OpenAI({
          apiKey: candidate.key,
          baseURL: candidate.baseURL || 'https://api.x.ai/v1'
        });
        const completion = await grok.chat.completions.create({
          model: candidate.model || 'grok-2-latest',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.2
        });
        const parsed = parseJsonSafely(completion.choices[0].message.content);
        return {
          provider: `${candidate.model} (${candidate.label})`,
          ...parsed
        };
      }

      if (candidate.type === 'openai') {
        const openai = new OpenAI({ apiKey: candidate.key });
        const completion = await openai.chat.completions.create({
          model: candidate.model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          response_format: { type: 'json_object' },
          temperature: 0.2
        });
        const parsed = parseJsonSafely(completion.choices[0].message.content);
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
  const grok = Boolean((process.env.GROK_API_KEY && process.env.GROK_API_KEY.trim()) || (process.env.XAI_API_KEY && process.env.XAI_API_KEY.trim()));
  const openai = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim());

  return {
    geminiPrimary,
    geminiBackup,
    grok,
    openai,
    activeChainCount: [geminiPrimary, geminiBackup, grok, openai].filter(Boolean).length
  };
}

module.exports = {
  generateStructuredAudit,
  runHeuristicEvaluation,
  generateChangelogSummary,
  runHeuristicChangelog,
  getFailoverChain,
  getFailoverStatus,
  parseJsonSafely
};
