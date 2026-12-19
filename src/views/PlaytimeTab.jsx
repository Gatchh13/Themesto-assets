import React, { useState, useEffect, useCallback, useRef } from "react";
import { useApp } from "../context/AppContext";
import { useTerrariumStorage } from "../hooks/useTerrariumStorage";
import Icon from "../components/Icon";
import { GlassCard } from "../components/ui";
import { is3DModel, isImageUrl } from "../utils";

// ============================================================
// 🎮 PlaytimeTab — Tier 1
//
// A Pokémon-Amie-style interaction screen: pet and feed your
// animal, build happiness, unlock treats. The 3D model has no
// rig yet, so all motion is simulated with CSS transforms on
// the whole model-viewer element (bounce / wiggle / pulse).
//
// ── Upgrade path to Tier 2 ──────────────────────────────────
// If you later source or rig a GLB with baked animations
// (idle/eat/blink/jump), swap PlaytimeAvatar to instead set
// the <model-viewer animation-name="..."> attribute per
// reaction, and remove the CSS keyframe classes below. None
// of the game logic (happiness, hunger, cooldowns, treats)
// needs to change — only the rendering layer.
// ============================================================

const TREATS = [
  { id: "cricket",  label: "Cricket",       icon: "🦗", happiness: 8,  unlockAt: 0   },
  { id: "fig",      label: "Fig Bite",      icon: "🍈", happiness: 10, unlockAt: 0   },
  { id: "wax",      label: "Waxworm",       icon: "🐛", happiness: 14, unlockAt: 30  },
  { id: "mango",    label: "Mango Puree",   icon: "🥭", happiness: 16, unlockAt: 60  },
  { id: "special",  label: "Pangea Mix",    icon: "✨", happiness: 22, unlockAt: 85  },
];

const PET_RESPONSES = [
  "tilts its head curiously",
  "blinks slowly — content",
  "stays perfectly still, trusting you",
  "flicks its tail happily",
  "presses gently into your hand",
  "looks right at you",
];

const FEED_RESPONSES = [
  "snaps it up eagerly",
  "licks its lips after finishing",
  "savors every bite",
  "gobbles it down fast",
  "takes its time, clearly enjoying it",
];

const HUNGER_DECAY_PER_HOUR = 4;     // hunger drops 4 pts/hr if not fed
const HAPPINESS_DECAY_PER_HOUR = 2;  // happiness drifts down slowly without interaction
const PET_COOLDOWN_MS = 8000;        // 8s between pets — keeps it from being a spam-click game
const FEED_COOLDOWN_MS = 1000 * 60 * 60 * 4; // 4 hours between feeds, matches real care rhythm

function clamp(v, min = 0, max = 100) { return Math.min(max, Math.max(min, v)); }

function timeAgoLabel(ts) {
  if (!ts) return "never";
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function msLeft(ts, cooldownMs) {
  if (!ts) return 0;
  return Math.max(0, cooldownMs - (Date.now() - ts));
}

function fmtCountdown(ms) {
  const totalSec = Math.ceil(ms / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (min < 60) return `${min}m ${sec}s`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m`;
}

// ── Avatar renderer — Tier 1 CSS-driven reactions ────────────
// `reaction` is one of: null | "pet" | "feed" | "happy" | "sad"
function PlaytimeAvatar({ avatar, name, reaction, size = 200 }) {
  const reactionClass = {
    pet:   "playtime-anim-wiggle",
    feed:  "playtime-anim-bounce",
    happy: "playtime-anim-pulse",
    sad:   "playtime-anim-droop",
  }[reaction] || "";

  return (
    <div className={reactionClass} style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {is3DModel(avatar) ? (
        <model-viewer
          src={avatar}
          auto-rotate
          camera-controls
          disable-zoom
          environment-image="neutral"
          exposure="1"
          style={{ width: size, height: size, backgroundColor: "transparent" }}
        />
      ) : isImageUrl(avatar) ? (
        <img src={avatar} alt={name} style={{ width: size, height: size, objectFit: "cover", borderRadius: "1.5rem" }} />
      ) : (
        <span style={{ fontSize: size * 0.5, lineHeight: 1 }}>{avatar || "🦎"}</span>
      )}
    </div>
  );
}

// ── Meter bar ────────────────────────────────────────────────
function MeterBar({ label, value, icon, color, theme }) {
  return (
    <div className="flex-1">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-1.5">
          <Icon name={icon} className={`w-3.5 h-3.5 ${theme.textSub}`} />
          <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>{label}</span>
        </div>
        <span className={`${theme.textMain} text-xs font-bold`}>{Math.round(value)}%</span>
      </div>
      <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: `${value}%`, background: color }}
        />
      </div>
    </div>
  );
}

// ── Floating heart/particle burst on interaction ─────────────
function ParticleBurst({ emoji, burstKey }) {
  if (!burstKey) return null;
  const particles = Array.from({ length: 6 }, (_, i) => i);
  return (
    <div className="absolute inset-0 pointer-events-none overflow-visible" key={burstKey}>
      {particles.map(i => (
        <span
          key={i}
          className="playtime-particle absolute"
          style={{
            left: `${45 + (i % 3) * 8}%`,
            top: "45%",
            animationDelay: `${i * 70}ms`,
            fontSize: "1.4rem",
          }}
        >
          {emoji}
        </span>
      ))}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────

function PlaytimeTab({ t, animal, activeTerrariumId }) {
  const { theme } = useApp();

  const [state, setState] = useTerrariumStorage("themestosPlaytime", {
    happiness: 70,
    hunger: 60,
    lastPetAt: null,
    lastFedAt: null,
    lastUpdateAt: Date.now(),
    streakDays: 0,
    lastStreakDate: null,
    totalPets: 0,
    totalFeeds: 0,
  }, activeTerrariumId);

  const [reaction, setReaction]     = useState(null);
  const [logLine,  setLogLine]      = useState(null);
  const [burstKey, setBurstKey]     = useState(0);
  const [burstEmoji, setBurstEmoji] = useState("💛");
  const reactionTimerRef = useRef(null);

  // Re-render every second so cooldown countdowns update live
  const [, forceTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => forceTick(n => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // ── Apply passive decay since last visit (runs once on mount) ──
  useEffect(() => {
    setState(prev => {
      const hoursElapsed = (Date.now() - (prev.lastUpdateAt || Date.now())) / 3600000;
      if (hoursElapsed < 0.05) return prev; // ignore sub-3-minute gaps
      return {
        ...prev,
        hunger:       clamp(prev.hunger    - hoursElapsed * HUNGER_DECAY_PER_HOUR),
        happiness:    clamp(prev.happiness - hoursElapsed * HAPPINESS_DECAY_PER_HOUR),
        lastUpdateAt: Date.now(),
      };
    });
  }, []);

  // ── Daily streak tracking ──────────────────────────────────
  useEffect(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    if (state.lastStreakDate === todayStr) return; // already counted today
    setState(prev => {
      const y = new Date(); y.setDate(y.getDate() - 1);
      const yesterdayStr = y.toISOString().split("T")[0];
      const continued = prev.lastStreakDate === yesterdayStr;
      return {
        ...prev,
        streakDays: prev.lastStreakDate ? (continued ? prev.streakDays + 1 : 1) : prev.streakDays,
      };
    });
  }, []);

  const triggerReaction = useCallback((type, line, emoji) => {
    clearTimeout(reactionTimerRef.current);
    setReaction(type);
    setLogLine(line);
    setBurstEmoji(emoji);
    setBurstKey(k => k + 1);
    reactionTimerRef.current = setTimeout(() => setReaction(null), 1400);
  }, []);

  useEffect(() => () => clearTimeout(reactionTimerRef.current), []);

  // ── Pet interaction ─────────────────────────────────────────
  const petCooldownMs = msLeft(state.lastPetAt, PET_COOLDOWN_MS);
  const canPet = petCooldownMs === 0;

  const handlePet = () => {
    if (!canPet) return;
    const gain = 4 + Math.round(Math.random() * 3);
    const response = PET_RESPONSES[Math.floor(Math.random() * PET_RESPONSES.length)];
    setState(prev => ({
      ...prev,
      happiness: clamp(prev.happiness + gain),
      lastPetAt: Date.now(),
      lastUpdateAt: Date.now(),
      totalPets: (prev.totalPets || 0) + 1,
      lastStreakDate: new Date().toISOString().split("T")[0],
    }));
    triggerReaction("pet", `${animal.name || "Your animal"} ${response}. +${gain} happiness`, "💛");
  };

  // ── Feed interaction ─────────────────────────────────────────
  const feedCooldownMs = msLeft(state.lastFedAt, FEED_COOLDOWN_MS);
  const canFeed = feedCooldownMs === 0;

  const handleFeed = (treat) => {
    if (!canFeed) return;
    const response = FEED_RESPONSES[Math.floor(Math.random() * FEED_RESPONSES.length)];
    setState(prev => ({
      ...prev,
      happiness: clamp(prev.happiness + Math.round(treat.happiness * 0.4)),
      hunger:    clamp(prev.hunger + 35),
      lastFedAt: Date.now(),
      lastUpdateAt: Date.now(),
      totalFeeds: (prev.totalFeeds || 0) + 1,
      lastStreakDate: new Date().toISOString().split("T")[0],
    }));
    triggerReaction("feed", `${animal.name || "Your animal"} ${response} the ${treat.label.toLowerCase()}.`, treat.icon);
  };

  // ── Idle reaction based on current stats (no click needed) ──
  const moodReaction = state.happiness < 30 ? "sad" : state.happiness > 85 ? "happy" : null;
  const displayReaction = reaction || moodReaction;

  const moodLabel = state.happiness >= 85 ? "Thriving"
    : state.happiness >= 60 ? "Content"
    : state.happiness >= 35 ? "Could use attention"
    : "Lonely — visit more often";

  const moodColor = state.happiness >= 60 ? "#4ade80" : state.happiness >= 35 ? "#fbbf24" : "#f87171";

  const unlockedTreats = TREATS.filter(tr => state.happiness >= tr.unlockAt);
  const lockedTreats   = TREATS.filter(tr => state.happiness < tr.unlockAt);

  return (
    <div className="flex flex-col gap-4">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className={`${theme.textMain} font-bold text-2xl tracking-tight`}>Playtime</h2>
          <p className={`${theme.textSub} text-xs mt-0.5`}>Spend a moment with {animal.name || "your animal"}</p>
        </div>
        {state.streakDays > 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/15"
            style={{ background: "rgba(255,255,255,0.08)" }}>
            <span className="text-sm">🔥</span>
            <span className={`${theme.textMain} text-xs font-bold`}>{state.streakDays}d streak</span>
          </div>
        )}
      </div>

      {/* ── Stage: avatar + reaction log ── */}
      <GlassCard theme={theme} className="relative overflow-visible">
        <div className="flex flex-col items-center py-2">
          <div className="relative">
            <PlaytimeAvatar avatar={animal.avatar} name={animal.name} reaction={displayReaction} size={180} />
            <ParticleBurst emoji={burstEmoji} burstKey={burstKey} />
          </div>

          {/* Reaction speech-bubble line */}
          <div className="h-10 flex items-center justify-center mt-2 px-4">
            {logLine ? (
              <p className={`${theme.textMain} text-sm text-center italic transition-opacity duration-300`}>
                "{logLine}"
              </p>
            ) : (
              <p className={`${theme.textSub} text-xs text-center`}>{moodLabel}</p>
            )}
          </div>
        </div>
      </GlassCard>

      {/* ── Meters ── */}
      <GlassCard theme={theme}>
        <div className="flex gap-5">
          <MeterBar label="Happiness" value={state.happiness} icon="heart" color={moodColor} theme={theme} />
          <MeterBar label="Hunger"    value={state.hunger}    icon="leaf"  color="#60a5fa"   theme={theme} />
        </div>
      </GlassCard>

      {/* ── Pet button ── */}
      <button
        onClick={handlePet}
        disabled={!canPet}
        className={`rounded-[28px] p-5 flex items-center justify-between transition-all duration-300 ${canPet ? "active:scale-[0.98]" : "opacity-50"}`}
        style={{
          background: canPet ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        <div className="flex items-center gap-3">
          <span className="text-2xl">🤚</span>
          <div className="text-left">
            <p className={`${theme.textMain} font-bold text-sm`}>Pet</p>
            <p className={`${theme.textSub} text-[10px]`}>
              {canPet ? "Tap to give some affection" : `Ready in ${fmtCountdown(petCooldownMs)}`}
            </p>
          </div>
        </div>
        <span className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest`}>
          {state.totalPets || 0} total
        </span>
      </button>

      {/* ── Treats grid ── */}
      <div>
        <p className={`${theme.textSub} text-[10px] font-bold uppercase tracking-widest mb-2`}>
          Feed {!canFeed && `· next in ${fmtCountdown(feedCooldownMs)}`}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {unlockedTreats.map(treat => (
            <button
              key={treat.id}
              onClick={() => handleFeed(treat)}
              disabled={!canFeed}
              className={`rounded-2xl p-3 flex flex-col items-center gap-1 transition-all duration-200 ${canFeed ? "active:scale-95" : "opacity-40"}`}
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.10)" }}
            >
              <span className="text-2xl">{treat.icon}</span>
              <span className={`${theme.textMain} text-[10px] font-bold text-center leading-tight`}>{treat.label}</span>
              <span className={`${theme.textSub} text-[9px]`}>+{treat.happiness}</span>
            </button>
          ))}
          {lockedTreats.map(treat => (
            <div
              key={treat.id}
              className="rounded-2xl p-3 flex flex-col items-center gap-1 opacity-30"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
            >
              <span className="text-2xl">🔒</span>
              <span className={`${theme.textSub} text-[9px] font-bold text-center leading-tight`}>{treat.label}</span>
              <span className={`${theme.textSub} text-[8px]`}>at {treat.unlockAt}% happiness</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Stats footer ── */}
      <div className="flex justify-between px-2">
        <p className={`${theme.textSub} text-[10px]`}>Last pet: {timeAgoLabel(state.lastPetAt)}</p>
        <p className={`${theme.textSub} text-[10px]`}>Last fed: {timeAgoLabel(state.lastFedAt)}</p>
        <p className={`${theme.textSub} text-[10px]`}>{state.totalFeeds || 0} meals given</p>
      </div>

      {/* ── CSS keyframes for Tier 1 reactions ── */}
      <style>{`
        @keyframes playtimeWiggle {
          0%, 100% { transform: rotate(0deg) scale(1); }
          25%  { transform: rotate(-4deg) scale(1.02); }
          75%  { transform: rotate(4deg) scale(1.02); }
        }
        @keyframes playtimeBounce {
          0%, 100% { transform: translateY(0) scale(1); }
          30%  { transform: translateY(-14px) scale(1.05); }
          55%  { transform: translateY(0) scale(0.97); }
          75%  { transform: translateY(-5px) scale(1.02); }
        }
        @keyframes playtimePulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.04); }
        }
        @keyframes playtimeDroop {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(4px) rotate(-2deg); }
        }
        @keyframes playtimeParticleFloat {
          0%   { opacity: 0; transform: translateY(0) scale(0.6); }
          15%  { opacity: 1; transform: translateY(-10px) scale(1); }
          100% { opacity: 0; transform: translateY(-70px) scale(0.8); }
        }
        .playtime-anim-wiggle { animation: playtimeWiggle 0.6s ease-in-out; }
        .playtime-anim-bounce { animation: playtimeBounce 0.9s ease-in-out; }
        .playtime-anim-pulse  { animation: playtimePulse 2.4s ease-in-out infinite; }
        .playtime-anim-droop  { animation: playtimeDroop 3s ease-in-out infinite; }
        .playtime-particle {
          animation: playtimeParticleFloat 1.1s ease-out forwards;
        }
      `}</style>
    </div>
  );
}

export default PlaytimeTab;
