import { useEffect, useState } from "react";
import "./App.css";

// In dev, "/api" is proxied to the FastAPI server by vite.config.js.
// For a deployed frontend, set VITE_API_URL to the backend's public URL.
const API = import.meta.env.VITE_API_URL || "/api";

async function errorMessage(res, fallback) {
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
  } catch {
    // not JSON
  }
  return fallback;
}

const SLIDES = [
  { id: 0, prefix: "Desk", section: "Query Desk", sub: "Ask questions & upload PDFs" },
  { id: 1, prefix: "Overview", section: "Architecture", sub: "RAG pipeline & ledger index" },
];

// Turns the sources into short text, like "rules.pdf p.2"
function showSources(sources) {
  const names = sources.map((s) => `${s.source} p.${s.page}`);
  return [...new Set(names)].join(" · ");
}

function App() {
  // The app's memory
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pieces, setPieces] = useState(null);
  const [slide, setSlide] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  async function refreshStatus() {
    try {
      const res = await fetch(`${API}/`);
      if (!res.ok) return;
      const data = await res.json();
      setPieces(data.pieces);
    } catch {
      setPieces(null);
    }
  }

  useEffect(() => {
    let ignore = false;
    fetch(`${API}/`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!ignore && data) setPieces(data.pieces);
      })
      .catch(() => {
        if (!ignore) setPieces(null);
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        return;
      }
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (menuOpen) return;
      if (e.key === "ArrowRight") setSlide((s) => Math.min(SLIDES.length - 1, s + 1));
      if (e.key === "ArrowLeft") setSlide((s) => Math.max(0, s - 1));
      if (e.key === "m" || e.key === "M") setMenuOpen((o) => !o);
      if (e.key === "1") setSlide(0);
      if (e.key === "2") setSlide(1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  // Adds one message to the chat
  function addMessage(msg) {
    setMessages((old) => [...old, msg]);
  }

  // Runs when you press Ask
  async function askQuestion() {
    if (!question.trim() || loading) return;
    const myQuestion = question;
    addMessage({ role: "user", text: myQuestion });
    setQuestion("");
    setLoading(true);
    try {
      const res = await fetch(`${API}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: myQuestion }),
      });
      if (!res.ok) {
        addMessage({ role: "bot", text: await errorMessage(res, `Server error (${res.status}).`) });
      } else {
        const data = await res.json();
        addMessage({ role: "bot", text: data.answer, sources: data.sources });
      }
    } catch {
      addMessage({ role: "bot", text: "Oops! Is the backend running?" });
    }
    setLoading(false);
  }

  // BONUS: runs when you pick a PDF file
  async function uploadPdf(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    setLoading(true);
    try {
      const res = await fetch(`${API}/upload`, { method: "POST", body: form });
      if (!res.ok) throw new Error("Upload error");
      const data = await res.json();
      addMessage({ role: "bot", text: data.message });
      refreshStatus();
    } catch {
      addMessage({ role: "bot", text: "Upload failed. Try again." });
    }
    setLoading(false);
  }

  const currentSlide = SLIDES[slide];

  return (
    <>
      <div className="brand">
        <span className="mark" />
        Ledger<span className="sub">Ask My Notes</span>
      </div>

      <div className="section-tag">
        <span>{currentSlide.section}</span>
      </div>

      <div className="tm-credit">
        <span>{pieces === null ? "Backend Offline" : `${pieces} Pieces Indexed`}</span>
      </div>

      <div className="nav">
        <button
          type="button"
          aria-label="Previous slide"
          disabled={slide === 0}
          onClick={() => setSlide((s) => Math.max(0, s - 1))}
        >
          &larr;
        </button>
        <button
          type="button"
          className={`menu-btn${menuOpen ? " open" : ""}`}
          aria-label="Open table of exhibits"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="icon">
            <i />
            <i />
            <i />
          </span>
        </button>
        <div className="counter">
          p. <strong>{String(slide + 1).padStart(2, "0")}</strong>{" "}
          <span className="sep">of</span> {String(SLIDES.length).padStart(2, "0")}
        </div>
        <button
          type="button"
          aria-label="Next slide"
          disabled={slide === SLIDES.length - 1}
          onClick={() => setSlide((s) => Math.min(SLIDES.length - 1, s + 1))}
        >
          &rarr;
        </button>
      </div>

      <div className="deck">
        {/* SLIDE 1: QUERY DESK */}
        <section className={`slide${slide === 0 ? " active" : ""}`}>
          <div className="slide-inner s-desk">
            <header className="s-desk-head">
              <div>
                <div className="exhibit-label">Exhibit I &middot; Notes Desk</div>
                <h1 className="h-display">
                  Ask <em>My Notes</em>.
                </h1>
              </div>
              <div className="s-desk-meta">
                <strong>
                  {pieces === null ? "Waiting for FastAPI" : `${pieces} Pieces Ready`}
                </strong>
                <span>ChromaDB &middot; Groq AI</span>
              </div>
            </header>

            <div className="chat">
              {messages.length === 0 && (
                <div className="empty-ledger">
                  <span className="el-tag">Open-Book Ledger</span>
                  <h2>
                    Inquire directly against <em>your PDFs</em>.
                  </h2>
                  <p className="hint">
                    Upload a PDF with + PDF or ask a question below. Answers cite the exact source
                    file and page number.
                  </p>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  <span className="msg-role">
                    {m.role === "user" ? "Inquiry" : "Ledger Response"}
                  </span>
                  <p>{m.text}</p>
                  {m.sources && m.sources.length > 0 && (
                    <small>Sources &middot; {showSources(m.sources)}</small>
                  )}
                </div>
              ))}
              {loading && (
                <div className="msg bot">
                  <span className="msg-role">Ledger Response</span>
                  <p>Consulting your notes&hellip;</p>
                </div>
              )}
            </div>

            <div className="ask-box">
              <label className="btn-secondary upload">
                + PDF
                <input
                  type="file"
                  accept=".pdf"
                  hidden
                  disabled={loading}
                  onChange={uploadPdf}
                />
              </label>
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && askQuestion()}
                placeholder="Type your question…"
              />
              <button
                type="button"
                className="btn-primary"
                onClick={askQuestion}
                disabled={loading}
              >
                Ask &rarr;
              </button>
            </div>
          </div>
        </section>

        {/* SLIDE 2: OVERVIEW / ARCHITECTURE */}
        <section className={`slide${slide === 1 ? " active" : ""}`}>
          <div className="slide-inner s-cover">
            <div className="s-cover-top">
              <div className="tl">
                <span>
                  Ask My Notes <strong>RAG</strong>
                </span>
                <span>Local Notes Ledger</span>
              </div>
              <div className="tr">
                <span>
                  <strong>{pieces === null ? "Offline" : `${pieces} Pieces`}</strong>
                </span>
                <span>For personal PDF inquiry</span>
              </div>
            </div>

            <div className="s-cover-center">
              <div className="s-cover-eyebrow">Retrieval-Augmented</div>
              <h1 className="h-display">
                A <em>considered</em>
                <br />
                notes archive.
              </h1>
              <p className="s-cover-sub">
                Your PDFs are sliced into 800-character passages, indexed in ChromaDB, and
                answered strictly from retrieved evidence.
              </p>
              <button
                type="button"
                className="s-cover-start"
                onClick={() => setSlide(0)}
              >
                Return to query desk &rarr;
              </button>
            </div>

            <div className="s-cover-bot">
              <div className="item">
                <span className="lbl">The Table</span>
                <span className="val">
                  React &amp; <em>Vite</em>
                </span>
              </div>
              <div className="item">
                <span className="lbl">The Waiter</span>
                <span className="val">FastAPI Server</span>
              </div>
              <div className="item">
                <span className="lbl">The Shelf</span>
                <span className="val">
                  ChromaDB <em>Index</em>
                </span>
              </div>
              <div className="item">
                <span className="lbl">The Chef</span>
                <span className="val">Groq AI</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* POPUP MENU */}
      <div
        className={`menu-overlay${menuOpen ? " open" : ""}`}
        onClick={() => setMenuOpen(false)}
      />
      <div
        className={`menu-panel${menuOpen ? " open" : ""}`}
        role="dialog"
        aria-label="Table of exhibits"
      >
        <div className="menu-header">
          <h3>
            Table of <em>exhibits</em>
          </h3>
          <div className="menu-meta">
            {String(slide + 1).padStart(2, "0")} / {String(SLIDES.length).padStart(2, "0")}
          </div>
        </div>
        <div className="menu-list">
          {SLIDES.map((s, i) => (
            <div
              key={s.id}
              className={`menu-item${slide === i ? " current" : ""}`}
              onClick={() => {
                setSlide(i);
                setMenuOpen(false);
              }}
            >
              <span className="mi-num">{s.prefix}</span>
              <div>
                <div className="mi-label">{s.section}</div>
                <div className="mi-sub">{s.sub}</div>
              </div>
              <span className="mi-arr">&rarr;</span>
            </div>
          ))}
        </div>
        <div className="menu-footer">
          <span>
            Press <kbd>M</kbd> to toggle
          </span>
          <span>
            <kbd>1</kbd>&ndash;<kbd>2</kbd> direct jump
          </span>
        </div>
      </div>
    </>
  );
}

export default App;
