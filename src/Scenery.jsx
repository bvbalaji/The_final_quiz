import { useMemo, useState } from "react";
import "./Scenery.css";

// ── Real video backdrops per act (royalty-free Pexels clips) ─────
// These stream over the network and play on top of the CSS scene.
// If a clip fails to load (offline, blocked), the animated CSS scene
// underneath remains as a graceful fallback. Swap any URL freely.
export const sceneVideos = {
  woods: "https://videos.pexels.com/video-files/852335/852335-hd_1920_1080_24fps.mp4",
  caverns: "https://videos.pexels.com/video-files/855587/855587-hd_1920_1080_30fps.mp4",
  frost: "https://videos.pexels.com/video-files/854856/854856-hd_1920_1080_24fps.mp4",
  keep: "https://videos.pexels.com/video-files/13127081/13127081-hd_1920_1080_25fps.mp4",
};

function VideoBg({ src }) {
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  if (!src || failed) return null;
  return (
    <video
      className={`scene-video ${playing ? "playing" : ""}`}
      src={src}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      onError={() => setFailed(true)}
      onPlaying={() => setPlaying(true)}
    />
  );
}

// Deterministic-ish random particle fields, memoized so they don't
// regenerate on every render (which would restart the animations).
function useField(count, cfg) {
  return useMemo(
    () =>
      Array.from({ length: count }).map(() => ({
        left: Math.random() * 100,
        delay: -Math.random() * cfg.dur,
        dur: cfg.dur * (0.6 + Math.random() * 0.8),
        size: cfg.size * (0.5 + Math.random()),
        drift: (Math.random() * 2 - 1) * (cfg.drift ?? 30),
        op: cfg.opMin + Math.random() * (cfg.opMax - cfg.opMin),
      })),
    [count] // eslint-disable-line react-hooks/exhaustive-deps
  );
}

function Leaves() {
  const items = useField(14, { dur: 9, size: 12, drift: 80, opMin: 0.4, opMax: 0.9 });
  return (
    <div className="fx leaves">
      {items.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            fontSize: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            "--drift": `${p.drift}px`,
            opacity: p.op,
          }}
        >
          {i % 2 ? "🍂" : "🍃"}
        </span>
      ))}
    </div>
  );
}

function Embers() {
  const items = useField(26, { dur: 5, size: 6, drift: 40, opMin: 0.4, opMax: 1 });
  return (
    <div className="fx embers">
      {items.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            "--drift": `${p.drift}px`,
            opacity: p.op,
          }}
        />
      ))}
    </div>
  );
}

function Snow() {
  const items = useField(40, { dur: 8, size: 5, drift: 60, opMin: 0.3, opMax: 0.95 });
  return (
    <div className="fx snow">
      {items.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            "--drift": `${p.drift}px`,
            opacity: p.op,
          }}
        />
      ))}
    </div>
  );
}

function Fog() {
  return (
    <div className="fx fog">
      <span className="fog-band f1" />
      <span className="fog-band f2" />
      <span className="fog-band f3" />
    </div>
  );
}

// ── Per-act silhouettes (SVG, stretched along the bottom) ──────────
function Silhouette({ actId }) {
  const common = {
    className: "silhouette",
    viewBox: "0 0 100 40",
    preserveAspectRatio: "none",
  };
  if (actId === "woods") {
    return (
      <svg {...common}>
        <path
          fill="#0b1f17"
          d="M0,40 L0,22 L6,24 L8,12 L11,24 L16,21 L20,8 L24,21 L30,23 L34,14 L38,24 L44,20 L50,6 L56,20 L62,24 L66,15 L70,24 L76,21 L82,10 L86,23 L92,21 L96,24 L100,22 L100,40 Z"
        />
      </svg>
    );
  }
  if (actId === "caverns") {
    return (
      <svg {...common}>
        {/* stalactites from the top */}
        <path
          fill="#1a0d0a"
          d="M0,0 L100,0 L100,8 L94,2 L88,9 L82,3 L74,10 L68,2 L60,8 L52,1 L46,9 L38,3 L30,10 L22,2 L14,8 L6,2 L0,9 Z"
        />
        {/* stalagmites from the bottom */}
        <path
          fill="#1a0d0a"
          d="M0,40 L0,30 L8,18 L14,31 L22,22 L30,32 L40,20 L48,31 L58,24 L66,32 L76,19 L84,31 L92,25 L100,32 L100,40 Z"
        />
      </svg>
    );
  }
  if (actId === "frost") {
    return (
      <svg {...common}>
        <path
          fill="#0e2233"
          d="M0,40 L0,26 L10,6 L16,27 L26,12 L34,28 L44,3 L52,27 L62,14 L70,28 L80,8 L88,27 L96,18 L100,28 L100,40 Z"
        />
      </svg>
    );
  }
  // keep — a castle skyline
  return (
    <svg {...common}>
      <path
        fill="#0a0710"
        d="M0,40 L0,20 L4,20 L4,16 L8,16 L8,20 L14,20 L14,10 L16,6 L18,10 L18,20 L26,20 L26,14 L30,14 L30,10 L34,10 L34,14 L38,14 L38,20 L46,20 L46,4 L50,0 L54,4 L54,20 L62,20 L62,14 L66,14 L66,10 L70,10 L70,14 L74,14 L74,20 L82,20 L82,10 L84,6 L86,10 L86,20 L92,20 L92,16 L96,16 L96,20 L100,20 L100,40 Z"
      />
    </svg>
  );
}

export default function Scene({ actId, variant = "full", mood }) {
  return (
    <div className={`scene scene-${actId} ${variant} ${mood ? "mood-" + mood : ""}`}>
      <div className="scene-sky" />
      {actId === "frost" && <div className="aurora" />}
      {actId === "keep" && mood !== "victory" && <span className="lightning" />}
      {actId === "keep" && <span className="moon" />}
      {actId === "keep" && mood === "victory" && <span className="sunrise" />}

      {actId === "woods" && <Fog />}
      {actId === "woods" && <Leaves />}
      {actId === "caverns" && <Embers />}
      {actId === "frost" && <Snow />}
      {actId === "keep" && <Embers />}

      <Silhouette actId={actId} />
      <VideoBg src={sceneVideos[actId]} />
      <div className="scene-vignette" />
    </div>
  );
}
