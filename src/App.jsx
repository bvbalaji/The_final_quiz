import { useState, useEffect, useRef, useCallback } from "react";
import confetti from "canvas-confetti";
import {
  buildQuizSession,
  QUESTIONS_PER_QUIZ,
  quizTitle,
  quizSubtitle,
  TIME_PER_QUESTION,
  BASE_POINTS,
  SPEED_BONUS,
  STREAK_BONUS,
} from "./quizData";
import {
  HERO_MAX_LIVES,
  acts,
  getIntro,
  getActScene,
  getReaction,
  getEnding,
  actIndexForQuestion,
} from "./story";
import { getLeaderboard, addScore, clearLeaderboard } from "./leaderboard";
import Scene from "./Scenery";
import "./App.css";

const SCREENS = {
  START: "start",
  STORY: "story",
  QUIZ: "quiz",
  RESULTS: "results",
  BOARD: "board",
};

export default function App() {
  const [screen, setScreen] = useState(SCREENS.START);
  const [name, setName] = useState("");

  const [quizQuestions, setQuizQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [showExplanation, setShowExplanation] = useState(false);

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_PER_QUESTION);
  const [gainedPoints, setGainedPoints] = useState(null);
  const [reaction, setReaction] = useState(null);

  // story flow
  const [storyScene, setStoryScene] = useState(null);
  const [pending, setPending] = useState(null);
  const [shownActs, setShownActs] = useState([]);
  const [ending, setEnding] = useState(null);

  // results
  const [finalRank, setFinalRank] = useState(null);
  const [board, setBoard] = useState([]);

  const timerRef = useRef(null);

  const TOTAL = quizQuestions.length;
  const question = quizQuestions[currentIndex];
  const isLast = currentIndex === TOTAL - 1;
  const correctCount = answers.filter((a) => a.correct).length;
  const wrongCount = answers.filter((a) => !a.correct).length;
  const lives = Math.max(0, HERO_MAX_LIVES - wrongCount);
  const defeated = lives <= 0;
  const actIndex = actIndexForQuestion(currentIndex, TOTAL);

  // ── Timer ──────────────────────────────────────
  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const lockAnswer = useCallback(
    (idx) => {
      stopTimer();
      setSelected(idx);
      if (question.explanation) setShowExplanation(true);

      const correct = idx === question.answer;
      let gained = 0;
      let nextStreak = 0;
      let nextLives = lives;

      if (correct) {
        const speed = Math.round((timeLeft / TIME_PER_QUESTION) * SPEED_BONUS);
        const streakPts = streak * STREAK_BONUS;
        gained = BASE_POINTS + speed + streakPts;
        nextStreak = streak + 1;
        setScore((s) => s + gained);
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
      } else {
        setStreak(0);
        nextLives = Math.max(0, lives - 1);
      }

      setGainedPoints(gained);
      setReaction(getReaction(correct, { lives: nextLives, streak: nextStreak }));
      setAnswers((prev) => [
        ...prev,
        { questionId: question.id, selected: idx, correct, gained },
      ]);
    },
    [question, timeLeft, streak, lives, stopTimer]
  );

  useEffect(() => {
    if (screen !== SCREENS.QUIZ || selected !== null) return;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          lockAnswer(-1);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return stopTimer;
  }, [screen, selected, currentIndex, lockAnswer, stopTimer]);

  // ── Story-driven flow ──────────────────────────
  function showQuestion(index) {
    setCurrentIndex(index);
    setSelected(null);
    setShowExplanation(false);
    setTimeLeft(TIME_PER_QUESTION);
    setGainedPoints(null);
    setReaction(null);
    setScreen(SCREENS.QUIZ);
  }

  function advanceTo(index) {
    const act = actIndexForQuestion(index, TOTAL);
    if (!shownActs.includes(act)) {
      setStoryScene(getActScene(act, { lives, streak }));
      setPending({ kind: "question", index, act });
      setScreen(SCREENS.STORY);
    } else {
      showQuestion(index);
    }
  }

  function continueStory() {
    const p = pending;
    setPending(null);
    if (!p) return;
    if (p.act != null && !shownActs.includes(p.act)) {
      setShownActs((prev) => [...prev, p.act]);
    }
    if (p.kind === "question") {
      showQuestion(p.index);
    } else if (p.kind === "results") {
      finalizeResults();
    }
  }

  function showEnding(isDefeated) {
    const result = getEnding({
      correct: correctCount,
      total: TOTAL,
      lives,
      bestStreak,
      defeated: isDefeated,
    });
    setEnding(result);
    setStoryScene({
      emoji: result.emoji,
      name: result.title,
      lines: result.lines,
      cta: "See your fate",
      tier: result.tier,
      sceneId: result.sceneId,
      mood: result.mood,
      ending: true,
    });
    setPending({ kind: "results" });
    setScreen(SCREENS.STORY);
  }

  function startQuiz() {
    setQuizQuestions(buildQuizSession()); // fresh random draw of 5 each run
    setCurrentIndex(0);
    setSelected(null);
    setAnswers([]);
    setShowExplanation(false);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setTimeLeft(TIME_PER_QUESTION);
    setGainedPoints(null);
    setReaction(null);
    setEnding(null);
    setFinalRank(null);
    setShownActs([0]); // the intro covers arrival at the first act
    setStoryScene(getIntro(name));
    setPending({ kind: "question", index: 0, act: 0 });
    setScreen(SCREENS.STORY);
  }

  function handleSelect(idx) {
    if (selected !== null) return;
    lockAnswer(idx);
  }

  function handleNext() {
    if (defeated) return showEnding(true);
    if (isLast) return showEnding(false);
    advanceTo(currentIndex + 1);
  }

  function finalizeResults() {
    const rank = addScore({
      name: name.trim() || "Anonymous",
      score,
      correct: correctCount,
      total: TOTAL,
    });
    setFinalRank(rank);
    setBoard(getLeaderboard());
    setScreen(SCREENS.RESULTS);
  }

  function openBoard() {
    setBoard(getLeaderboard());
    setScreen(SCREENS.BOARD);
  }

  function handleClearBoard() {
    clearLeaderboard();
    setBoard([]);
  }

  // confetti for victorious endings
  useEffect(() => {
    if (screen !== SCREENS.RESULTS || !ending) return;
    if (ending.tier === "defeat" || ending.tier === "survivor") return;
    const end = Date.now() + 900;
    const colors = ["#facc15", "#818cf8", "#22d3ee", "#f472b6"];
    (function frame() {
      confetti({ particleCount: 5, angle: 60, spread: 75, origin: { x: 0 }, colors });
      confetti({ particleCount: 5, angle: 120, spread: 75, origin: { x: 1 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    })();
  }, [screen, ending]);

  // ── Render ─────────────────────────────────────
  return (
    <div className="app">
      <div className="bg-orbs" aria-hidden="true">
        <span className="orb orb1" />
        <span className="orb orb2" />
        <span className="orb orb3" />
      </div>

      {screen === SCREENS.START && (
        <StartScreen name={name} setName={setName} onStart={startQuiz} onBoard={openBoard} />
      )}

      {screen === SCREENS.STORY && (
        <StoryScreen scene={storyScene} onContinue={continueStory} />
      )}

      {screen === SCREENS.QUIZ && (
        <QuizScreen
          question={question}
          currentIndex={currentIndex}
          total={TOTAL}
          actIndex={actIndex}
          lives={lives}
          selected={selected}
          showExplanation={showExplanation}
          timeLeft={timeLeft}
          score={score}
          streak={streak}
          gainedPoints={gainedPoints}
          reaction={reaction}
          isLast={isLast}
          defeated={defeated}
          onSelect={handleSelect}
          onNext={handleNext}
        />
      )}

      {screen === SCREENS.RESULTS && (
        <ResultsScreen
          name={name}
          ending={ending}
          score={score}
          correct={correctCount}
          total={TOTAL}
          bestStreak={bestStreak}
          rank={finalRank}
          board={board}
          onRetry={startQuiz}
          onBoard={openBoard}
        />
      )}

      {screen === SCREENS.BOARD && (
        <BoardScreen board={board} onBack={() => setScreen(SCREENS.START)} onClear={handleClearBoard} />
      )}
    </div>
  );
}

/* ── Hearts ─────────────────────────────────────── */
function Hearts({ lives }) {
  return (
    <span className="hearts" title={`${lives} lives left`}>
      {Array.from({ length: HERO_MAX_LIVES }).map((_, i) => (
        <span key={i} className={i < lives ? "heart" : "heart lost"}>
          {i < lives ? "❤️" : "🖤"}
        </span>
      ))}
    </span>
  );
}

/* ── Quest map ──────────────────────────────────── */
function QuestMap({ actIndex }) {
  return (
    <div className="quest-map">
      {acts.map((a, i) => (
        <div key={a.id} className="map-node-wrap">
          <div
            className={
              "map-node" +
              (i < actIndex ? " done" : "") +
              (i === actIndex ? " current" : "") +
              (a.boss ? " boss" : "")
            }
            title={a.name}
          >
            {a.emoji}
          </div>
          {i < acts.length - 1 && (
            <div className={"map-link" + (i < actIndex ? " done" : "")} />
          )}
        </div>
      ))}
    </div>
  );
}

/* ── Start ──────────────────────────────────────── */
function StartScreen({ name, setName, onStart, onBoard }) {
  const top = getLeaderboard().slice(0, 3);
  return (
    <div className="start-full">
      {/* floating rune particles */}
      <div className="runes" aria-hidden="true">
        {["⚔️","🏆","🔥","⚡","🛡️","✨","💀","👑","🌟","🗡️"].map((r, i) => (
          <span key={i} className="rune" style={{
            left: `${8 + i * 9}%`,
            animationDelay: `${-i * 0.9}s`,
            animationDuration: `${7 + (i % 4)}s`,
            fontSize: `${14 + (i % 3) * 6}px`,
            opacity: 0.18 + (i % 4) * 0.07,
          }}>{r}</span>
        ))}
      </div>

      {/* emblem */}
      <div className="hero-emblem" aria-hidden="true">
        <div className="emblem-ring outer" />
        <div className="emblem-ring mid" />
        <div className="emblem-ring inner" />
        <span className="emblem-icon">⚔️</span>
      </div>

      {/* title block */}
      <div className="hero-title-block">
        <div className="hero-eyebrow">⚡ The Kingdom of Aldermoor Awaits</div>
        <h1 className="hero-title">{quizTitle}</h1>
        <p className="hero-sub">{quizSubtitle}</p>
      </div>

      {/* feature pills */}
      <div className="feature-pills">
        <span className="pill">⏱ Timed Trials</span>
        <span className="pill">🔥 Streak Bonuses</span>
        <span className="pill">❤️ 3 Lives</span>
        <span className="pill">🏆 Leaderboard</span>
      </div>

      {/* input + CTA */}
      <div className="hero-form">
        <input
          className="name-input hero-input"
          placeholder="Name your hero…"
          value={name}
          maxLength={20}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onStart()}
        />

        {/* Epic quest button — border is a real CSS border, covers nothing */}
        <div className="btn-quest-wrap">
          <div className="btn-quest-sparks" aria-hidden="true">
            {Array.from({length: 12}).map((_, i) => (
              <span key={i} className="spark" style={{
                left: `${8 + i * 7.5}%`,
                animationDelay: `${-(i * 0.28)}s`,
                animationDuration: `${1.2 + (i % 4) * 0.3}s`,
                width:  `${3 + (i % 3)}px`,
                height: `${3 + (i % 3)}px`,
              }} />
            ))}
          </div>
          <button className="btn-quest" onClick={onStart}>
            <span className="btn-quest-sweep" aria-hidden="true" />
            <span className="btn-quest-inner">
              <span className="btn-quest-sword">⚔️</span>
              <span className="btn-quest-label">Begin the Quest</span>
              <span className="btn-quest-sword">⚔️</span>
            </span>
          </button>
        </div>
      </div>

      {/* leaderboard preview */}
      {top.length > 0 && (
        <div className="hero-board">
          <div className="hero-board-title">🏆 Champions of Aldermoor</div>
          {top.map((r, i) => (
            <div className="hero-board-row" key={i}>
              <span>{["🥇","🥈","🥉"][i]} {r.name}</span>
              <span className="hero-board-score">{r.score}</span>
            </div>
          ))}
        </div>
      )}

      <button className="btn ghost small" onClick={onBoard}>
        View Full Leaderboard
      </button>
    </div>
  );
}

/* ── Story scene ────────────────────────────────── */
function StoryScreen({ scene, onContinue }) {
  if (!scene) return null;
  const tierClass = scene.ending ? `ending-${scene.tier}` : scene.boss ? "boss" : "";
  return (
    <div className={`card story-card has-scene ${tierClass}`}>
      {scene.sceneId && <Scene actId={scene.sceneId} mood={scene.mood} />}
      <div className="story-content">
        <div className="story-emoji">{scene.emoji}</div>
        <h2 className="story-name">{scene.name}</h2>
        <div className="story-lines">
          {scene.lines.map((line, i) => (
            <p key={i} className="story-line" style={{ animationDelay: `${i * 0.25}s` }}>
              {line}
            </p>
          ))}
        </div>
        <button className="btn primary big story-cta" onClick={onContinue}>
          {scene.cta || "Continue"} →
        </button>
      </div>
    </div>
  );
}

/* ── Quiz ───────────────────────────────────────── */
function QuizScreen({
  question,
  currentIndex,
  total,
  actIndex,
  lives,
  selected,
  showExplanation,
  timeLeft,
  score,
  streak,
  gainedPoints,
  reaction,
  isLast,
  defeated,
  onSelect,
  onNext,
}) {
  const timePct = (timeLeft / TIME_PER_QUESTION) * 100;
  const low = timeLeft <= 5 && selected === null;
  const act = acts[actIndex];

  const optionClass = (idx) => {
    if (selected === null) return "option";
    if (idx === question.answer) return "option correct";
    if (idx === selected) return "option wrong";
    return "option dimmed";
  };

  return (
    <div className="card quiz-card">
      <div className="quiz-banner">
        <Scene actId={act.id} variant="strip" />
        <div className="banner-overlay">
          <span className="act-tag">{act.emoji} {act.name}</span>
          <Hearts lives={lives} />
        </div>
      </div>

      <QuestMap actIndex={actIndex} />

      <div className="hud sub">
        <span className="hud-counter">
          Trial {currentIndex + 1}<span className="hud-total">/{total}</span>
        </span>
        <div className="hud-stats">
          {streak > 1 && <span className="streak">🔥 {streak} combo</span>}
          <span className="score-pill">{score} pts</span>
        </div>
      </div>

      <div className={`timer ${low ? "low" : ""}`}>
        <div className="timer-ring">
          <span className="timer-num">{timeLeft}</span>
        </div>
        <div className="timer-bar">
          <div className="timer-bar-fill" style={{ width: `${timePct}%` }} />
        </div>
      </div>

      <h2 className="question-text">{question.question}</h2>

      <div className="options">
        {question.options.map((opt, idx) => (
          <button
            key={idx}
            className={optionClass(idx)}
            onClick={() => onSelect(idx)}
            disabled={selected !== null}
          >
            <span className="option-letter">{String.fromCharCode(65 + idx)}</span>
            <span className="option-text">{opt}</span>
            {selected !== null && idx === question.answer && <span className="option-mark">✓</span>}
            {selected === idx && idx !== question.answer && <span className="option-mark">✗</span>}
          </button>
        ))}
      </div>

      {selected !== null && (
        <>
          <div className="feedback-row">
            {gainedPoints > 0 ? (
              <span className="points-pop">+{gainedPoints} pts</span>
            ) : (
              <span className="points-pop miss">{selected === -1 ? "Time's up!" : "No points"}</span>
            )}
          </div>
          {reaction && <div className="reaction">{reaction}</div>}
        </>
      )}

      {showExplanation && question.explanation && (
        <div className="explanation">
          <strong>Lore:</strong> {question.explanation}
        </div>
      )}

      {selected !== null && (
        <button className="btn primary next-btn" onClick={onNext}>
          {defeated ? "Meet your fate →" : isLast ? "Final blow →" : "Press onward →"}
        </button>
      )}
    </div>
  );
}

/* ── Results ────────────────────────────────────── */
function ResultsScreen({ name, ending, score, correct, total, bestStreak, rank, board, onRetry, onBoard }) {
  const pct = Math.round((correct / total) * 100);
  return (
    <div className={`card results-card ending-${ending?.tier || "hero"}`}>
      <div className="story-emoji small">{ending?.emoji}</div>
      <h2 className="title-gradient">{ending?.title}</h2>
      <div className="badge">{name.trim() || "Anonymous"}</div>

      <div className="big-score">{score}</div>
      <div className="big-score-label">glory points</div>

      {rank && rank <= 10 && (
        <div className="rank-banner">🎉 You took rank #{rank} in the Hall of Champions!</div>
      )}

      <div className="stat-grid">
        <div className="stat">
          <div className="stat-num">{pct}%</div>
          <div className="stat-label">Accuracy</div>
        </div>
        <div className="stat">
          <div className="stat-num">{correct}/{total}</div>
          <div className="stat-label">Trials Won</div>
        </div>
        <div className="stat">
          <div className="stat-num">🔥 {bestStreak}</div>
          <div className="stat-label">Best Combo</div>
        </div>
      </div>

      {board.length > 0 && (
        <div className="mini-board full">
          <div className="mini-board-title">🏆 Hall of Champions</div>
          {board.slice(0, 5).map((r, i) => (
            <div className={`mini-row ${i + 1 === rank ? "you" : ""}`} key={i}>
              <span className="mini-rank">{i + 1}</span>
              <span className="mini-name">{r.name}</span>
              <span className="mini-score">{r.score}</span>
            </div>
          ))}
        </div>
      )}

      <div className="btn-row">
        <button className="btn primary" onClick={onRetry}>Quest Again</button>
        <button className="btn ghost" onClick={onBoard}>Hall of Champions</button>
      </div>
    </div>
  );
}

/* ── Leaderboard ────────────────────────────────── */
function BoardScreen({ board, onBack, onClear }) {
  const top3   = board.slice(0, 3);
  const rest   = board.slice(3);
  const maxScore = board[0]?.score || 1;
  const PODIUM_ORDER = [1, 0, 2]; // silver left, gold centre, bronze right

  return (
    <div className="card board-card">
      {/* header */}
      <div className="board-header">
        <div className="board-trophy" aria-hidden="true">🏆</div>
        <h2 className="board-title">Hall of Champions</h2>
        <p className="board-subtitle">Aldermoor's finest heroes</p>
      </div>

      {board.length === 0 ? (
        <div className="board-empty">
          <span className="board-empty-icon">🗡️</span>
          <p>No champions yet.</p>
          <p className="board-empty-sub">Complete a quest to claim your place.</p>
        </div>
      ) : (
        <>
          {/* Podium — top 3 */}
          {top3.length > 0 && (
            <div className="podium-wrap">
              {PODIUM_ORDER.map((rank) => {
                const r = top3[rank];
                if (!r) return <div key={rank} className="podium-slot empty" />;
                const medals   = ["🥇", "🥈", "🥉"];
                const heights  = ["h-gold", "h-silver", "h-bronze"];
                const labels   = ["1st", "2nd", "3rd"];
                return (
                  <div key={rank} className={`podium-slot ${heights[rank]}`}
                       style={{ animationDelay: `${rank * 0.15}s` }}>
                    <div className="podium-avatar">{medals[rank]}</div>
                    <div className="podium-name">{r.name}</div>
                    <div className="podium-score">{r.score.toLocaleString()}</div>
                    <div className="podium-acc">{r.accuracy}% acc</div>
                    <div className={`podium-block pb-${rank}`}>
                      <span className="podium-place">{labels[rank]}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Remaining entries */}
          {rest.length > 0 && (
            <div className="board-rest">
              {rest.map((r, i) => {
                const pct = Math.round((r.score / maxScore) * 100);
                return (
                  <div key={i} className="board-entry"
                       style={{ animationDelay: `${(i + 3) * 0.07}s` }}>
                    <span className="be-rank">#{i + 4}</span>
                    <div className="be-info">
                      <div className="be-top">
                        <span className="be-name">{r.name}</span>
                        <span className="be-score">{r.score.toLocaleString()}</span>
                      </div>
                      <div className="be-bar-track">
                        <div className="be-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <span className="be-acc">{r.accuracy}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <div className="btn-row board-btns">
        <button className="btn primary" onClick={onBack}>← Back</button>
        {board.length > 0 && <button className="btn danger" onClick={onClear}>Clear</button>}
      </div>
    </div>
  );
}
