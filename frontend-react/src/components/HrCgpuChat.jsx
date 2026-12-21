import React, { useState, useRef, useEffect } from "react";
import {
  MessageSquare,
  Send,
  X,
  Briefcase,
  Users,
  CheckCheck,
} from "lucide-react";

export function HrCgpuChat({ isOpen, onClose, session, messages, onSendMessage }) {
  const [inputMsg, setInputMsg] = useState("");
  const messagesEndRef = useRef(null);

  const role = session?.role || "hr";
  const isHrOrRecruiter = role === "hr" || role === "recruiter";
  const userSender = isHrOrRecruiter ? "HR / Corporate Recruiter" : "Placement Cell (CGPU)";

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;

    onSendMessage({
      id: `MSG-${Date.now()}`,
      senderRole: role,
      senderName: session?.name || (isHrOrRecruiter ? "InfoSpica HR Lead" : "Prof. Placement Coordinator"),
      senderEmail: session?.email || (isHrOrRecruiter ? "hr.lead@infospica.com" : "cgpu.coord@mbcet.ac.in"),
      text: inputMsg.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });

    setInputMsg("");
  };

  return (
    <div className="chat-drawer-backdrop" onClick={onClose}>
      <div
        className="chat-drawer-panel hr-cgpu-chat-panel"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="chat-drawer-header hr-chat-header">
          <div className="chat-header-title">
            <div className="chat-bot-icon hr-icon">
              <MessageSquare className="icon-sm" />
            </div>
            <div>
              <h3>
                {isHrOrRecruiter
                  ? "Chat with MBCET Placement Cell"
                  : "Chat with Corporate HR Managers"}
              </h3>
              <p>
                {isHrOrRecruiter
                  ? "Direct communication bridge with CGPU Coordinators & Faculty"
                  : "Direct communication bridge with Corporate HR Leads & Hiring Managers"}
              </p>
            </div>
          </div>
          <button type="button" className="chat-close-btn" onClick={onClose}>
            <X className="icon-sm" />
          </button>
        </div>

        {/* Message Container */}
        <div className="chat-messages-container" data-lenis-prevent>
          {messages.length === 0 ? (
            <div className="empty-chat-state">
              <MessageSquare className="icon-md text-muted" />
              <p>No messages exchanged yet.</p>
              <p className="sub-text">
                {isHrOrRecruiter
                  ? "Send an inquiry regarding campus interview schedules, drive eligibility, or candidate transcripts."
                  : "View and respond to corporate HR inquiries regarding student shortlists and placement drives."}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderRole === role;
              return (
                <div key={msg.id} className={`chat-bubble-row ${isMine ? "user" : "assistant"}`}>
                  <div className="chat-avatar">
                    {msg.senderRole === "hr" || msg.senderRole === "recruiter" ? (
                      <Users className="icon-xs" />
                    ) : (
                      <Briefcase className="icon-xs" />
                    )}
                  </div>
                  <div className={`chat-bubble-content hr-wa-bubble ${isMine ? "my-message" : "other-message"}`}>
                    <div className="hr-wa-sender">{msg.senderName}</div>
                    <div className="hr-wa-divider" />
                    <div className="hr-wa-body">{msg.text}</div>
                    <div className="hr-wa-footer">
                      <span className="hr-wa-time">{msg.timestamp}</span>
                      {isMine && <CheckCheck className="hr-wa-ticks" />}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <form className="chat-input-bar" onSubmit={handleSend}>
          <input
            type="text"
            className="chat-input"
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            placeholder={
              isHrOrRecruiter
                ? "Type message to Placement Cell Faculty..."
                : "Type message to Corporate HR Manager..."
            }
          />
          <button type="submit" className="chat-send-btn" disabled={!inputMsg.trim()}>
            <Send className="icon-xs" />
          </button>
        </form>
      </div>
    </div>
  );
}
