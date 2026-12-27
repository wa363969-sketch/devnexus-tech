import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  X,
  Send,
  Sparkles,
  MessageCircle,
  ArrowRight,
  RefreshCw,
  Copy,
  Check,
  Shield,
  UserCheck,
} from 'lucide-react';
import { COMPANY } from '../data/companyData';
import { apiUrl } from '../lib/api';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot' | 'system';
  text: string;
  badge?: string;
  timestamp: string;
  mode?: string;
}

const QUICK_PROMPTS = [
  'Explore 9 Core Services',
  'Get a Project Estimate',
  'View Portfolio & GitHub',
  'AI & n8n Automation',
  'Payment & Tech Stack',
  'Book Consultation / Contact',
];

const WELCOME_MESSAGE =
  "Welcome to DEVNEXUS TECH! I'm your Business & Engineering AI Assistant. Ask me about our 9 core services, project pricing & timelines, concept portfolio architectures, payment integrations, or tell me what you're looking to build.";

function formatTime(date: Date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getSessionId(): string {
  const key = 'devnexus_ai_session_id';
  let sid = localStorage.getItem(key);
  if (!sid) {
    sid = `web-${Math.random().toString(36).substring(2, 9)}-${Date.now().toString(36)}`;
    localStorage.setItem(key, sid);
  }
  return sid;
}

/**
 * Lightweight CodeBlock component with one-click copy button.
 */
function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-2 rounded-lg overflow-hidden bg-slate-900 border border-slate-800 text-left">
      <div className="flex items-center justify-between px-3 py-1 bg-slate-950/80 text-[10px] font-mono text-slate-400 border-b border-slate-800">
        <span>{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 text-[11px] sm:text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Simple formatted message renderer (handles code fences, bold, lists).
 */
function FormattedMessage({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-1 text-xs sm:text-sm leading-relaxed">
      {parts.map((part, index) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const lines = part.slice(3, -3).trim().split('\n');
          let language = '';
          let code = part.slice(3, -3);
          if (lines.length > 1 && !lines[0].includes(' ') && lines[0].length < 15) {
            language = lines[0].trim();
            code = lines.slice(1).join('\n');
          }
          return <CodeBlock key={index} code={code} language={language} />;
        }

        // Render basic bold markdown and linebreaks
        const formattedLines = part.split('\n').map((line, lIdx) => {
          const boldFormatted = line.split(/(\*\*.*?\*\*)/g).map((chunk, cIdx) => {
            if (chunk.startsWith('**') && chunk.endsWith('**')) {
              return <strong key={cIdx} className="font-semibold text-slate-950 dark:text-white">{chunk.slice(2, -2)}</strong>;
            }
            if (chunk.startsWith('`') && chunk.endsWith('`') && chunk.length > 2) {
              return (
                <code key={cIdx} className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-navy-800 text-[11px] font-mono text-sky-700 dark:text-electric-300">
                  {chunk.slice(1, -1)}
                </code>
              );
            }
            return chunk;
          });

          return (
            <React.Fragment key={lIdx}>
              {boldFormatted}
              {lIdx < part.split('\n').length - 1 && <br />}
            </React.Fragment>
          );
        });

        return <span key={index}>{formattedLines}</span>;
      })}
    </div>
  );
}

export default function AIAssistantWidget() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [isAiPaused, setIsAiPaused] = useState(false);
  const [sessionId] = useState(getSessionId);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'bot',
      text: WELCOME_MESSAGE,
      badge: "Shabeer's AI Assistant",
      timestamp: formatTime(),
      mode: 'general',
    },
  ]);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, typing]);

  const handleResetChat = () => {
    const newSid = `web-${Math.random().toString(36).substring(2, 9)}-${Date.now().toString(36)}`;
    localStorage.setItem('devnexus_ai_session_id', newSid);
    setIsAiPaused(false);
    setMessages([
      {
        id: `reset-${Date.now()}`,
        sender: 'bot',
        text: WELCOME_MESSAGE,
        badge: "Shabeer's AI Assistant",
        timestamp: formatTime(),
        mode: 'general',
      },
    ]);
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || typing) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: formatTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setTyping(true);

    try {
      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));

      const res = await fetch(apiUrl('/api/ai/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          sessionId,
          channel: 'website',
          history: historyPayload,
        }),
      });

      const json = await res.json().catch(() => ({}));

      if (json.is_ai_paused) {
        setIsAiPaused(true);
      }

      if (json.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            sender: 'bot',
            text: json.reply,
            badge: json.is_ai_paused
              ? 'Human Takeover Active'
              : json.provider === 'openai'
              ? 'DevNexus AI (OpenAI)'
              : json.provider === 'gemini'
              ? 'DevNexus AI (Gemini)'
              : "Shabeer's AI Assistant",
            timestamp: formatTime(),
            mode: json.mode || 'general',
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            sender: 'bot',
            text:
              "I am Shabeer's Business & Engineering AI Assistant from DEVNEXUS TECH. I can help you with services, pricing estimates, portfolio architectures, or starting a project. You can also reach Shabeer directly on WhatsApp at +92 340 4942126.",
            badge: 'DevNexus AI',
            timestamp: formatTime(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text:
            "I am currently having trouble connecting to the Central AI Brain. Please reach out to Shabeer Ahmed directly via WhatsApp (+92 340 4942126) or email wa363969@gmail.com.",
          badge: 'Network Fallback',
          timestamp: formatTime(),
        },
      ]);
    } finally {
      setTyping(false);
    }
  };

  return (
    <>
      {/* Floating Toggle Button with Glowing Pulse */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Toggle DevNexus AI Assistant"
        className="fixed bottom-5 right-5 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-sky-600 to-blue-600 dark:from-electric-400 dark:to-electric-500 text-white dark:text-navy-950 shadow-glow-md hover:scale-105 transition-all flex items-center justify-center cursor-pointer group"
      >
        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-white dark:border-navy-950 animate-pulse" />
        {isOpen ? <X className="w-6 h-6" /> : <Bot className="w-6 h-6 group-hover:rotate-6 transition-transform" />}
      </button>

      {/* Floating Chat Container */}
      {isOpen && (
        <div className="fixed bottom-24 right-3 sm:right-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[420px] h-[540px] sm:h-[580px] max-h-[78vh] glass-panel rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/80 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200">
          {/* Header */}
          <div className="px-4 py-3.5 bg-slate-900 dark:bg-navy-950 border-b border-slate-800 flex items-center justify-between text-white">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-electric-500/20 border border-electric-400/40 flex items-center justify-center text-electric-400 shadow-inner">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight flex items-center gap-1.5">
                  <span>DevNexus AI</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30">
                    v2.0
                  </span>
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  {isAiPaused ? 'Live Human Handover Active' : 'Business & Engineering Consultant'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleResetChat}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                title="Clear conversation"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                title="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Privacy & Identity Disclosure Notice */}
          <div className="px-3 py-1.5 bg-sky-50 dark:bg-navy-900/90 border-b border-sky-100 dark:border-slate-800 flex items-center gap-1.5 text-[10px] text-sky-800 dark:text-sky-300">
            <Shield className="w-3 h-3 shrink-0" />
            <span className="truncate">
              DevNexus AI Assistant • English, Urdu & Roman Urdu supported.
            </span>
          </div>

          {/* Quick Prompts Bar */}
          <div className="px-3 py-2 bg-slate-100/90 dark:bg-navy-900/60 border-b border-slate-200 dark:border-slate-800 flex gap-2 overflow-x-auto scrollbar-none">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-white dark:bg-navy-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-500 hover:text-sky-600 dark:hover:text-electric-400 transition-colors cursor-pointer shadow-xs"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/80 dark:bg-navy-950/70">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                    m.sender === 'user'
                      ? 'bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 font-medium rounded-br-xs'
                      : 'bg-white dark:bg-navy-900 border border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-xs'
                  }`}
                >
                  <FormattedMessage content={m.text} />
                </div>
                <div className="flex items-center gap-2 mt-1 px-1">
                  {m.badge && (
                    <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                      {m.badge}
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                    {m.timestamp}
                  </span>
                </div>
              </div>
            ))}

            {typing && (
              <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400 p-2">
                <span className="w-2 h-2 rounded-full bg-sky-500 animate-ping" />
                <span>DevNexus AI is thinking...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Human Handover Status Banner */}
          {isAiPaused && (
            <div className="px-3 py-1.5 bg-amber-500/10 border-t border-amber-500/30 flex items-center justify-between text-[11px] text-amber-600 dark:text-amber-400 font-mono">
              <span className="flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                AI Paused — Human Engineer Takeover
              </span>
              <a
                href={COMPANY.contact.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-amber-700"
              >
                Chat on WhatsApp
              </a>
            </div>
          )}

          {/* Input & Footer Controls */}
          <div className="p-3 bg-white dark:bg-navy-950 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void sendMessage();
                }}
                placeholder="Ask about services, pricing, timelines, or your project idea..."
                className="flex-1 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm bg-slate-100 dark:bg-navy-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500 dark:focus:border-electric-400 transition-colors"
              />
              <button
                type="button"
                onClick={() => void sendMessage()}
                disabled={!input.trim() || typing}
                aria-label="Send message"
                className="p-2.5 rounded-xl bg-sky-600 dark:bg-electric-500 text-white dark:text-navy-950 disabled:opacity-40 hover:opacity-95 transition-opacity cursor-pointer shadow-xs"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 px-1 pt-0.5">
              <a
                href={COMPANY.contact.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <MessageCircle className="w-3 h-3" />
                <span>WhatsApp Shabeer</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  navigate('/start-project');
                }}
                className="inline-flex items-center gap-1 text-sky-600 dark:text-electric-400 hover:underline cursor-pointer"
              >
                <span>Start Project</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
