import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, Sparkles, Send, X, AlertTriangle, 
  RotateCcw, ShieldCheck, ChevronRight, ChevronLeft, Copy, CheckCheck, Lightbulb, 
  Trash2, ClipboardList, ExternalLink, ArrowRight, CheckCircle2, FileText, PlusCircle
} from 'lucide-react';
import { useAIAudit } from '../context/AIAuditContext';
import { getAuthHeaders } from '../utils/authHeaders';

const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL || 
  (import.meta.env.PROD ? 'https://humanoidreqspecapp.onrender.com' : 'http://localhost:5000')
).replace(/\/+$/, '');

// Helper to render inline markdown: bold (**...**), inline code (`...`), italics (*...*)
function renderInlineMarkdown(str) {
  if (!str) return null;
  const tokens = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIdx = 0;
  let m;
  let key = 0;

  while ((m = regex.exec(str)) !== null) {
    if (m.index > lastIdx) {
      tokens.push(str.substring(lastIdx, m.index));
    }
    const tok = m[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-bold text-slate-900 dark:text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      tokens.push(
        <code key={key++} className="bg-slate-200/90 dark:bg-slate-700/90 px-1 py-0.5 rounded text-[10.5px] font-mono text-indigo-600 dark:text-indigo-300 border border-slate-300/50 dark:border-slate-600/50">
          {tok.slice(1, -1)}
        </code>
      );
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      tokens.push(
        <em key={key++} className="italic text-slate-700 dark:text-slate-300">
          {tok.slice(1, -1)}
        </em>
      );
    }
    lastIdx = m.index + tok.length;
  }
  if (lastIdx < str.length) {
    tokens.push(str.substring(lastIdx));
  }
  return tokens.length > 0 ? tokens : str;
}

function FormattedChatMessage({ text, isUser }) {
  if (isUser) {
    return <div className="whitespace-pre-wrap">{text}</div>;
  }

  const lines = (text || '').split('\n');
  const blocks = [];
  let currentList = [];
  let listType = null; // 'ul' or 'ol'

  const flushList = () => {
    if (currentList.length > 0) {
      if (listType === 'ol') {
        blocks.push(
          <ol key={`ol-${blocks.length}`} className="list-decimal list-inside space-y-1 my-1.5 pl-1 text-slate-800 dark:text-slate-200">
            {currentList.map((item, i) => (
              <li key={i} className="leading-relaxed">{renderInlineMarkdown(item)}</li>
            ))}
          </ol>
        );
      } else {
        blocks.push(
          <ul key={`ul-${blocks.length}`} className="list-disc list-inside space-y-1 my-1.5 pl-1 text-slate-800 dark:text-slate-200">
            {currentList.map((item, i) => (
              <li key={i} className="leading-relaxed">{renderInlineMarkdown(item)}</li>
            ))}
          </ul>
        );
      }
      currentList = [];
      listType = null;
    }
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushList();
      return;
    }

    // Heading 3
    if (trimmed.startsWith('### ')) {
      flushList();
      blocks.push(
        <h5 key={`h3-${idx}`} className="font-bold text-xs text-indigo-700 dark:text-indigo-400 mt-2.5 mb-1 flex items-center gap-1.5">
          {renderInlineMarkdown(trimmed.slice(4))}
        </h5>
      );
      return;
    }

    // Heading 2 / 1
    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      flushList();
      blocks.push(
        <h4 key={`h2-${idx}`} className="font-extrabold text-xs text-slate-900 dark:text-white mt-3 mb-1.5 pb-1 border-b border-slate-200/80 dark:border-slate-700/80">
          {renderInlineMarkdown(trimmed.replace(/^#+\s*/, ''))}
        </h4>
      );
      return;
    }

    // Bullet items
    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)/);
    if (bulletMatch) {
      if (listType && listType !== 'ul') flushList();
      listType = 'ul';
      currentList.push(bulletMatch[1]);
      return;
    }

    // Numbered items
    const numMatch = trimmed.match(/^(\d+)[.)]\s+(.+)/);
    if (numMatch) {
      if (listType && listType !== 'ol') flushList();
      listType = 'ol';
      currentList.push(numMatch[2]);
      return;
    }

    // Normal paragraph
    flushList();
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed my-1 text-slate-800 dark:text-slate-200">
        {renderInlineMarkdown(trimmed)}
      </p>
    );
  });

  flushList();

  return <div className="space-y-1 text-xs">{blocks}</div>;
}

// Convert markdown text to clean HTML for rich-text section narrative editor
function convertMarkdownToHtml(markdown) {
  if (!markdown) return '';
  const lines = markdown.split('\n');
  const out = [];
  let inList = false;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (!line) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      continue;
    }

    // Replace bold, code, and italics
    line = line
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

    if (line.startsWith('### ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h3>${line.slice(4)}</h3>`);
    } else if (line.startsWith('## ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h2>${line.slice(3)}</h2>`);
    } else if (line.startsWith('# ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h1>${line.slice(2)}</h1>`);
    } else if (line.match(/^[-*•]\s+/)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${line.replace(/^[-*•]\s+/, '')}</li>`);
    } else if (line.match(/^\d+[.)]\s+/)) {
      if (!inList) {
        out.push('<ol>');
        inList = true;
      }
      out.push(`<li>${line.replace(/^\d+[.)]\s+/, '')}</li>`);
    } else {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<p>${line}</p>`);
    }
  }

  if (inList) {
    out.push('</ul>');
  }

  return out.join('\n');
}

export default function AICopilotDrawer({
  isOpen,
  onClose,
  projectId,
  projectBlocks = null,
  activeSectionId,
  activeSectionTitle,
  activeSectionContent = '',
  currentRequirements = [],
  onNavigateToSection,
  onApplyFix,
  onApplySectionContent,
  onInsertRequirement,
  initialTab = 'chat'
}) {
  const { getProjectIssues, removeAuditResult, clearProjectAudits, syncAuditsWithBlocks } = useAIAudit();
  const storageKey = `robospec_chat_${projectId || 'default'}`;

  const [activeTab, setActiveTab] = useState(initialTab); // 'chat' | 'issues'
  const [appliedMessageId, setAppliedMessageId] = useState(null);
  const [backendStatus, setBackendStatus] = useState(null);

  // Auto-sync / clean stale audits whenever drawer opens or projectBlocks updates
  useEffect(() => {
    if (projectBlocks && isOpen && typeof syncAuditsWithBlocks === 'function') {
      syncAuditsWithBlocks(projectId, projectBlocks);
    }
  }, [projectBlocks, projectId, isOpen]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);

  // Chat messages state (persisted per project)
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(`robospec_chat_${projectId || 'default'}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (parsed[0].id === 'welcome' || parsed[0].text?.includes('RoboSpec AI Agent')) {
            parsed[0].text = `Hi! How can I help you today?`;
          }
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved chat history:', e);
    }
    return [
      {
        id: 'welcome',
        role: 'assistant',
        text: `How can I assist you with your specifications today?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
  });

  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const handleCopyMessage = (id, text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const messagesEndRef = useRef(null);
  const promptScrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkPromptScroll = () => {
    if (!promptScrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = promptScrollRef.current;
    setCanScrollLeft(scrollLeft > 6);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 6);
  };

  const handleScrollPrompts = (direction) => {
    if (!promptScrollRef.current) return;
    const offset = direction === 'left' ? -160 : 160;
    promptScrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    setTimeout(checkPromptScroll, 350);
  };

  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      setTimeout(checkPromptScroll, 150);
    }
  }, [isOpen, activeTab]);

  // Retrieve all documented issues across all sections (counted per flagged requirement)
  const projectIssues = getProjectIssues(projectId, projectBlocks);
  const totalIssuesCount = projectIssues.length;

  // Auto-persist conversation history to localStorage
  useEffect(() => {
    if (messages && messages.length > 0) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(messages));
      } catch (e) {
        console.warn('Failed to save chat history to localStorage:', e);
      }
    }
  }, [messages, storageKey]);

  // Fetch backend provider status
  const fetchStatus = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/api/agent/status`, { headers });
      if (res.ok) {
        const data = await res.json();
        setBackendStatus(data);
      }
    } catch (e) {
      console.warn('Failed to fetch backend agent status:', e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  // Handle ESC key to dismiss drawer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, activeTab]);

  const handleClearHistory = () => {
    if (window.confirm('Clear conversation history for this project?')) {
      localStorage.removeItem(storageKey);
      setMessages([
        {
          id: 'welcome-' + Date.now(),
          role: 'assistant',
          text: `How can I assist you with your specifications today?`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }
  };


  const handleSendMessage = async (userMsgText) => {
    const textToSend = userMsgText || inputText;
    if (!textToSend.trim() || loading) return;

    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMessage]);
    if (!userMsgText) setInputText('');
    setLoading(true);

    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const response = await fetch(`${BACKEND_URL}/api/agent/chat-copilot`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: textToSend,
          sectionId: activeSectionId,
          sectionTitle: activeSectionTitle,
          sectionContent: activeSectionContent,
          currentRequirements
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }

      const data = await response.json();
      const assistantMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: data.reply || 'No response returned from agent.',
        providerUsed: data.provider,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          text: `⚠️ Error contacting AI Agent: ${err.message}. Please verify backend server is running on ${BACKEND_URL}.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyNarrative = (msg) => {
    if (!onApplySectionContent || !msg?.text) return;
    const cleanHtml = convertMarkdownToHtml(msg.text);
    onApplySectionContent(cleanHtml);
    setAppliedMessageId(msg.id);
    setTimeout(() => {
      setAppliedMessageId(null);
    }, 2500);
  };

  const quickPrompts = [
    {
      label: '📝 Draft Section Narrative',
      prompt: `Draft professional, publication-grade engineering narrative content for Section ${activeSectionId || 'current'} (${activeSectionTitle || 'section'}). Conforming to ISO 29148, provide 2-3 structured paragraphs detailing operational context, technical constraints, and humanoid robot specifications.`
    },
    {
      label: '✨ Polish Section Content',
      prompt: `Review and polish the current narrative content for Section ${activeSectionId || 'current'} (${activeSectionTitle || 'section'}). Eliminate passive or informal phrasing, elevate the engineering tone to IEEE 29148 standards, and ensure measurable rigor.`
    },
    {
      label: '⚡ Draft 3 Requirements',
      prompt: `Draft 3 well-formed requirements for Section ${activeSectionId || 'current'} (${activeSectionTitle || 'section'}). Include ID prefix, Description in standard EARS syntax (The humanoid shall...), Priority (High/Medium/Low), and recommended ISO 13482 V&V method.`
    },
    {
      label: '🛡️ ISO 13482 Safety',
      prompt: `Propose critical safety and hazard mitigation requirements for Section ${activeSectionId || 'current'} (${activeSectionTitle || 'section'}) conforming to ISO 13482 (Robotics Safety). Include emergency stops, speed limits, and force boundaries.`
    },
    {
      label: '🔍 Check Completeness',
      prompt: `Compare the current written narrative of Section ${activeSectionId || 'current'} (${activeSectionTitle || 'section'}) against the official ISO handbook guidelines. Identify what is well-covered and specify exactly what engineering details are missing.`
    },
    {
      label: '🔄 EARS Phrasing',
      prompt: `Rewrite the current requirements in Section ${activeSectionId || 'current'} strictly using ISO 29148 EARS patterns (The humanoid shall...).`
    }
  ];

  if (!isOpen) return null;

  return (
    <>
      {/* Mobile-only backdrop overlay: allows clicking outside on small screens to dismiss */}
      <div 
        className="fixed top-16 inset-x-0 bottom-0 bg-slate-900/40 backdrop-blur-xs z-30 lg:hidden animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed top-16 bottom-0 right-0 z-30 w-full sm:w-[380px] h-[calc(100vh-64px)] bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
      {/* Top Header */}
      <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/80 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-xs">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-sm text-slate-800 dark:text-white">AI Copilot</h3>
              {backendStatus?.failoverEnabled && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800" title="Automatic multi-key & Grok failover active">
                  Auto-Failover
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Active: <span className="font-semibold text-slate-700 dark:text-slate-300">{activeSectionId || '1.0'} - {activeSectionTitle || 'Overview'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {activeTab === 'chat' && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="p-2 rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
              title="Clear Chat History"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Navigation Tabs (Chat vs Issues Center) */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 px-3 pt-2 gap-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`flex items-center gap-1.5 px-3 py-2 font-bold rounded-t-xl transition cursor-pointer ${
            activeTab === 'chat'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border-t-2 border-indigo-600 shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>Copilot Chat</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('issues')}
          className={`flex items-center gap-1.5 px-3 py-2 font-bold rounded-t-xl transition cursor-pointer ${
            activeTab === 'issues'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border-t-2 border-indigo-600 shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Issues</span>
          {totalIssuesCount > 0 ? (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white animate-pulse">
              {totalIssuesCount}
            </span>
          ) : (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-emerald-500 text-white">
              0
            </span>
          )}
        </button>
      </div>


      {/* TAB 1: COPILOT CHAT */}
      {activeTab === 'chat' && (
        <>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-3.5 leading-relaxed space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white shadow-xs rounded-br-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/60 dark:border-slate-700/60 rounded-bl-xs'
                  }`}
                >
                  <FormattedChatMessage text={msg.text} isUser={msg.role === 'user'} />
                </div>
                <span className="text-[10px] text-slate-400 mt-1 px-1">
                  {msg.timestamp}
                </span>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 p-3 bg-slate-100 dark:bg-slate-800 rounded-2xl w-fit text-slate-500 dark:text-slate-400 text-xs animate-pulse">
                <Sparkles className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                <span>Thinking...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Action Prompts with Navigation Chevrons */}
          <div className="relative px-2 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center group">
            {/* Left Scroll Chevron */}
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => handleScrollPrompts('left')}
                className="absolute left-1.5 z-10 p-1 rounded-full bg-white/95 dark:bg-slate-800/95 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 shadow-xs hover:scale-110 transition cursor-pointer"
                title="Scroll left"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Scrolling container */}
            <div 
              ref={promptScrollRef}
              onScroll={checkPromptScroll}
              className={`flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 scroll-smooth w-full ${
                canScrollLeft ? 'pl-6' : 'pl-1'
              } ${canScrollRight ? 'pr-6' : 'pr-1'}`}
            >
              {quickPrompts.map((qp, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSendMessage(qp.prompt)}
                  className="whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition shadow-2xs cursor-pointer shrink-0"
                >
                  {qp.label}
                </button>
              ))}
            </div>

            {/* Right Scroll Chevron */}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => handleScrollPrompts('right')}
                className="absolute right-1.5 z-10 p-1 rounded-full bg-white/95 dark:bg-slate-800/95 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 shadow-xs hover:scale-110 transition cursor-pointer"
                title="Scroll right to see more actions"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Input Form */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask agent about requirements, kinematics, V&V..."
                className="flex-1 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || loading}
                className="p-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl transition shadow-xs cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </>
      )}

      {/* TAB 2: DOCUMENT QUALITY ISSUES CENTER (The Consolidated Auditor) */}
      {activeTab === 'issues' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Quality Overview Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-slate-50 dark:to-slate-900 border border-indigo-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs uppercase tracking-wider text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Specification Health
              </span>
              <span className="font-extrabold text-sm text-slate-800 dark:text-white">
                {totalIssuesCount === 0 ? '100% (Clean)' : `${Math.max(20, 100 - totalIssuesCount * 10)}%`}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Continuous audit of requirements across all 4 specification levels (Business, Stakeholder, System, Software).
            </p>
          </div>

          {/* Issues List */}
          {projectIssues.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-sm text-slate-800 dark:text-white">Zero Quality Defects Detected!</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                All authored requirements satisfy verifiable EARS syntax, IEEE 29148 specification level boundaries, and appropriate V&amp;V methods.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 font-semibold">
                <span>{projectIssues.length} Requirement{projectIssues.length !== 1 ? 's' : ''} Need Review</span>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Clear all flagged audit issues for this project?')) {
                      clearProjectAudits(projectId);
                    }
                  }}
                  className="text-[10px] text-rose-500 hover:text-rose-700 hover:underline font-semibold cursor-pointer"
                  title="Clear all cached issues"
                >
                  Clear All
                </button>
              </div>

              {projectIssues.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl border border-amber-200/90 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-2.5 shadow-2xs hover:shadow-xs transition"
                >
                  {/* Section & Req ID Tag */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono font-bold text-[10px]">
                        {item.reqId}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-medium">in Section {item.sectionId} ({item.sectionTitle})</span>
                    </span>

                    {onNavigateToSection && (
                      <button
                        type="button"
                        onClick={() => onNavigateToSection(item.sectionId)}
                        className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>Jump to Section</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Current Description with Underlined Smells */}
                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Current Entry:</div>
                    "{item.description}"
                  </div>

                  {/* Issues Detected */}
                  <div className="space-y-1">
                    {(item.auditData?.issues || []).map((iss, i) => {
                      const isLevel = iss.type === 'level_mismatch' || 
                        /appropriate for (system|software|business|stakeholder)|belongs in section|level mismatch|should focus on the 'what'/i.test(iss.message || '');
                      return (
                        <div key={i} className={`flex items-start gap-1.5 text-[11px] ${isLevel ? 'text-purple-900 dark:text-purple-200' : 'text-amber-900 dark:text-amber-200'}`}>
                          <AlertTriangle className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isLevel ? 'text-purple-500' : 'text-amber-500'}`} />
                          <div>
                            {isLevel && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800 mr-1.5">
                                Level Mismatch
                              </span>
                            )}
                            {iss.flaggedWord && iss.flaggedWord !== 'None' && (
                              <span className={`font-mono font-bold underline decoration-wavy mr-1.5 ${isLevel ? 'decoration-purple-500 text-purple-950 dark:text-purple-100' : 'decoration-amber-500 text-amber-950 dark:text-amber-100'}`}>
                                "{iss.flaggedWord}"
                              </span>
                            )}
                            <span>{iss.message}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Level Fit Recommendation if present */}
                  {(() => {
                    const levelIssue = item.auditData?.issues?.find(iss => 
                      iss.type === 'level_mismatch' || 
                      /appropriate for (system|software|business|stakeholder)|belongs in section|level mismatch|should focus on the 'what'/i.test(iss.message || '')
                    );
                    const effectiveLevel = item.auditData?.suggestedLevel || (
                      levelIssue?.message?.toLowerCase().includes('software') ? 'Section 6 (Software Requirements Specification)' :
                      levelIssue?.message?.toLowerCase().includes('system') ? 'Section 5 (System Requirements Specification)' :
                      levelIssue?.message?.toLowerCase().includes('business') ? 'Section 3 (Business Requirements Specification)' :
                      levelIssue?.message?.toLowerCase().includes('stakeholder') ? 'Section 4 (Stakeholder Requirements Specification)' :
                      null
                    );

                    if (!effectiveLevel && !item.auditData?.suggestedLevel && (!item.auditData?.levelFitStatus || item.auditData?.levelFitStatus === 'Fits Current Level')) {
                      return null;
                    }

                    return (
                      <div className="p-2 bg-purple-50/70 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 text-[11px] text-purple-900 dark:text-purple-200 flex items-center justify-between">
                        <div>
                          <span className="font-bold">Recommended Level: </span>
                          <span className="font-semibold text-purple-700 dark:text-purple-300">{effectiveLevel || item.auditData?.levelFitStatus}</span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Proposed IEEE EARS Rewrite */}
                  {item.auditData?.suggestedRewrite && (
                    <div className="p-2.5 bg-indigo-50/60 dark:bg-indigo-950/40 rounded-xl border border-indigo-200 dark:border-indigo-800 space-y-1">
                      <div className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-indigo-500" />
                        Recommended EARS Rewrite:
                      </div>
                      <p className="text-xs text-slate-800 dark:text-slate-100 font-medium italic">
                        "{item.auditData.suggestedRewrite}"
                      </p>
                      {item.auditData.suggestedVnV && item.auditData.suggestedVnV !== item.vv && (
                        <div className="text-[10px] text-slate-500 font-mono mt-1">
                          Corrected V&amp;V: <span className="font-bold text-indigo-600 dark:text-indigo-400">{item.auditData.suggestedVnV}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex justify-end items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => removeAuditResult(projectId, item.sectionId, item.reqId)}
                      className="px-2.5 py-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                      title="Dismiss this issue"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Dismiss</span>
                    </button>
                    {onApplyFix && item.auditData?.suggestedRewrite && (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyFix(
                            item.sectionId,
                            item.reqId,
                            item.auditData.suggestedRewrite,
                            item.auditData.suggestedVnV,
                            item.auditData.suggestedParentLink
                          );
                          removeAuditResult(projectId, item.sectionId, item.reqId);
                        }}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Apply Fix</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
    </>
  );
}
