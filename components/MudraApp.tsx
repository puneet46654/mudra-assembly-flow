"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Expand,
  LocateFixed,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Route as RouteIcon,
  CircleCheck,
  ChartNoAxesColumn,
} from "lucide-react";
import LaneScene, { type View } from "./LaneScene";
import { LAST_STEP, STATIONS, STEPS } from "@/lib/flow";
import { LANE_COLOR, LANE_LABEL, LANE_STEPS, PHASES, colorOfStep, laneOfStep, phaseOf } from "@/lib/lanes";

const SPEEDS = [0.5, 1, 2];

export default function MudraApp() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [view, setView] = useState<View>("follow");
  const [arrived, setArrived] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [zoom, setZoom] = useState<string | null>(null);

  const cur = STEPS[step];
  const ls = LANE_STEPS[step];
  const color = colorOfStep(step);
  const lane = laneOfStep(step);
  const next = step < LAST_STEP ? STEPS[step + 1] : null;
  const phase = phaseOf(step);
  const finished = step === LAST_STEP && arrived;

  useEffect(() => setPhoto(0), [step]);

  const go = useCallback((n: number) => setStep(Math.max(0, Math.min(LAST_STEP, n))), []);
  const onAdvance = useCallback(() => {
    setStep((s) => {
      if (s >= LAST_STEP) {
        setPlaying(false);
        return s;
      }
      return s + 1;
    });
  }, []);
  const [camReset, setCamReset] = useState(0);
  const pickView = (v: View) => {
    setView(v);
    setCamReset((n) => n + 1);
  };

  const togglePlay = () => {
    if (!playing && step === LAST_STEP) setStep(0);
    setPlaying((p) => !p);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "ArrowRight") go(step + 1);
      else if (e.key === "ArrowLeft") go(step - 1);
      else if (e.key === "Escape") setZoom(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, go]);

  return (
    <>
      <div className="bg">
        <div className="blob b1" />
        <div className="blob b2" />
        <div className="blob b3" />
        <div className="blob b4" />
      </div>

      <div className="app">
        {/* ---------- top bar ---------- */}
        <header className="topbar glass">
          <div className="brand">
            <div className="logo-tile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/ssi-logo.png" alt="SSI" />
            </div>
            <div>
              <div className="brand-title">SSI Mudra</div>
              <div className="brand-sub">Instrument assembly flow</div>
            </div>
          </div>
          <div className="grow" />
          <div className="pill">
            <span className="dot" style={{ background: color }} />
            {step === 0 ? "Start" : `Step ${step} of ${LAST_STEP}`} · {LANE_LABEL[lane].toLowerCase()}
          </div>
          <div className="seg">
            {SPEEDS.map((s) => (
              <button key={s} className={speed === s ? "on" : ""} onClick={() => setSpeed(s)}>
                {s}x
              </button>
            ))}
          </div>
          <div className="seg">
            <button className={view === "follow" ? "on" : ""} onClick={() => pickView("follow")}>
              <LocateFixed size={15} /> Follow
            </button>
            <button className={view === "overview" ? "on" : ""} onClick={() => pickView("overview")}>
              <Expand size={15} /> Whole flow
            </button>
          </div>
          <button className="btn-primary" onClick={togglePlay}>
            {playing ? <Pause size={16} /> : <Play size={16} />}
            {playing ? "Pause" : step === LAST_STEP ? "Replay" : "Play"}
          </button>
        </header>

        <main className="main">
          {/* ---------- 3D stage ---------- */}
          <section className="stage glass">
            <LaneScene
              step={step}
              playing={playing}
              speed={speed}
              view={view}
              camReset={camReset}
              onArrive={setArrived}
              onAdvance={onAdvance}
              onPick={go}
            />
            <div className="stage-tl">
              <div className="eyebrow">Now</div>
              <div className="now-chip" style={{ ["--c" as string]: color }}>
                <span className="now-num">{step}</span>
                {cur.title}
              </div>
              <div className="hint">
                <RouteIcon size={13} /> Left → right = order · lane = who does it · diamond = handover
              </div>
            </div>
            <div className="stage-tr">
              <span className={`status ${arrived ? "at" : "moving"}`}>
                <span className="sdot" />
                {arrived ? "AT STEP" : "MOVING"}
              </span>
            </div>
            <div className="dock glass">
              <button onClick={() => go(0)} title="Start again">
                <RotateCcw size={16} />
              </button>
              <button onClick={() => go(step - 1)} disabled={step === 0} title="Back (←)">
                <ChevronLeft size={18} /> Back
              </button>
              <button className="dock-play" onClick={togglePlay} title="Play / pause (space)">
                {playing ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <button onClick={() => go(step + 1)} disabled={step === LAST_STEP} title="Next (→)">
                Next <ChevronRight size={18} />
              </button>
            </div>
          </section>

          {/* ---------- right column ---------- */}
          <aside className="side">
            <div className="card glass details">
              <div className="card-head">
                <div className="icon-tile" style={{ color }}>
                  <ClipboardList size={18} />
                </div>
                <div>
                  <h3>Step details</h3>
                  <p>{phase.name} phase</p>
                </div>
              </div>
              <div className="detail-badges">
                <span className="badge" style={{ background: color }}>
                  {step === 0 ? "Start" : `Step ${step}`}
                </span>
                <span className="owner">
                  <i style={{ background: LANE_COLOR[lane] }} />
                  {cur.owner}
                </span>
                {ls.from && ls.to && (
                  <span className="hand">
                    {LANE_LABEL[ls.from].toLowerCase()} → {LANE_LABEL[ls.to].toLowerCase()}
                  </span>
                )}
              </div>
              <h2>{cur.title}</h2>
              <div className="where">
                <MapPin size={13} /> {STATIONS[cur.station].label}
              </div>
              <p className="what">{cur.what}</p>
              {cur.photos.length > 0 && (
                <div className="photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/photos/${cur.photos[photo]}`} alt={cur.title} onClick={() => setZoom(cur.photos[photo])} />
                  <div className="photo-bar">
                    <span>Office photo · Fri 11 Dec</span>
                    {cur.photos.length > 1 && (
                      <span className="dots">
                        {cur.photos.map((p, i) => (
                          <button key={p} className={i === photo ? "on" : ""} onClick={() => setPhoto(i)} aria-label={`photo ${i + 1}`} />
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              )}
              {finished ? (
                <div className="submitted">
                  <CircleCheck size={18} /> Received in store · Submitted
                </div>
              ) : next ? (
                <button className="next" onClick={() => go(step + 1)}>
                  <span>Next</span>
                  <b>{next.title}</b>
                  <ChevronRight size={16} />
                </button>
              ) : null}
            </div>

            <div className="card glass progress-card">
              <div className="card-head">
                <div className="icon-tile">
                  <ChartNoAxesColumn size={18} />
                </div>
                <div>
                  <h3>Flow progress</h3>
                  <p>
                    {step} of {LAST_STEP} steps done
                  </p>
                </div>
                <div className="big-pct">{Math.round((step / LAST_STEP) * 100)}%</div>
              </div>
              {(["production", "quality", "store"] as const).map((l) => {
                const all = LANE_STEPS.filter((s) => s.n > 0 && laneOfStep(s.n) === l);
                const done = all.filter((s) => s.n <= step).length;
                return (
                  <div key={l} className="prow">
                    <span className="plabel">
                      <i style={{ background: LANE_COLOR[l] }} />
                      {LANE_LABEL[l].charAt(0) + LANE_LABEL[l].slice(1).toLowerCase()}
                    </span>
                    <span className="ptrack">
                      <span style={{ width: `${all.length ? (done / all.length) * 100 : 0}%`, background: LANE_COLOR[l] }} />
                    </span>
                    <span className="pcount">
                      {done}/{all.length}
                    </span>
                  </div>
                );
              })}
              <div className="prow handovers">
                <span className="plabel">Handovers</span>
                <span className="hchips">
                  {LANE_STEPS.filter((s) => s.from).map((s) => (
                    <span key={s.n} className={`hchip ${s.n <= step ? "done" : ""}`} title={STEPS[s.n].title}>
                      <b>{s.n}</b>
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </aside>

          {/* ---------- phase row ---------- */}
          <div className="phases">
            {PHASES.map((p) => {
              const on = p === phase;
              const done = step > p.to;
              const nums = Array.from({ length: p.to - p.from + 1 }, (_, i) => p.from + i);
              return (
                <div key={p.name} className={`phase glass ${on ? "on" : ""} ${done ? "done" : ""}`} style={{ ["--c" as string]: LANE_COLOR[p.lane] }}>
                  <div className="phase-head">
                    <span className="pdot" />
                    <span className="pname">{p.name}</span>
                    {done && <CircleCheck size={14} className="pcheck" />}
                  </div>
                  <div className="chips">
                    {nums.map((n) => (
                      <button
                        key={n}
                        className={`chip ${n < step ? "done" : n === step ? "cur" : ""}`}
                        style={{ ["--c" as string]: colorOfStep(n) }}
                        onClick={() => go(n)}
                        title={STEPS[n].title}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="psub">{nums.map((n) => LANE_STEPS[n].short).join(" · ")}</div>
                </div>
              );
            })}
          </div>
        </main>
      </div>

      {zoom && (
        <div className="zoom" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/photos/${zoom}`} alt="" />
        </div>
      )}
    </>
  );
}
