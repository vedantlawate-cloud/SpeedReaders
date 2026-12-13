import { useEffect, useMemo, useRef, useState } from 'react';
import {
  HIGHLIGHT_COLORS,
  splitWordForHighlight,
  tokenizeText,
} from './utils/wordHighlight.js';

const FALLBACK_TEXT =
  'Welcome to FastRead. Paste any text you want to read quickly and calmly, one word at a time.';

const SPEED_PRESETS = [
  { label: 'Calm', wpm: 180 },
  { label: 'Steady', wpm: 250 },
  { label: 'Fast', wpm: 350 },
  { label: 'Turbo', wpm: 500 },
];

const FONT_OPTIONS = [
  {
    key: 'mono',
    name: 'JetBrains Mono',
    short: 'Mono',
    desc: 'Fixed-width letters for steady focal alignment',
    family: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  },
  {
    key: 'atkinson',
    name: 'Atkinson Hyperlegible',
    short: 'Hyperlegible',
    desc: 'Designed for maximum letter distinction & focus',
    family: "'Atkinson Hyperlegible', Verdana, Geneva, sans-serif",
  },
  {
    key: 'inter',
    name: 'Inter Sans',
    short: 'Sans',
    desc: 'Clean, modern geometric sans-serif',
    family: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  {
    key: 'grotesk',
    name: 'Space Grotesk',
    short: 'Grotesk',
    desc: 'Wide, rhythmic display proportions',
    family: "'Space Grotesk', 'Trebuchet MS', sans-serif",
  },
  {
    key: 'serif',
    name: 'Merriweather Serif',
    short: 'Serif',
    desc: 'Classic book-style serif typography',
    family: "'Merriweather', Georgia, 'Times New Roman', serif",
  },
];

export default function App() {
  const [passages, setPassages] = useState([]);
  const [activePassageId, setActivePassageId] = useState(null);
  const [text, setText] = useState(FALLBACK_TEXT);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [wpm, setWpm] = useState(250);
  const [highlightColor, setHighlightColor] = useState('red');
  const [fontKey, setFontKey] = useState('mono');
  const [isReadingAloud, setIsReadingAloud] = useState(false);
  const [storageMode, setStorageMode] = useState('connecting');
  const [feedback, setFeedback] = useState('');

  // Modal states
  const [showTextModal, setShowTextModal] = useState(false);
  const [showFontModal, setShowFontModal] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftText, setDraftText] = useState('');
  const [saving, setSaving] = useState(false);

  const timerRef = useRef(null);
  const feedbackTimerRef = useRef(null);
  const words = useMemo(() => tokenizeText(text), [text]);
  const currentWord = words[currentIndex] || '';
  const { before, highlight, after } = useMemo(
    () => splitWordForHighlight(currentWord),
    [currentWord]
  );

  function showFeedback(message) {
    setFeedback(message);
    clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setFeedback(''), 1200);
  }

  // Sync CSS variables for highlight color and word font
  useEffect(() => {
    const hex = HIGHLIGHT_COLORS[highlightColor]?.hex || '#ff3b3b';
    document.documentElement.style.setProperty('--highlight-color', hex);
  }, [highlightColor]);

  useEffect(() => {
    const selectedFont =
      FONT_OPTIONS.find((f) => f.key === fontKey) || FONT_OPTIONS[0];
    document.documentElement.style.setProperty('--word-font', selectedFont.family);
  }, [fontKey]);

  // Load health & saved passages from Express/MongoDB backend
  useEffect(() => {
    async function loadInitial() {
      try {
        const [healthRes, passagesRes] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/passages'),
        ]);
        if (healthRes.ok) {
          const health = await healthRes.json();
          setStorageMode(health.storage || 'ready');
        }
        if (passagesRes.ok) {
          const data = await passagesRes.json();
          setPassages(data);
          if (data.length > 0) {
            const first = data[0];
            setActivePassageId(first._id);
            setText(first.text);
            setWpm(first.lastWpm || 250);
            setHighlightColor(first.highlightColor || 'red');
            setCurrentIndex(
              Math.min(first.lastPosition || 0, tokenizeText(first.text).length - 1)
            );
          }
        }
      } catch {
        setStorageMode('offline-local');
      }
    }
    loadInitial();
  }, []);

  // Playback interval for RSVP word-by-word display
  useEffect(() => {
    if (!isPlaying || words.length === 0) {
      clearInterval(timerRef.current);
      return;
    }

    const intervalMs = Math.max(60, Math.round(60000 / wpm));
    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev + 1 >= words.length) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => clearInterval(timerRef.current);
  }, [isPlaying, wpm, words.length]);

  // Cleanup timers and speech synthesis on unmount
  useEffect(() => {
    return () => {
      clearTimeout(feedbackTimerRef.current);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Keyboard shortcuts: Space (Play/Pause), Left/Right arrows (Rewind/Fast Forward)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (showTextModal || showFontModal) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleFastForward();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleRewind();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function handleTogglePlay() {
    if (words.length === 0) return;
    if (!isPlaying && currentIndex >= words.length - 1) {
      setCurrentIndex(0);
    }
    setIsPlaying((prev) => {
      showFeedback(!prev ? 'Playing' : 'Paused');
      return !prev;
    });
  }

  function handleFastForward() {
    if (words.length === 0) return;
    setCurrentIndex((prev) => Math.min(words.length - 1, prev + 10));
    showFeedback('+10 words');
  }

  function handleRewind() {
    if (words.length === 0) return;
    setCurrentIndex((prev) => Math.max(0, prev - 10));
    showFeedback('-10 words');
  }

  function handleRestart() {
    setIsPlaying(false);
    setCurrentIndex(0);
    stopReadAloud();
    showFeedback('Restarted');
  }

  function adjustSpeed(nextWpm) {
    const clamped = Math.min(800, Math.max(80, nextWpm));
    setWpm(clamped);
    showFeedback(`${clamped} WPM`);
  }

  function stopReadAloud() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsReadingAloud(false);
  }

  function handleReadAloud() {
    if (!('speechSynthesis' in window)) {
      alert('Read Aloud is not supported in this browser.');
      return;
    }

    if (isReadingAloud) {
      stopReadAloud();
      showFeedback('Voice stopped');
      return;
    }

    window.speechSynthesis.cancel();
    const remainingText = words.slice(currentIndex).join(' ');
    if (!remainingText) return;

    const utterance = new SpeechSynthesisUtterance(remainingText);
    utterance.rate = Math.min(2.0, Math.max(0.7, wpm / 220));
    utterance.onend = () => setIsReadingAloud(false);
    utterance.onerror = () => setIsReadingAloud(false);

    setIsReadingAloud(true);
    showFeedback('Reading aloud');
    window.speechSynthesis.speak(utterance);
  }

  function handleColorChange(colorKey) {
    setHighlightColor(colorKey);
    showFeedback(`Highlight: ${HIGHLIGHT_COLORS[colorKey].name}`);
    if (activePassageId) {
      fetch(`/api/passages/${activePassageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ highlightColor: colorKey }),
      }).catch(() => {});
    }
  }

  function handleProgressClick(e) {
    if (words.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setCurrentIndex(Math.floor(ratio * (words.length - 1)));
  }

  function openTextModal() {
    setIsPlaying(false);
    setDraftTitle('');
    setDraftText(text);
    setShowTextModal(true);
  }

  function handleUseTextImmediately() {
    if (!draftText.trim()) return;
    stopReadAloud();
    setActivePassageId(null);
    setText(draftText.trim());
    setCurrentIndex(0);
    setShowTextModal(false);
    showFeedback('Text loaded');
  }

  async function handleSavePassage() {
    if (!draftText.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/passages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draftTitle.trim() || undefined,
          text: draftText.trim(),
          lastWpm: wpm,
          highlightColor,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setPassages((prev) => [created, ...prev]);
        setActivePassageId(created._id);
        setText(created.text);
        setCurrentIndex(0);
        setShowTextModal(false);
        showFeedback('Saved & loaded');
      } else {
        handleUseTextImmediately();
      }
    } catch {
      handleUseTextImmediately();
    } finally {
      setSaving(false);
    }
  }

  function handleSelectPassage(passage) {
    stopReadAloud();
    setIsPlaying(false);
    setActivePassageId(passage._id);
    setText(passage.text);
    setCurrentIndex(0);
    if (passage.lastWpm) setWpm(passage.lastWpm);
    if (passage.highlightColor) setHighlightColor(passage.highlightColor);
    setShowTextModal(false);
    showFeedback('Passage loaded');
  }

  async function handleDeletePassage(e, id) {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/passages/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setPassages((prev) => prev.filter((p) => p._id !== id));
      }
    } catch {
      // Ignore if offline
    }
  }

  const progressPct =
    words.length > 1 ? Math.round((currentIndex / (words.length - 1)) * 100) : 0;

  return (
    <div className="app-shell">
      {/* More than half the screen: single-word RSVP display */}
      <main className="stage-section">
        <header className="stage-topbar">
          <div className="brand-badge">
            <span className="brand-dot" />
            <span>FastRead</span>
          </div>
          <div className="stage-meta">
            <span>{wpm} WPM</span>
            <span>•</span>
            <span>Storage: {storageMode}</span>
          </div>
        </header>

        {feedback && <div className="stage-feedback">{feedback}</div>}

        <div
          className="word-stage"
          onClick={handleTogglePlay}
          title="Click anywhere or press Space to Play / Pause"
        >
          <div className="focal-guide top" />
          <div className="word-display" aria-live="polite">
            <span className="word-before">{before}</span>
            <span className="word-highlight">{highlight}</span>
            <span className="word-after">{after}</span>
          </div>
          <div className="focal-guide bottom" />
        </div>

        <div className="stage-footer">
          <div className="progress-row">
            <span>
              Word {words.length > 0 ? currentIndex + 1 : 0} of {words.length}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div
            className="progress-track"
            onClick={handleProgressClick}
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </main>

      {/* Remaining part of the screen: Comfortable & interactive controls */}
      <section className="controls-section" aria-label="Reader Controls">
        <div className="controls-grid">
          <div className="primary-controls">
            <button
              type="button"
              className="btn"
              onClick={handleRestart}
              title="Restart from beginning"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span>Restart</span>
            </button>

            <button
              type="button"
              className="btn"
              onClick={handleRewind}
              title="Back 10 words (Left Arrow)"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="11 19 2 12 11 5 11 19" />
                <polygon points="22 19 13 12 22 5 22 19" />
              </svg>
              <span>-10</span>
            </button>

            <button
              type="button"
              className={`btn btn-primary ${isPlaying ? 'playing' : ''}`}
              onClick={handleTogglePlay}
            >
              {isPlaying ? (
                <>
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="6 4 20 12 6 20 6 4" />
                  </svg>
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="btn"
              onClick={handleFastForward}
              title="Fast forward 10 words (Right Arrow)"
            >
              <span>Fast Forward</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="13 19 22 12 13 5 13 19" />
                <polygon points="2 19 11 12 2 5 2 19" />
              </svg>
            </button>

            <button
              type="button"
              className={`btn ${isReadingAloud ? 'btn-active' : ''}`}
              onClick={handleReadAloud}
            >
              {isReadingAloud ? (
                <>
                  <span className="voice-waves" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span>Stop Voice</span>
                </>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                  <span>Read Aloud</span>
                </>
              )}
            </button>

            <button type="button" className="btn" onClick={() => setShowFontModal(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="4 7 4 4 20 4 20 7" />
                <line x1="9" y1="20" x2="15" y2="20" />
                <line x1="12" y1="4" x2="12" y2="20" />
              </svg>
              <span>
                Font:{' '}
                {(FONT_OPTIONS.find((f) => f.key === fontKey) || FONT_OPTIONS[0]).short}
              </span>
            </button>

            <button type="button" className="btn" onClick={openTextModal}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              <span>Paste / Passages</span>
            </button>
          </div>

          <div className="secondary-controls">
            <div className="speed-control">
              <span className="speed-label">
                Speed: <strong>{wpm}</strong> WPM
              </span>
              <button
                type="button"
                className="speed-step-btn"
                onClick={() => adjustSpeed(wpm - 25)}
                title="Slower (-25 WPM)"
                aria-label="Decrease speed by 25 WPM"
              >
                −
              </button>
              <input
                type="range"
                min={80}
                max={800}
                step={10}
                value={wpm}
                onChange={(e) => setWpm(Number(e.target.value))}
                className="speed-slider"
                aria-label="Words per minute"
              />
              <button
                type="button"
                className="speed-step-btn"
                onClick={() => adjustSpeed(wpm + 25)}
                title="Faster (+25 WPM)"
                aria-label="Increase speed by 25 WPM"
              >
                +
              </button>
              <div className="speed-presets">
                {SPEED_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={`preset-pill ${wpm === preset.wpm ? 'active' : ''}`}
                    onClick={() => adjustSpeed(preset.wpm)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rgb-group" role="group" aria-label="Highlight color">
              <span className="rgb-label">Highlight:</span>
              {Object.entries(HIGHLIGHT_COLORS).map(([key, info]) => (
                <button
                  key={key}
                  type="button"
                  className={`rgb-btn ${highlightColor === key ? 'selected' : ''}`}
                  onClick={() => handleColorChange(key)}
                  title={`Highlight color: ${info.name}`}
                >
                  <span className={`rgb-dot ${key}`} />
                  <span>{info.name}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="hint-text">
            Shortcuts: Space = Play/Pause • Left/Right Arrows = Rewind / Fast Forward
          </p>
        </div>
      </section>

      {showFontModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowFontModal(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Choose a Reading Font (Live Demo)</h2>
              <button
                type="button"
                className="btn"
                onClick={() => setShowFontModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="font-grid">
              {FONT_OPTIONS.map((font) => (
                <button
                  key={font.key}
                  type="button"
                  className={`font-card ${fontKey === font.key ? 'selected' : ''}`}
                  onClick={() => {
                    setFontKey(font.key);
                    showFeedback(`Font: ${font.short}`);
                    setShowFontModal(false);
                  }}
                >
                  <span className="font-card-name">{font.name}</span>
                  <span className="font-card-desc">{font.desc}</span>
                  <div
                    className="font-card-demo"
                    style={{ fontFamily: font.family }}
                  >
                    w<span className="demo-hl">h</span>ere ·{' '}
                    <span className="demo-hl">h</span>i
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showTextModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowTextModal(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Paste Your Words or Choose a Passage</h2>
              <button
                type="button"
                className="btn"
                onClick={() => setShowTextModal(false)}
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              className="field-input"
              placeholder="Optional title (for saving)"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
            />

            <textarea
              className="field-textarea"
              placeholder="Paste or type the text you want to speed read..."
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
            />

            <div className="modal-actions">
              <button
                type="button"
                className="btn"
                onClick={handleUseTextImmediately}
              >
                Load Without Saving
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSavePassage}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save & Read'}
              </button>
            </div>

            {passages.length > 0 && (
              <div className="passage-list">
                <span className="rgb-label">Saved Passages</span>
                {passages.map((p) => (
                  <div
                    key={p._id}
                    className="passage-item"
                    onClick={() => handleSelectPassage(p)}
                  >
                    <div className="passage-info">
                      <span className="passage-title">{p.title}</span>
                      <span className="passage-sub">
                        {p.wordCount} words • {p.lastWpm || 250} WPM
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn"
                      onClick={(e) => handleDeletePassage(e, p._id)}
                      title="Delete passage"
                    >
                      🗑
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
