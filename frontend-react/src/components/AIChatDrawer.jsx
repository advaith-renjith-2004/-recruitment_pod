import { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, Bot, User, RefreshCw, ArrowRight, Compass } from "lucide-react";
import { apiFetch } from "../utils/api";

function cleanChatText(raw) {
  if (!raw) return "";
  return String(raw)
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "");
}

const DEFAULT_NUGGETS = [
  "Who are you?",
  "How many unplaced students?",
  "Find app development candidates",
  "Show candidates with CGPA above 8.0",
];

export function AIChatDrawer({ isOpen, onClose, onApplyFilter, minCgpa, maxBacklogs }) {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hello! I am Podex AI, your assistant for the College Pod.ai reverse-recruitment portal.\n\nYou can ask me about the platform (for example: \"Who are you?\" or \"How many unplaced students are there?\") or search for candidates (for example: \"Find app development students with no backlogs and CGPA above 7.5\").",
    },
  ]);
  const [inputMsg, setInputMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeNuggets, setActiveNuggets] = useState(DEFAULT_NUGGETS);
  const messagesEndRef = useRef(null);

  // Isolate scroll: freeze body scrolling when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const sendMessage = async (textToSend) => {
    const query = (textToSend ?? inputMsg).trim();
    if (!query || loading) return;

    const userMsg = { role: "user", content: query };
    setMessages((prev) => [...prev, userMsg]);
    setInputMsg("");
    setLoading(true);

    try {
      const res = await apiFetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: query,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          min_cgpa: Number(minCgpa || 0),
          max_live_backlogs: Number(maxBacklogs ?? 10),
        }),
      });
      const data = await res.json();

      const assistantMsg = {
        role: "assistant",
        content: cleanChatText(data.reply) || "Sorry, I could not generate a response for that query.",
        matchResult: data.is_general_qa ? null : data.match_result,
        query: query,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (data.followup_suggestions && data.followup_suggestions.length > 0) {
        setActiveNuggets(data.followup_suggestions);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Failed to connect to Podex AI service. Please verify server connection.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = (e) => {
    e?.preventDefault();
    sendMessage(inputMsg);
  };

  return (
    <div className="chat-drawer-backdrop" onClick={onClose}>
      <div
        className="chat-drawer-panel"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="chat-drawer-header">
          <div className="chat-header-title">
            <div className="chat-bot-icon">
              <Sparkles className="icon-sm" />
            </div>
            <div>
              <h3>Podex AI Assistant</h3>
              <p>Portal Q&amp;A &amp; Natural Language Candidate Search</p>
            </div>
          </div>
          <button type="button" className="chat-close-btn" onClick={onClose}>
            <X className="icon-sm" />
          </button>
        </div>

        <div className="chat-messages-container">
          {messages.map((msg, idx) => (
            <div key={idx} className={`chat-bubble-row ${msg.role}`}>
              <div className="chat-avatar">
                {msg.role === "assistant" ? <Bot className="icon-xs" /> : <User className="icon-xs" />}
              </div>
              <div className="chat-bubble-content">
                <div className="chat-text" style={{ whiteSpace: "pre-wrap" }}>
                  {cleanChatText(msg.content)}
                </div>

                {msg.matchResult && msg.matchResult.candidates && msg.matchResult.candidates.length > 0 && (
                  <div className="chat-results-preview">
                    <div className="preview-count">
                      Matched <strong>{msg.matchResult.eligible_students}</strong> student pods:
                    </div>
                    <div className="preview-cards-list">
                      {msg.matchResult.candidates.slice(0, 3).map((c) => (
                        <div key={c.student_id} className="preview-cand-chip">
                          <span className="mono bold">{c.student_id}</span>
                          <span className="cand-branch">{c.branch.replace("B.Tech - ", "")}</span>
                          <span className="cand-score">{c.match_score}% Match</span>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="btn-apply-chat-filter"
                      onClick={() => {
                        onApplyFilter(msg.query);
                        onClose();
                      }}
                    >
                      <ArrowRight className="icon-xs" />
                      <span>Apply "{msg.query}" to Main Recruiter Page</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="chat-bubble-row assistant">
              <div className="chat-avatar">
                <Bot className="icon-xs" />
              </div>
              <div className="chat-bubble-content loading">
                <RefreshCw className="icon-xs spinner" />
                <span>Thinking and checking College Podex data...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Smart Dynamic Follow-Up Suggestion Nuggets */}
        <div className="chat-nuggets-section">
          <div className="nuggets-title-row">
            <Compass className="icon-xs text-accent" />
            <span>Follow-up Suggestions</span>
          </div>
          <div className="chat-quick-prompts">
            {activeNuggets.map((nugget, nIdx) => (
              <button
                key={nIdx}
                type="button"
                className="chat-quick-chip"
                onClick={() => sendMessage(nugget)}
                disabled={loading}
              >
                {nugget}
              </button>
            ))}
          </div>
        </div>

        <form className="chat-input-bar" onSubmit={handleSend}>
          <input
            type="text"
            className="chat-input"
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            placeholder="Ask about Podex or search skills..."
          />
          <button type="submit" className="chat-send-btn" disabled={loading || !inputMsg.trim()}>
            <Send className="icon-xs" />
          </button>
        </form>
      </div>
    </div>
  );
}
