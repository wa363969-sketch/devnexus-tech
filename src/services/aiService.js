'use strict';

/**
 * DEVNEXUS TECH — Server-Side AI Services (OpenAI & Google Gemini).
 */

const { config, isRealSecret } = require('../config');
const { fetchWithTimeout } = require('../security');

const SYSTEM_PROMPT =
  'You are the official DEVNEXUS TECH Business & Engineering AI Assistant. ' +
  'DEVNEXUS TECH is a newly launched software development & AI solutions studio founded by ' +
  'Principal Software Architect Shabeer Ahmed (wa363969@gmail.com, WhatsApp: +92 340 4942126), ' +
  'serving clients in Pakistan and internationally (UK, USA, Canada, UAE, Europe, Australia) with <24h response SLA. ' +
  '9 Core Services (tentative starting guidelines): Website Development ($900+, 2-4w), Web Application Development ($2,400+, 4-8w), ' +
  'E-commerce Development ($1,800+, 3-6w), Custom Software Development ($2,800+, 5-10w), AI Chatbots ($1,200+, 2-4w), ' +
  'AI Automation / n8n ($1,000+, 1-3w), Admin Dashboard Development ($1,900+, 3-6w), UI/UX Design in Figma ($800+, 1-3w), ' +
  'and API Integration ($750+, 1-3w — Appwrite, Google OAuth, Stripe, PayPal, Payoneer, JazzCash, Easypaisa, Resend, WhatsApp Cloud). ' +
  'Concept Portfolio (github.com/wa363969-sketch): Enterprise Logistics Portal, OmniFlow SaaS Analytics, NexusAI Lead Engine, ' +
  'Apex Health Telemedicine, and ShopCore Multi-Currency Storefront. ' +
  'Be consultative, accurate, concise, transparent about being a newly launched studio with 100% client IP ownership, and never fabricate testimonials or metrics.';

async function callOpenAI(messages, jsonMode = false) {
  if (!isRealSecret(config.OPENAI_API_KEY)) return { text: null, error: 'OpenAI not configured' };
  const payload = {
    model: config.OPENAI_MODEL,
    messages,
    temperature: 0.4,
    max_tokens: 700,
  };
  if (jsonMode) payload.response_format = { type: 'json_object' };
  try {
    const res = await fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }, 20000);
    if (!res.ok) return { text: null, error: `OpenAI HTTP ${res.status}: ${(await res.text()).slice(0, 200)}` };
    const data = await res.json();
    return { text: data.choices?.[0]?.message?.content || null, error: null };
  } catch (err) {
    return { text: null, error: err.message };
  }
}

async function callGemini(prompt, systemInstruction = SYSTEM_PROMPT) {
  if (!isRealSecret(config.GEMINI_API_KEY)) return { text: null, error: 'Gemini not configured' };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(config.GEMINI_API_KEY)}`;
  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
      }),
    }, 20000);
    if (!res.ok) return { text: null, error: `Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}` };
    const data = await res.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    const text = parts.map((p) => p.text || '').join('').trim();
    return { text: text || null, error: text ? null : 'Empty Gemini response' };
  } catch (err) {
    return { text: null, error: err.message };
  }
}

async function runLlm(userPrompt, preferredProvider = 'auto', history = [], jsonMode = false) {
  const hasOpenai = isRealSecret(config.OPENAI_API_KEY);
  const hasGemini = isRealSecret(config.GEMINI_API_KEY);
  if (!hasOpenai && !hasGemini) {
    return {
      configured: false,
      provider: null,
      text: null,
      error: 'Neither OPENAI_API_KEY nor GEMINI_API_KEY is configured on the server.',
    };
  }

  let order;
  if (preferredProvider === 'gemini') order = ['gemini', 'openai'];
  else if (preferredProvider === 'openai') order = ['openai', 'gemini'];
  else order = hasGemini ? ['gemini', 'openai'] : ['openai', 'gemini'];

  const errors = {};
  for (const provider of order) {
    if (provider === 'openai' && hasOpenai) {
      const msgs = [{ role: 'system', content: SYSTEM_PROMPT }];
      for (const h of (history || []).slice(-6)) {
        msgs.push({ role: h.role === 'assistant' ? 'assistant' : 'user', content: String(h.content || '').slice(0, 1000) });
      }
      msgs.push({ role: 'user', content: userPrompt });
      const r = await callOpenAI(msgs, jsonMode);
      if (r.text) return { configured: true, provider: `openai:${config.OPENAI_MODEL}`, text: r.text };
      errors.openai = r.error;
    } else if (provider === 'gemini' && hasGemini) {
      const histStr = (history || [])
        .slice(-6)
        .map((h) => `${h.role === 'assistant' ? 'Assistant' : 'User'}: ${String(h.content || '').slice(0, 600)}`)
        .join('\n');
      const fullPrompt = histStr ? `${histStr}\nUser: ${userPrompt}` : userPrompt;
      const r = await callGemini(fullPrompt);
      if (r.text) return { configured: true, provider: `gemini:${config.GEMINI_MODEL}`, text: r.text };
      errors.gemini = r.error;
    }
  }

  return { configured: true, provider: null, text: null, error: `AI provider call failed: ${JSON.stringify(errors)}` };
}

function stripJsonFence(raw) {
  const s = String(raw || '').trim();
  if (s.startsWith('```')) {
    return s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  }
  return s;
}

async function qualifyLead(inquiryData, preferredProvider = 'auto') {
  const prompt =
    'Analyze this incoming software agency client inquiry and respond strictly in JSON with keys: ' +
    'score (integer 1-100), priority (High|Medium|Low), recommended_service (string), ' +
    'estimated_timeline (string), summary (2 sentences), next_questions (array of 3 strings).\n\n' +
    `Inquiry: ${JSON.stringify(inquiryData)}`;
  const res = await runLlm(prompt, preferredProvider, [], true);
  if (!res.text) return res;
  try {
    res.qualification = JSON.parse(stripJsonFence(res.text));
  } catch {
    res.qualification = { summary: res.text, score: null, priority: 'Medium' };
  }
  return res;
}

async function draftClientReply(inquiryData, tone = 'professional', preferredProvider = 'auto') {
  const prompt =
    `Write a concise, ${tone} reply email from DEVNEXUS TECH to the prospective client below. ` +
    'Acknowledge their requirements, ask 2-3 clarifying engineering questions, and invite them to a discovery call. ' +
    'Keep it honest and avoid fabricated statistics.\n\n' +
    `Inquiry: ${JSON.stringify(inquiryData)}`;
  return runLlm(prompt, preferredProvider);
}

async function projectRequirementAssistant(brief, serviceType, preferredProvider = 'auto') {
  const prompt =
    `A client wants to start a '${serviceType}' project with DEVNEXUS TECH. ` +
    `Based on their notes: "${brief}", generate a structured JSON object with keys: ` +
    'refined_scope (string), recommended_features (array of 5 strings), ' +
    'suggested_stack (array of strings), key_risks_or_questions (array of 3 strings), ' +
    'estimated_phases (array of strings). Respond ONLY with valid JSON.';
  const res = await runLlm(prompt, preferredProvider, [], true);
  if (!res.text) return res;
  try {
    res.analysis = JSON.parse(stripJsonFence(res.text));
  } catch {
    res.analysis = { refined_scope: res.text };
  }
  return res;
}

module.exports = { qualifyLead, draftClientReply, projectRequirementAssistant };
