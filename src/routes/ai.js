'use strict';

/**
 * DEVNEXUS TECH — Central AI Brain & Intelligence API Routes.
 */

const express = require('express');
const { config, isRealSecret } = require('../config');
const { get, run, nowIso, serializeInquiry } = require('../db');
const { rateLimit, requireAdmin, sanitizeText, logAudit } = require('../security');
const { qualifyLead, draftClientReply, projectRequirementAssistant } = require('../services/aiService');
const { executeCentralBrain } = require('../services/centralBrainService');
const { requestHandover, resolveHandover, getAiSettings } = require('../services/supabaseService');

const router = express.Router();

router.post('/chat', rateLimit({ maxRequests: 30, windowSeconds: 300, scope: 'ai_chat' }), async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const message = sanitizeText(body.message, 1500);
  const channel = sanitizeText(body.channel || 'website', 20);
  const sessionId = sanitizeText(body.session_id || body.sessionId || '', 120);
  const userName = sanitizeText(body.user_name || body.userName || 'Visitor', 80);

  if (!message) return res.status(400).json({ success: false, error: 'Message is required.' });

  const result = await executeCentralBrain({
    message,
    channel,
    externalId: sessionId || null,
    userName,
    clientEmail: body.email ? sanitizeText(body.email, 150) : null,
    clientPhone: body.phone ? sanitizeText(body.phone, 40) : null,
  });

  if (!result.configured) {
    return res.json({
      success: false,
      configured: false,
      mode: 'pending_configuration',
      reply: result.reply,
      message: 'Live LLM inference is pending OpenAI or Gemini API key configuration on the server.',
      conversation_id: result.conversation_id,
      suggested_prompts: result.suggested_prompts || [],
    });
  }

  return res.json({
    success: true,
    configured: true,
    provider: result.provider,
    reply: result.reply,
    mode: result.mode,
    conversation_id: result.conversation_id,
    is_ai_paused: Boolean(result.is_ai_paused),
    suggested_prompts: result.suggested_prompts || [],
  });
});

router.post('/handover', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const convoId = sanitizeText(body.conversation_id, 80);
  const action = sanitizeText(body.action || 'takeover', 20);
  const channel = sanitizeText(body.channel || 'website', 20);
  const reason = sanitizeText(body.reason || 'Customer requested live engineer', 300);

  if (!convoId) return res.status(400).json({ success: false, error: 'conversation_id is required.' });

  if (action === 'takeover') {
    const handoverReq = await requestHandover(convoId, channel, reason, 'customer');
    return res.json({
      success: true,
      action: 'takeover',
      is_ai_enabled: false,
      message: 'Human takeover initiated. Shabeer Ahmed has been notified.',
      handover_id: handoverReq.id,
    });
  }

  if (action === 'release') {
    await resolveHandover(body.handover_id || '', convoId);
    return res.json({
      success: true,
      action: 'release',
      is_ai_enabled: true,
      message: 'DevNexus AI Assistant resumed on conversation.',
    });
  }

  return res.status(400).json({ success: false, error: `Unknown action: ${action}` });
});

router.get('/settings', async (_req, res) => {
  const settings = await getAiSettings();
  const hasOpenai = isRealSecret(config.OPENAI_API_KEY);
  const hasGemini = isRealSecret(config.GEMINI_API_KEY);
  return res.json({
    success: true,
    configured: hasOpenai || hasGemini,
    identity_name: settings.identity_name || 'DevNexus AI — Business & Engineering Consultant',
    welcome_message: settings.welcome_message,
    standard_intro: settings.standard_intro,
    supported_modes: [
      { id: 'consultant', name: 'Mode A: Business Consultant' },
      { id: 'general', name: 'Mode B: General Knowledge Assistant' },
      { id: 'educational', name: 'Mode C: Educational Assistant' },
      { id: 'programming', name: 'Mode D: Programming Assistant' },
      { id: 'support', name: 'Mode E: Customer Support Assistant' },
    ],
    languages: ['English', 'Urdu', 'Roman Urdu'],
  });
});

router.post('/project-assistant', rateLimit({ maxRequests: 15, windowSeconds: 300, scope: 'ai_project_assistant' }), async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const brief = sanitizeText(body.brief, 2000);
  const serviceType = sanitizeText(body.service_type || 'Custom Software Development', 120);
  if (brief.length < 10) {
    return res.status(400).json({ success: false, error: 'Provide at least 10 characters describing your idea.' });
  }

  const result = await projectRequirementAssistant(brief, serviceType);
  if (!result.configured) {
    return res.json({
      success: false,
      configured: false,
      mode: 'pending_configuration',
      message: 'AI Requirement Assistant requires OPENAI_API_KEY or GEMINI_API_KEY configured on the server.',
    });
  }
  if (!result.analysis) {
    return res.status(502).json({ success: false, configured: true, error: result.error });
  }
  return res.json({ success: true, configured: true, provider: result.provider, analysis: result.analysis });
});

router.post('/qualify-lead', requireAdmin, async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const inquiryId = parseInt(body.inquiry_id, 10);
  if (!inquiryId) return res.status(400).json({ success: false, error: 'inquiry_id is required.' });

  const row = await get('SELECT * FROM inquiries WHERE id = ?', [inquiryId]);
  if (!row) return res.status(404).json({ success: false, error: 'Inquiry not found.' });

  const result = await qualifyLead(serializeInquiry(row, false));
  if (!result.configured) {
    return res.status(503).json({ success: false, configured: false, error: result.error });
  }

  const qual = result.qualification || {};
  const score = Number.isInteger(qual.score) ? Math.max(0, Math.min(100, qual.score)) : row.lead_score;
  const summary = qual.summary ? String(qual.summary).slice(0, 1500) : row.ai_summary;
  await run('UPDATE inquiries SET lead_score = ?, ai_summary = ?, updated_at = ? WHERE id = ?', [score, summary, nowIso(), inquiryId]);
  const updated = await get('SELECT * FROM inquiries WHERE id = ?', [inquiryId]);

  await logAudit(req, 'ai_lead_qualified', `inquiry:${inquiryId}`, { provider: result.provider, score });
  return res.json({
    success: true,
    configured: true,
    provider: result.provider,
    qualification: qual,
    inquiry: serializeInquiry(updated, true),
  });
});

router.post('/draft-reply', requireAdmin, async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const inquiryId = parseInt(body.inquiry_id, 10);
  const tone = sanitizeText(body.tone || 'professional', 40);
  if (!inquiryId) return res.status(400).json({ success: false, error: 'inquiry_id is required.' });

  const row = await get('SELECT * FROM inquiries WHERE id = ?', [inquiryId]);
  if (!row) return res.status(404).json({ success: false, error: 'Inquiry not found.' });

  const result = await draftClientReply(serializeInquiry(row, false), tone);
  if (!result.configured) return res.status(503).json({ success: false, configured: false, error: result.error });
  if (!result.text) return res.status(502).json({ success: false, configured: true, error: result.error });

  return res.json({ success: true, configured: true, provider: result.provider, draft: result.text });
});

module.exports = router;
