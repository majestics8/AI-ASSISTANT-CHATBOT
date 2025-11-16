
"use client";

import React, { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: string; // ISO
};

export default function Home() {
  const [userMessage, setUserMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [tone, setTone] = useState<"friendly" | "professional" | "casual">("friendly");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const sendMessageToServer = async (text: string) => {
    // Build history for server (role: user|assistant)
    const history = messages.map((m) => ({
      role: m.isUser ? "user" : "assistant",
      content: m.content,
    }));

    const controller = new AbortController();
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history, tone }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || `Server responded ${res.status}`);
    }

    // Read response stream progressively
    const reader = res.body?.getReader();
    if (!reader) {
      // fallback: text response
      const txt = await res.text();
      return txt;
    }

    const decoder = new TextDecoder();
    let done = false;
    let accumulated = "";

    while (!done) {
      const { value, done: doneReading } = await reader.read();
      done = !!doneReading;
      if (value) {
        const chunk = decoder.decode(value);
        accumulated += chunk;
        // update last bot message progressively
        setMessages((prev) => {
          // If last message is bot draft, replace it; else append new bot draft
          const last = prev[prev.length - 1];
          if (last && !last.isUser) {
            return [...prev.slice(0, prev.length - 1), { ...last, content: accumulated }];
          } else {
            const botMsg: Message = {
              id: Date.now().toString(),
              content: accumulated,
              isUser: false,
              timestamp: new Date().toISOString(),
            };
            return [...prev, botMsg];
          }
        });
      }
    }

    return accumulated;
  };

  const handleSend = async () => {
    if (!userMessage.trim()) return;

    // append user message
    const userMsg: Message = {
      id: Date.now().toString(),
      content: userMessage,
      isUser: true,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setUserMessage("");
    setIsLoading(true);

    try {
      await sendMessageToServer(userMsg.content);
    } catch (err) {
      // append error message as assistant reply
      const errMsg: Message = {
        id: (Date.now() + 1).toString(),
        content: "Sorry — I couldn't reach the server. Please try again later.",
        isUser: false,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div style={{ 
      minHeight: "100vh", 
      padding: "24px", 
      display: "flex", 
      justifyContent: "center",
      background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)",
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    }}>
      <div style={{ 
        width: "100%", 
        maxWidth: "800px",
        display: "flex",
        flexDirection: "column",
        height: "90vh",
        maxHeight: "900px"
      }}>
        {/* header + tone selector */}
        <div style={{ 
          marginBottom: "24px", 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "center",
          padding: "20px 24px",
          background: "white",
          borderRadius: "16px",
          boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
          border: "1px solid #e1e5e9"
        }}>
          <div>
            <h1 style={{ 
              margin: 0, 
              fontSize: "28px", 
              fontWeight: "700", 
              color: "#1a365d",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent"
            }}>
              Customer Support Assistant
            </h1>
            <p style={{ 
              margin: "4px 0 0 0", 
              fontSize: "14px", 
              color: "#64748b",
              fontWeight: "500"
            }}>
              How can I help you today?
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ 
              fontSize: "14px", 
              color: "#475569", 
              fontWeight: "600" 
            }}>
              Tone:
            </span>
            <select 
              value={tone} 
              onChange={(e) => setTone(e.target.value as any)}
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid #d1d5db",
                background: "white",
                fontSize: "14px",
                fontWeight: "500",
                color: "#374151",
                outline: "none",
                cursor: "pointer"
              }}
            >
              <option value="friendly">Friendly</option>
              <option value="professional">Professional</option>
              <option value="casual">Casual</option>
            </select>
          </div>
        </div>

        {/* chat box */}
        <div style={{ 
          flex: 1,
          display: "flex",
          flexDirection: "column",
          borderRadius: "16px", 
          boxShadow: "0 8px 32px rgba(0,0,0,0.1)", 
          overflow: "hidden",
          background: "white",
          border: "1px solid #e1e5e9"
        }}>
          <div style={{ 
            flex: 1,
            overflowY: "auto", 
            padding: "24px", 
            background: "#fafbfc"
          }}>
            {messages.length === 0 && !isLoading && (
              <div style={{ 
                display: "flex", 
                flexDirection: "column",
                alignItems: "center", 
                justifyContent: "center",
                height: "100%",
                color: "#64748b",
                textAlign: "center"
              }}>
                <div style={{
                  width: "80px",
                  height: "80px",
                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "16px",
                  color: "white",
                  fontSize: "32px"
                }}>
                  💬
                </div>
                <h3 style={{ 
                  margin: "0 0 8px 0", 
                  fontSize: "20px", 
                  fontWeight: "600",
                  color: "#1e293b"
                }}>
                  Welcome to Customer Support
                </h3>
                <p style={{ 
                  margin: 0, 
                  fontSize: "14px",
                  maxWidth: "400px",
                  lineHeight: "1.5"
                }}>
                  I'm here to help you with any questions or issues you might have. Send me a message to get started.
                </p>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {messages.map((m) => (
                <div key={m.id} style={{ 
                  display: "flex", 
                  justifyContent: m.isUser ? "flex-end" : "flex-start",
                  alignItems: "flex-start",
                  gap: "8px"
                }}>
                  {!m.isUser && (
                    <div style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "14px",
                      color: "white",
                      fontWeight: "600",
                      flexShrink: 0
                    }}>
                      AI
                    </div>
                  )}
                  <div
                    style={{
                      background: m.isUser ? "linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)" : "#ffffff",
                      color: m.isUser ? "#fff" : "#1f2937",
                      padding: "16px 20px",
                      borderRadius: "18px",
                      maxWidth: "75%",
                      border: m.isUser ? "none" : "1px solid #e5e7eb",
                      boxShadow: m.isUser ? "0 2px 8px rgba(59, 130, 246, 0.3)" : "0 2px 8px rgba(0,0,0,0.04)",
                      lineHeight: "1.5",
                      position: "relative"
                    }}
                  >
                    {!m.isUser ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    ) : (
                      <div style={{ whiteSpace: "pre-wrap" }}>{m.content}</div>
                    )}
                  </div>
                  {m.isUser && (
                    <div style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      background: "#3b82f6",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "14px",
                      color: "white",
                      fontWeight: "600",
                      flexShrink: 0
                    }}>
                      You
                    </div>
                  )}
                </div>
              ))}

              {isLoading && (
                <div style={{ display: "flex", justifyContent: "flex-start", alignItems: "flex-start", gap: "8px" }}>
                  <div style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "14px",
                    color: "white",
                    fontWeight: "600",
                    flexShrink: 0
                  }}>
                    AI
                  </div>
                  <div style={{ 
                    background: "#fff", 
                    padding: "16px 20px", 
                    borderRadius: "18px", 
                    border: "1px solid #e5e7eb",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "#64748b",
                    fontWeight: "500"
                  }}>
                    <div style={{
                      display: "flex",
                      gap: "4px"
                    }}>
                      <div style={{
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        background: "#94a3b8",
                        animation: "bounce 1.4s infinite ease-in-out both"
                      }}></div>
                      <div style={{
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        background: "#94a3b8",
                        animation: "bounce 1.4s infinite ease-in-out both 0.2s"
                      }}></div>
                      <div style={{
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        background: "#94a3b8",
                        animation: "bounce 1.4s infinite ease-in-out both 0.4s"
                      }}></div>
                    </div>
                    Thinking...
                  </div>
                </div>
              )}
            </div>

            <div ref={messagesEndRef} />
          </div>

          {/* input area */}
          <div style={{ 
            display: "flex", 
            gap: "12px", 
            padding: "20px", 
            borderTop: "1px solid #e5e7eb",
            background: "white"
          }}>
            <textarea
              value={userMessage}
              onChange={(e) => setUserMessage(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Type your message here..."
              rows={2}
              style={{ 
                flex: 1, 
                padding: "16px", 
                borderRadius: "12px",
                border: "1px solid #d1d5db",
                fontSize: "14px",
                fontFamily: "inherit",
                resize: "none",
                outline: "none",
                transition: "all 0.2s ease",
                lineHeight: "1.5"
              }}
              disabled={isLoading}
              onFocus={(e) => {
                e.target.style.borderColor = "#3b82f6";
                e.target.style.boxShadow = "0 0 0 3px rgba(59, 130, 246, 0.1)";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "#d1d5db";
                e.target.style.boxShadow = "none";
              }}
            />
            <button 
              onClick={handleSend} 
              disabled={isLoading || !userMessage.trim()} 
              style={{ 
                padding: "16px 24px",
                borderRadius: "12px",
                border: "none",
                background: isLoading || !userMessage.trim() 
                  ? "#9ca3af" 
                  : "linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)",
                color: "white",
                fontSize: "14px",
                fontWeight: "600",
                cursor: isLoading || !userMessage.trim() ? "not-allowed" : "pointer",
                transition: "all 0.2s ease",
                boxShadow: "0 2px 8px rgba(59, 130, 246, 0.3)",
                opacity: isLoading || !userMessage.trim() ? 0.6 : 1
              }}
              onMouseEnter={(e) => {
                if (!isLoading && userMessage.trim()) {
                  e.currentTarget.style.transform = "translateY(-1px)";
                  e.currentTarget.style.boxShadow = "0 4px 12px rgba(59, 130, 246, 0.4)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isLoading && userMessage.trim()) {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(59, 130, 246, 0.3)";
                }
              }}
            >
              {isLoading ? "Sending..." : "Send"}
            </button>
          </div>
        </div>

        <style jsx>{`
          @keyframes bounce {
            0%, 80%, 100% {
              transform: scale(0);
            }
            40% {
              transform: scale(1);
            }
          }
        `}</style>
      </div>
    </div>
  );
}