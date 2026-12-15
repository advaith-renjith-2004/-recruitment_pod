import { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, Bot, User, Check, RefreshCw, ArrowRight } from "lucide-react";

export function AIChatDrawer({ isOpen, onClose, onApplyFilter, minCgpa, maxBacklogs }) {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hello! I am **Podex AI**, your candidate discovery assistant powered by `llama-3.3-70b`.\n\nAsk me anything in natural language, for example:\n- *\"Find app development candidates with no backlogs and CGPA above 7.5\"*\n- *\"Who are the top students skilled in PyTorch, FastAPI, or Embedded IoT?\"*",
    },
  ]);
  const [inputMsg, setInputMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSend = async (e) => {
    e?.preventDefault();
    const query = inputMsg.trim();
    if (!query || loading) return;

    const userMsg = { role: "user", content: query };
    setMessages((prev) => [...prev, userMsg]);
    setInputMsg("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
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
        content: data.reply || "Sorry, I couldn't generate a response for that query.",
        matchResult: data.match_result,
        query: query,
      };
      setMessages((prev) => [...prev, assistantMsg]);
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

  return (
    <div className="chat-drawer-backdrop" onClick={onClose}>
      <div className="chat-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="chat-drawer-header">
          <div className="chat-header-title">
            <div className="chat-bot-icon">
              <Sparkles className="icon-sm" />
            </div>
            <div>
              <h3>Podex AI Assistant</h3>
              <p>Natural Language Candidate Search &amp; RAG Reasoning</p>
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
                  {msg.content}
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
                <span>Searching B.Tech Pod database &amp; reasoning with Cloud AI...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form className="chat-input-bar" onSubmit={handleSend}>
          <input
            type="text"
            className="chat-input"
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            placeholder="Ask AI: e.g. 'Show top app development candidates with no backlogs'..."
          />
          <button type="submit" className="chat-send-btn" disabled={loading || !inputMsg.trim()}>
            <Send className="icon-xs" />
          </button>
        </form>
      </div>
    </div>
  );
}
