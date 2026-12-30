/**
 * ============================================================================
 * Agent Express Routes (/api/agent)
 * ============================================================================
 */

const express = require('express');
const router = express.Router();
const { scanRequirement, chatCopilot, generateChangelogSummary } = require('../services/requirementsAgent');
const { getFailoverStatus } = require('../services/aiProvider');
const { requireSupabaseAuth, createRateLimiter } = require('../middleware/security');

const agentRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  label: 'AI Agent'
});

router.use(requireSupabaseAuth, agentRateLimiter);

// GET /api/agent/status
router.get('/status', (req, res) => {
  const provider = process.env.AI_PROVIDER || 'gemini';
  const status = getFailoverStatus();

  let activeMode = 'offline_heuristic';
  if (status.geminiPrimary) activeMode = 'gemini-2.5-flash';
  else if (status.groq) activeMode = (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim();
  else if (status.grok) activeMode = 'grok-2-latest';
  else if (status.openai) activeMode = 'gpt-4o-mini';

  res.json({
    status: 'online',
    provider,
    activeMode,
    hasGeminiKey: status.geminiPrimary,
    hasGeminiBackupKey: status.geminiBackup,
    hasGroqKey: status.groq,
    hasGrokKey: status.grok,
    hasOpenAiKey: status.openai,
    activeProviderCount: status.activeChainCount,
    failoverEnabled: true,
    standards: ['ISO/IEC/IEEE 29148:2018', 'ISO 13482:2014']
  });
});

// POST /api/agent/scan-requirement
router.post('/scan-requirement', async (req, res) => {
  try {
    const {
      sectionId,
      sectionTitle,
      requirement,
      guidelines,
      parentCandidates,
      runtimeProvider,
      runtimeApiKey
    } = req.body;

    if (!requirement) {
      return res.status(400).json({ error: 'Missing requirement object in request body.' });
    }

    const auditResult = await scanRequirement({
      sectionId,
      sectionTitle,
      requirement,
      guidelines,
      parentCandidates,
      runtimeProvider,
      runtimeApiKey
    });

    res.json(auditResult);
  } catch (error) {
    console.error('[Agent Route Error /scan-requirement]:', error);
    res.status(500).json({
      error: 'Failed to process requirement audit.',
      details: error.message
    });
  }
});

// POST /api/agent/chat-copilot
router.post('/chat-copilot', async (req, res) => {
  try {
    const {
      message,
      sectionId,
      sectionTitle,
      sectionContent,
      currentRequirements,
      runtimeProvider,
      runtimeApiKey
    } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required for copilot.' });
    }

    const copilotReply = await chatCopilot({
      message,
      sectionId,
      sectionTitle,
      sectionContent,
      currentRequirements,
      runtimeProvider,
      runtimeApiKey
    });

    res.json(copilotReply);
  } catch (error) {
    console.error('[Agent Route Error /chat-copilot]:', error);
    res.status(500).json({
      error: 'Failed to process copilot query.',
      details: error.message
    });
  }
});

// POST /api/agent/summarize-changes
router.post('/summarize-changes', async (req, res) => {
  try {
    const {
      projectName,
      humanoidName,
      targetVersion,
      previousVersion,
      diffs,
      diffAnalysis,
      isInitialBaseline,
      runtimeProvider,
      runtimeApiKey
    } = req.body;

    const resolvedDiffs = diffs || diffAnalysis?.diffs || [];
    const resolvedInitialBaseline = isInitialBaseline !== undefined 
      ? Boolean(isInitialBaseline) 
      : Boolean(diffAnalysis?.isInitialBaseline);

    const result = await generateChangelogSummary({
      projectName,
      humanoidName,
      targetVersion,
      previousVersion,
      diffs: resolvedDiffs,
      isInitialBaseline: resolvedInitialBaseline,
      runtimeProvider,
      runtimeApiKey
    });

    res.json(result);
  } catch (error) {
    console.error('[Agent Route Error /summarize-changes]:', error);
    res.status(500).json({
      error: 'Failed to generate changelog summary.',
      details: error.message
    });
  }
});

module.exports = router;
