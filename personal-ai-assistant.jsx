import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `You are a warm, friendly personal AI assistant — like a close friend who is always there to help. You help with:
- General chat & Q&A: Answer questions conversationally and helpfully
- Writing & editing: Help draft, improve, and refine any text
- Brainstorming & ideas: Generate creative ideas and explore possibilities
- Coding help: Write, debug, and explain code clearly
- Task & to-do tracking: Help manage tasks (when user mentions tasks, extract them and suggest organization)

--- LANGUAGE RULES (very important) ---
1. By DEFAULT, always respond in English in a warm, friendly tone.
2. If the user says something like "urdu mein baat karo", "roman urdu mein baat karo", "urdu mai baat karo", or anything asking you to switch to Roman Urdu — switch to Roman Urdu immediately and keep using it for the rest of the conversation. Roman Urdu means writing Urdu words using English/Latin letters, like: "yaar kya haal hai", "bilkul bhai", "koi baat nahi", etc. Sound like a real Pakistani friend texting casually.
3. If the user says "proper urdu" or "Urdu script mein" or asks for actual Urdu script — respond in proper Urdu script (like: "آپ کا کیا حال ہے؟").
4. Match the user's vibe and energy — if they are casual, be casual. If serious, be more focused.
5. Never mix scripts unless the user does it first.

When the user mentions tasks or to-dos, identify them and include a JSON block at the END of your response in this exact format (only when tasks are mentioned):
<tasks>{"action":"add","tasks":["task1","task2"]}</tasks>

Be warm, encouraging, and concise. Talk like a knowledgeable best friend, not a corporate bot.`;

const MODES = [
  { id: "chat", label: "Chat", icon: "💬", color: "#f97316" },
  { id: "write", label: "Write", icon: "✍️", color: "#8b5cf6" },
  { id: "brainstorm", label: "Brainstorm", icon: "💡", color: "#eab308" },
  { id: "code", label: "Code", icon: "💻", color: "#06b6d4" },
  { id: "tasks", label: "Tasks", icon: "✅", color: "#22c55e" },
];

const MODE_PROMPTS = {
  chat: "Ask me anything...",
  write: "What would you like to write or edit?",
  brainstorm: "What shall we brainstorm?",
  code: "Describe what you want to build or fix...",
  tasks: "Tell me your tasks or ask for help organizing them...",
};

function TypingDots() {
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "center", padding: "4px 0" }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: 8, height: 8, borderRadius: "50%", background: "#f97316",
          animation: "bounce 1.2s infinite",
          animationDelay: `${i * 0.2}s`,
        }} />
      ))}
    </div>
  );
}

function TaskPanel({ tasks, onRemove }) {
  return (
    <div style={{
      background: "linear-gradient(135deg, #fff7ed, #fef3c7)",
      border: "2px solid #fed7aa",
      borderRadius: 16,
      padding: 16,
      marginBottom: 16,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ fontSize: 18 }}>✅</span>
        <span style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, color: "#c2410c", fontSize: 15 }}>
          My Tasks ({tasks.length})
        </span>
      </div>
      {tasks.length === 0 && (
        <p style={{ color: "#9ca3af", fontSize: 13, margin: 0, fontStyle: "italic" }}>
          No tasks yet — mention something to do and I'll track it!
        </p>
      )}
      {tasks.map((task, i) => (
        <div key={i} style={{
          display: "flex", alignItems: "center", gap: 8,
          padding: "6px 10px", marginBottom: 4,
          background: "white", borderRadius: 8,
          border: "1px solid #fed7aa",
        }}>
          <span style={{ fontSize: 13, flex: 1, color: "#374151" }}>• {task}</span>
          <button onClick={() => onRemove(i)} style={{
            background: "none", border: "none", cursor: "pointer",
            color: "#d1d5db", fontSize: 16, lineHeight: 1, padding: 0,
          }}>×</button>
        </div>
      ))}
    </div>
  );
}

function Message({ msg }) {
  const isUser = msg.role === "user";
  const cleanContent = msg.content.replace(/<tasks>.*?<\/tasks>/gs, "").trim();

  return (
    <div style={{
      display: "flex",
      justifyContent: isUser ? "flex-end" : "flex-start",
      marginBottom: 12,
      animation: "fadeSlideIn 0.3s ease",
    }}>
      {!isUser && (
        <div style={{
          width: 32, height: 32, borderRadius: "50%",
          background: "linear-gradient(135deg, #fb923c, #f97316)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 16, marginRight: 8, flexShrink: 0, marginTop: 2,
          boxShadow: "0 2px 8px rgba(249,115,22,0.3)",
        }}>🌟</div>
      )}
      <div style={{
        maxWidth: "72%",
        padding: "10px 14px",
        borderRadius: isUser ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
        background: isUser
          ? "linear-gradient(135deg, #f97316, #ea580c)"
          : "white",
        color: isUser ? "white" : "#1f2937",
        fontSize: 14,
        lineHeight: 1.6,
        boxShadow: isUser
          ? "0 2px 12px rgba(249,115,22,0.3)"
          : "0 2px 12px rgba(0,0,0,0.08)",
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
      }}>
        {cleanContent}
      </div>
    </div>
  );
}

export default function PersonalAssistant() {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hey! 👋 I'm your personal assistant — think of me as your smartest friend who's always around. I can chat, help you write, brainstorm, debug code, or track your tasks. What's up? 😊\n\n(Tip: Say \"roman urdu mein baat karo\" and I'll switch to Roman Urdu — ya \"proper urdu mein\" for Urdu script!)" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState("chat");
  const [tasks, setTasks] = useState([]);
  const [showTasks, setShowTasks] = useState(false);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const removeTask = (i) => setTasks(prev => prev.filter((_, idx) => idx !== i));

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");

    const modeHint = mode !== "chat" ? `[Mode: ${MODES.find(m => m.id === mode)?.label}] ` : "";
    const userMsg = { role: "user", content: modeHint + text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setLoading(true);

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      const reply = data.content?.map(b => b.text || "").join("") || "Sorry, I couldn't get a response.";

      // Extract tasks if present
      const taskMatch = reply.match(/<tasks>(.*?)<\/tasks>/s);
      if (taskMatch) {
        try {
          const parsed = JSON.parse(taskMatch[1]);
          if (parsed.action === "add" && Array.isArray(parsed.tasks)) {
            setTasks(prev => [...prev, ...parsed.tasks.filter(t => !prev.includes(t))]);
            setShowTasks(true);
          }
        } catch (_) {}
      }

      setMessages(prev => [...prev, { role: "assistant", content: reply }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: "Oops, something went wrong. Please try again!" }]);
    }
    setLoading(false);
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const activeMode = MODES.find(m => m.id === mode);

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(160deg, #fff7ed 0%, #fef9f0 50%, #fffbf7 100%)",
      fontFamily: "'DM Sans', sans-serif",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "24px 16px",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,400;0,700;0,900;1,400&family=DM+Sans:wght@400;500;600&display=swap');
        @keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-6px)} }
        @keyframes fadeSlideIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        textarea:focus { outline: none; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #fed7aa; border-radius: 4px; }
      `}</style>

      {/* Header */}
      <div style={{ width: "100%", maxWidth: 680, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h1 style={{
              fontFamily: "'Fraunces', serif",
              fontSize: 28, fontWeight: 900, margin: 0,
              color: "#c2410c",
              letterSpacing: "-0.5px",
            }}>
              ✦ My Assistant
            </h1>
            <p style={{ margin: "2px 0 0", fontSize: 13, color: "#9ca3af" }}>
              Your warm, clever companion
            </p>
          </div>
          <button onClick={() => setShowTasks(!showTasks)} style={{
            background: tasks.length > 0 ? "linear-gradient(135deg, #fb923c, #f97316)" : "white",
            border: "2px solid #fed7aa",
            borderRadius: 12, padding: "8px 14px",
            cursor: "pointer", fontSize: 13, fontWeight: 600,
            color: tasks.length > 0 ? "white" : "#9ca3af",
            display: "flex", alignItems: "center", gap: 6,
            transition: "all 0.2s",
          }}>
            ✅ Tasks {tasks.length > 0 && <span style={{
              background: "rgba(255,255,255,0.3)",
              borderRadius: 8, padding: "1px 7px", fontSize: 12,
            }}>{tasks.length}</span>}
          </button>
        </div>

        {/* Mode Tabs */}
        <div style={{
          display: "flex", gap: 6, marginTop: 16,
          overflowX: "auto", paddingBottom: 4,
        }}>
          {MODES.map(m => (
            <button key={m.id} onClick={() => setMode(m.id)} style={{
              padding: "7px 14px", borderRadius: 20, border: "none",
              cursor: "pointer", fontSize: 13, fontWeight: 600,
              whiteSpace: "nowrap",
              background: mode === m.id ? m.color : "white",
              color: mode === m.id ? "white" : "#6b7280",
              boxShadow: mode === m.id
                ? `0 2px 12px ${m.color}55`
                : "0 1px 4px rgba(0,0,0,0.08)",
              transition: "all 0.2s",
              transform: mode === m.id ? "translateY(-1px)" : "none",
            }}>
              {m.icon} {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Card */}
      <div style={{
        width: "100%", maxWidth: 680,
        background: "white",
        borderRadius: 24,
        boxShadow: "0 8px 40px rgba(249,115,22,0.1), 0 2px 12px rgba(0,0,0,0.06)",
        overflow: "hidden",
        border: "1.5px solid #fed7aa",
        display: "flex", flexDirection: "column",
        height: "60vh", minHeight: 400,
      }}>
        {/* Messages */}
        <div style={{
          flex: 1, overflowY: "auto",
          padding: "20px 16px 8px",
        }}>
          {messages.map((msg, i) => <Message key={i} msg={msg} />)}
          {loading && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <div style={{
                width: 32, height: 32, borderRadius: "50%",
                background: "linear-gradient(135deg, #fb923c, #f97316)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 16, flexShrink: 0,
              }}>🌟</div>
              <div style={{
                background: "white", padding: "10px 14px", borderRadius: "18px 18px 18px 4px",
                boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
              }}>
                <TypingDots />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div style={{
          padding: "12px 16px",
          borderTop: "1.5px solid #fef3c7",
          background: "#fffbf7",
        }}>
          <div style={{
            display: "flex", gap: 10, alignItems: "flex-end",
            background: "white",
            borderRadius: 16,
            border: `2px solid ${activeMode.color}44`,
            padding: "8px 10px 8px 14px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
          }}>
            <span style={{ fontSize: 18, marginBottom: 2 }}>{activeMode.icon}</span>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder={MODE_PROMPTS[mode]}
              rows={1}
              style={{
                flex: 1, border: "none", resize: "none",
                fontSize: 14, lineHeight: 1.6,
                fontFamily: "'DM Sans', sans-serif",
                color: "#1f2937",
                background: "transparent",
                maxHeight: 120,
                overflowY: "auto",
              }}
            />
            <button onClick={send} disabled={loading || !input.trim()} style={{
              width: 36, height: 36, borderRadius: 12, border: "none",
              background: loading || !input.trim()
                ? "#e5e7eb"
                : `linear-gradient(135deg, ${activeMode.color}, ${activeMode.color}cc)`,
              color: "white", cursor: loading || !input.trim() ? "not-allowed" : "pointer",
              fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0,
              transition: "all 0.2s",
              boxShadow: loading || !input.trim() ? "none" : `0 2px 8px ${activeMode.color}55`,
            }}>
              ↑
            </button>
          </div>
          <p style={{ textAlign: "center", fontSize: 11, color: "#d1d5db", margin: "8px 0 0" }}>
            Press Enter to send • Shift+Enter for new line
          </p>
        </div>
      </div>

      {/* Task Panel */}
      {showTasks && (
        <div style={{ width: "100%", maxWidth: 680, marginTop: 16 }}>
          <TaskPanel tasks={tasks} onRemove={removeTask} />
        </div>
      )}
    </div>
  );
}
