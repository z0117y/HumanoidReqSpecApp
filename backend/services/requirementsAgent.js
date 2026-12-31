/**
 * ============================================================================
 * RoboSpec AI Agent Service
 * ============================================================================
 * Autonomous Requirements Engineering Agent for Humanoid Robots.
 * Integrates IEEE 29148 standards, in-memory caching, and section guidelines.
 * ============================================================================
 */

const { generateStructuredAudit, generateChangelogSummary, getFailoverChain, callOpenAICompatible, VALUE_PLACEHOLDER, VNV_METHODS } = require('./aiProvider');
const fs = require('fs');
const path = require('path');

// Load section guidelines lookup
let guidelinesMap = {};
try {
  const dataPath = path.join(__dirname, '../data/guidelinesMap.json');
  if (fs.existsSync(dataPath)) {
    guidelinesMap = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  }
} catch (e) {
  console.warn('[RoboSpec Agent] Failed to load guidelinesMap.json:', e.message);
}

// In-Memory Result Cache (Key: section + ID + V&V + link + text)
const auditCache = new Map();
const MAX_CACHE_SIZE = 500;

// Safety limit for one Copilot request, far above the length of a normal section
const MAX_SECTION_CHARS = 60000;

function generateCacheKey(sectionId, requirement) {
  const desc = (requirement?.description || '').trim();
  const vv = requirement?.vv || '';
  const id = requirement?.reqId || '';
  const link = requirement?.linkage || '';
  return `${sectionId}:${id}:${vv}:${link}:${desc}`;
}

/**
 * Scan a single requirement (used by the debounced background auto-scanner)
 */
async function scanRequirement({
  sectionId,
  sectionTitle,
  requirement,
  guidelines,
  parentCandidates = [],
  runtimeProvider,
  runtimeApiKey
}) {
  const desc = (requirement?.description || '').trim();
  
  // If the description is too short to evaluate meaningfully, return clean idle status
  if (desc.length < 5) {
    return {
      isCompliant: true,
      issues: [],
      suggestedRewrite: desc,
      suggestedVnV: requirement?.vv || 'A: Inspection',
      suggestedParentLink: requirement?.linkage || '',
      suggestedLevel: null,
      levelFitStatus: 'Fits Current Level',
      explanation: 'Text too short for full specification analysis.'
    };
  }

  // A rewrite was applied but its blank is not filled in yet, so the requirement is not complete
  if (desc.toLowerCase().includes(VALUE_PLACEHOLDER)) {
    return {
      provider: 'placeholder_check',
      isCompliant: false,
      issues: [{
        type: 'completeness',
        severity: 'high',
        flaggedWord: VALUE_PLACEHOLDER,
        message: `Replace ${VALUE_PLACEHOLDER} with the real value for your project. The requirement will then be checked again.`
      }],
      suggestedRewrite: '',
      suggestedVnV: requirement?.vv || 'A: Inspection',
      suggestedParentLink: requirement?.linkage || '',
      suggestedLevel: null,
      levelFitStatus: 'Fits Current Level',
      explanation: 'The requirement still has a blank value.'
    };
  }

  // Check in-memory cache
  const cacheKey = generateCacheKey(sectionId, requirement);
  if (auditCache.has(cacheKey)) {
    return {
      ...auditCache.get(cacheKey),
      cached: true
    };
  }

  // Lookup guideline if not provided
  let activeGuideline = guidelines;
  if (!activeGuideline && sectionId && guidelinesMap[sectionId]) {
    activeGuideline = guidelinesMap[sectionId].guidelines;
  }

  const result = await generateStructuredAudit({
    sectionId,
    sectionTitle,
    requirement,
    guidelines: activeGuideline,
    parentCandidates,
    runtimeProvider,
    runtimeApiKey
  });

  // Do not store an answer from the backup rules, so the next check can use the online AI again
  if (result.provider === 'heuristic_fallback') return result;

  // Store in cache
  if (auditCache.size >= MAX_CACHE_SIZE) {
    // Evict oldest entries
    const firstKey = auditCache.keys().next().value;
    auditCache.delete(firstKey);
  }
  auditCache.set(cacheKey, result);

  return result;
}

/**
 * Chat Copilot query for guided Q&A and drafting assistance with automatic failover
 */
async function chatCopilot({
  message,
  sectionId,
  sectionTitle,
  sectionContent = '',
  currentRequirements = [],
  runtimeProvider,
  runtimeApiKey
}) {
  const { GoogleGenAI } = require('@google/genai');

  let activeGuideline = '';
  if (sectionId && guidelinesMap[sectionId]) {
    activeGuideline = guidelinesMap[sectionId].guidelines;
  }

  const cleanNarrative = (sectionContent || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const narrativeForAI = cleanNarrative.length > MAX_SECTION_CHARS
    ? `${cleanNarrative.slice(0, MAX_SECTION_CHARS)} (The text is cut here because it is too long. Do not report later parts as missing.)`
    : cleanNarrative;

  const systemPrompt = `You are HumanoidReqSpec Copilot, an expert Requirements & Systems Engineering assistant for Humanoid Robotics conforming to ISO/IEC/IEEE 29148:2018 and ISO 13482:2014 standards.
You assist robotics engineers in drafting, auditing, and refining BOTH Section Narrative Content (rich-text descriptions, background, operational context) and Granular Requirements Tables.

Current Context:
- Section: ${sectionId || 'General'} - ${sectionTitle || 'Overview'}
- Official Guidelines for this Section: ${activeGuideline || 'General humanoid robotics specifications.'}
- Current Section Written Narrative: "${narrativeForAI || '(No narrative written yet in this section)'}"
- Existing Requirements in Table: ${JSON.stringify(currentRequirements)}

How to assist:
1. If the user asks to DRAFT or EXPAND SECTION NARRATIVE:
   Provide 2-3 formal, publication-grade engineering paragraphs detailing background, operational constraints, and technical context conforming to IEEE 29148. Be descriptive and tailored to humanoid robotics.
2. If the user asks to POLISH or ELEVATE SECTION TEXT:
   Review the current written narrative, eliminate passive or informal wording, strengthen technical terminology, and ensure measurable rigor.
3. If the user asks to CHECK SECTION COMPLETENESS:
   Directly compare the current written text against the official section guidelines, highlighting what key aspects are adequately addressed and what critical engineering details are missing.
4. If the user asks for REQUIREMENTS:
   Provide well-formed EARS syntax ("The humanoid shall [action]..."), with Priority and one V&V method. Use the exact name from this list: ${VNV_METHODS.map(item => item.name).join('; ')}.
5. Format cleanly using markdown (bold terms, bullet points, and brief headers). Keep tone authoritative and helpful.`;

  const chain = getFailoverChain(runtimeProvider, runtimeApiKey);

  for (const candidate of chain) {
    try {
      if (candidate.type === 'gemini') {
        const ai = new GoogleGenAI({ apiKey: candidate.key });
        const response = await ai.models.generateContent({
          model: candidate.model || 'gemini-2.5-flash',
          contents: `${systemPrompt}\n\nUser Question: ${message}`,
          config: { temperature: 0.3 }
        });
        return { reply: response.text, provider: `${candidate.model} (${candidate.label})` };
      }

      if (candidate.type === 'groq' || candidate.type === 'grok' || candidate.type === 'openai') {
        const reply = await callOpenAICompatible({
          candidate,
          systemPrompt,
          userPrompt: message,
          jsonMode: false,
          temperature: 0.3
        });
        return { reply, provider: `${candidate.model} (${candidate.label})` };
      }
    } catch (err) {
      console.warn(`[AI Failover - Copilot] ${candidate.label} error: ${err.message}. Attempting next provider...`);
    }
  }

  // Offline fallback answer
  return {
    reply: `I am currently running in Offline Assistance Mode. For Section ${sectionId} (${sectionTitle}), standard IEEE 29148 recommendations dictate formulating requirements with quantifiable metrics (e.g. forward walking speed ≥ 1.0 m/s, pan-tilt head range of motion ±90° pan and ±45° tilt). Verification should be set to 'Test' for dynamic kinematic behavior. (To activate full generative answers, configure GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY in backend/.env).`,
    provider: 'heuristic_fallback'
  };
}

module.exports = {
  scanRequirement,
  chatCopilot,
  generateChangelogSummary,
  getGuidelineForSection: (id) => guidelinesMap[id]?.guidelines || ''
};
