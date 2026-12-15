import React, { useEffect, useRef, useState } from 'react';
import chatService from '../../api/chatService';
import { VayuMark } from './VayuIcons';
import '../../styles/chatbot.css';

const DEFAULT_SUGGESTIONS = [
  'Why was this month so high?',
  'How can I lower my weekly CO2e?',
  'How does Photo Scan work?'
];

function formatTime(date) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit'
    }).format(date);
  } catch {
    return '';
  }
}

function renderInlineBold(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ text }) {
  const lines = String(text || '').split(/\r?\n/);
  const blocks = [];
  let listItems = [];

  function flushList() {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems });
      listItems = [];
    }
  }

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      return;
    }
    const bulletMatch = line.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
    } else {
      flushList();
      blocks.push({ type: 'para', text: line });
    }
  });
  flushList();

  if (blocks.length === 0) {
    return <span>{text}</span>;
  }

  return (
    <div className="vayu-chat-formatted">
      {blocks.map((block, idx) =>
        block.type === 'list' ? (
          <ul key={idx}>
            {block.items.map((item, itemIdx) => (
              <li key={itemIdx}>{renderInlineBold(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={idx}>{renderInlineBold(block.text)}</p>
        )
      )}
    </div>
  );
}

export default function VayuChatbot() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [suggestions, setSuggestions] = useState(DEFAULT_SUGGESTIONS);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, sending, open]);

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  async function submitPrompt(rawText) {
    const trimmed = (rawText || '').trim();
    if (!trimmed || sending) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timeLabel: formatTime(new Date())
    };

    const historyPayload = messages
      .slice(-8)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        text: m.text
      }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const data = await chatService.sendMessage(trimmed, historyPayload);
      const replyMsg = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: data?.reply || 'I could not generate a response right now. Please try again.',
        aiPowered: Boolean(data?.aiPowered),
        timeLabel: formatTime(new Date())
      };
      setMessages((prev) => [...prev, replyMsg]);
      if (Array.isArray(data?.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err?.message || 'Unable to reach Vayu AI right now. Please try again in a moment.',
          aiPowered: false,
          timeLabel: formatTime(new Date())
        }
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitPrompt(input);
    }
  }

  function handleReset() {
    setMessages([]);
    setSuggestions(DEFAULT_SUGGESTIONS);
  }

  async function handleCopy(msg) {
    try {
      await navigator.clipboard?.writeText(msg.text);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard failures in restricted browsers.
    }
  }

  return (
    <div className="vayu-chat-root">
      {!open ? (
        <button
          type="button"
          className="vayu-chat-fab fun-surface"
          onClick={() => setOpen(true)}
          aria-label="Open Vayu AI Assistant"
        >
          <VayuMark size={19} />
          <span>Ask Vayu AI</span>
          <span className="vayu-chat-fab-pulse" aria-hidden="true" />
        </button>
      ) : (
        <section
          className={`vayu-chat-panel fun-surface ${expanded ? 'is-expanded' : ''}`}
          role="dialog"
          aria-label="Vayu Eco-Coach Chatbot"
        >
          <header className="vayu-chat-header">
            <div className="vayu-chat-header-left">
              <span className="vayu-chat-avatar" aria-hidden="true">
                <VayuMark size={20} />
              </span>
              <div>
                <div className="vayu-chat-title">Vayu Eco-Coach</div>
                <div className="vayu-chat-sub">
                  <span className="vayu-chat-dot" aria-hidden="true" />
                  <span>Gemini AI Assistant</span>
                </div>
              </div>
            </div>
            <div className="vayu-chat-header-actions">
              <button
                type="button"
                className="vayu-chat-icon-btn"
                onClick={() => setExpanded((prev) => !prev)}
                aria-label={expanded ? 'Compact chat size' : 'Expand chat size'}
              >
                {expanded ? 'Compact' : 'Expand'}
              </button>
              <button
                type="button"
                className="vayu-chat-icon-btn"
                onClick={handleReset}
                aria-label="Clear chat"
              >
                Clear
              </button>
              <button
                type="button"
                className="vayu-chat-icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Close Vayu AI Assistant"
              >
                Close
              </button>
            </div>
          </header>

          <div className="vayu-chat-messages" ref={listRef}>
            <div className="vayu-chat-hero-card">
              <div className="vayu-chat-hero-eyebrow">Personalized Carbon Assistant</div>
              <p className="vayu-chat-hero-text">
                Ask me why a month was high, how to shrink your weekly CO2e, or how emission factors apply to your logs. Answers cite your Vayu data and factor table (see <a href="/privacy">Privacy Policy</a>).
              </p>
            </div>

            {messages.map((msg) => (
              <div key={msg.id} className={`vayu-chat-row ${msg.role}`}>
                {msg.role === 'assistant' && (
                  <span className="vayu-chat-msg-avatar" aria-hidden="true">
                    <VayuMark size={14} />
                  </span>
                )}
                <div className="vayu-chat-bubble-col">
                  <div className="vayu-chat-bubble">
                    {msg.role === 'assistant' ? (
                      <FormattedMessage text={msg.text} />
                    ) : (
                      msg.text
                    )}
                  </div>
                  <div className="vayu-chat-meta-row">
                    {msg.timeLabel && <span>{msg.timeLabel}</span>}
                    {msg.role === 'assistant' && !msg.aiPowered && (
                      <span>Offline tip</span>
                    )}
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        className="vayu-chat-copy-btn"
                        onClick={() => handleCopy(msg)}
                      >
                        {copiedId === msg.id ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {sending && (
              <div className="vayu-chat-row assistant" aria-label="Vayu AI is typing">
                <span className="vayu-chat-msg-avatar" aria-hidden="true">
                  <VayuMark size={14} />
                </span>
                <div className="vayu-chat-typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
          </div>

          {suggestions.length > 0 && (
            <div className="vayu-chat-suggestions">
              {suggestions.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="vayu-chat-chip"
                  onClick={() => submitPrompt(prompt)}
                  disabled={sending}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <div className="vayu-chat-composer-wrap">
            <form
              className="vayu-chat-composer"
              onSubmit={(e) => {
                e.preventDefault();
                submitPrompt(input);
              }}
            >
              <textarea
                ref={inputRef}
                rows={1}
                className="vayu-chat-input"
                placeholder="Ask about emissions, goals, or Vayu..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                aria-label="Chat message"
              />
              <button
                type="submit"
                className="vayu-chat-send"
                disabled={!input.trim() || sending}
              >
                Send
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
