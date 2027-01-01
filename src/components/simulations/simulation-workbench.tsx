"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichContent } from "@/components/question-bank/rich-content";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";
import {
  computeProjectileMetrics,
  computeShmPoint,
  simulationCatalog,
  type SimulationId,
} from "@/lib/simulations/catalog";

type Messages = ReturnType<typeof getMessages>;

export function SimulationWorkbench({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [activeId, setActiveId] = useState<SimulationId>("projectile-motion");
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);

  // Projectile params
  const [speed, setSpeed] = useState(28);
  const [angle, setAngle] = useState(45);

  // SHM params
  const [amplitude, setAmplitude] = useState(4);
  const [omega, setOmega] = useState(2.2);

  // Chemistry kinetics params
  const [temperature, setTemperature] = useState(350);
  const [catalyst, setCatalyst] = useState(false);

  // Maths calculus params
  const [xPoint, setXPoint] = useState(1.2);
  const [coeffA, setCoeffA] = useState(0.5);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setTime((t) => (t + 0.05) % 10);
    }, 50);
    return () => window.clearInterval(id);
  }, [playing]);

  const filtered =
    subjectFilter === "all"
      ? simulationCatalog
      : simulationCatalog.filter((s) => s.subjectSlug === subjectFilter);

  const active =
    simulationCatalog.find((s) => s.id === activeId) ?? simulationCatalog[0];

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {["all", "physics", "chemistry", "combined-mathematics"].map(
            (slug) => (
              <button
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  subjectFilter === slug
                    ? "bg-accent text-accent-foreground"
                    : "border-border bg-surface text-muted hover:text-foreground border"
                }`}
                key={slug}
                onClick={() => setSubjectFilter(slug)}
                type="button"
              >
                {slug === "all"
                  ? messages.simulations.allSubjects
                  : messages.subjects[slug as keyof typeof messages.subjects] &&
                      typeof messages.subjects[
                        slug as keyof typeof messages.subjects
                      ] === "object"
                    ? (
                        messages.subjects[
                          slug as keyof typeof messages.subjects
                        ] as { name: string }
                      ).name
                    : slug}
              </button>
            ),
          )}
        </div>

        <div className="space-y-2">
          {filtered.map((sim) => (
            <button
              className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                sim.id === active.id
                  ? "border-accent bg-accent-soft"
                  : "border-border bg-surface hover:bg-surface-raised"
              }`}
              key={sim.id}
              onClick={() => {
                setActiveId(sim.id);
                setTime(0);
              }}
              type="button"
            >
              <p className="text-foreground text-sm font-semibold">
                {sim.title[locale]}
              </p>
              <p className="text-muted mt-1 text-xs leading-5">
                {sim.description[locale]}
              </p>
            </button>
          ))}
        </div>
      </aside>

      <section className="border-border bg-surface space-y-5 rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-foreground text-xl font-semibold">
              {active.title[locale]}
            </h2>
            <p className="text-muted mt-1 text-sm">
              {active.description[locale]}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? (
                <>
                  <Pause aria-hidden="true" size={14} />
                  {messages.simulations.pause}
                </>
              ) : (
                <>
                  <Play aria-hidden="true" size={14} />
                  {messages.simulations.play}
                </>
              )}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => setTime(0)}
            >
              <RotateCcw aria-hidden="true" size={14} />
              {messages.simulations.reset}
            </Button>
          </div>
        </div>

        <div className="border-border bg-surface-raised rounded-xl border p-3">
          <RichContent
            blocks={[{ type: "math", latex: active.formula, display: true }]}
          />
        </div>

        {active.id === "projectile-motion" ? (
          <ProjectileView
            angle={angle}
            setAngle={setAngle}
            setSpeed={setSpeed}
            speed={speed}
            time={time}
          />
        ) : active.id === "simple-harmonic-motion" ? (
          <ShmView
            amplitude={amplitude}
            omega={omega}
            setAmplitude={setAmplitude}
            setOmega={setOmega}
            time={time}
          />
        ) : active.id === "reaction-rate-kinetics" ? (
          <KineticsView
            catalyst={catalyst}
            setCatalyst={setCatalyst}
            setTemperature={setTemperature}
            temperature={temperature}
          />
        ) : (
          <CalculusView
            coeffA={coeffA}
            setCoeffA={setCoeffA}
            setXPoint={setXPoint}
            xPoint={xPoint}
          />
        )}

        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <Link
            className="text-accent text-sm font-semibold hover:underline"
            href={`/${locale}/${active.subjectSlug}/units/${active.unitSlug}`}
          >
            {messages.simulations.linkedQuestions} →
          </Link>
        </div>
      </section>
    </div>
  );
}

function ProjectileView({
  speed,
  setSpeed,
  angle,
  setAngle,
  time,
}: {
  speed: number;
  setSpeed: (v: number) => void;
  angle: number;
  setAngle: (v: number) => void;
  time: number;
}) {
  const m = computeProjectileMetrics(speed, angle);
  const t = time % Math.max(0.5, m.timeOfFlight);
  const px = m.vx * t;
  const py = Math.max(0, m.vy * t - 0.5 * 9.8 * t * t);
  const scaleX = 320 / 120;
  const scaleY = 160 / 60;

  const pathPoints: string[] = [];
  for (let i = 0; i <= 30; i += 1) {
    const ti = (m.timeOfFlight * i) / 30;
    const xi = 20 + m.vx * ti * scaleX;
    const yi = 180 - Math.max(0, m.vy * ti - 0.5 * 9.8 * ti * ti) * scaleY;
    pathPoints.push(`${xi.toFixed(1)},${yi.toFixed(1)}`);
  }

  return (
    <div className="space-y-4">
      <svg
        aria-label="Projectile motion trajectory"
        className="border-border bg-background w-full rounded-xl border"
        viewBox="0 0 360 200"
      >
        <line
          stroke="currentColor"
          strokeOpacity={0.2}
          x1="20"
          x2="340"
          y1="180"
          y2="180"
        />
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeDasharray="4 4"
          strokeWidth="2"
          points={pathPoints.join(" ")}
        />
        <circle
          cx={20 + px * scaleX}
          cy={180 - py * scaleY}
          fill="var(--accent)"
          r="6"
        />
      </svg>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Initial speed v₀: {speed} m/s</span>
          <input
            className="w-full"
            max={34}
            min={10}
            type="range"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Launch angle θ: {angle}°</span>
          <input
            className="w-full"
            max={80}
            min={15}
            type="range"
            value={angle}
            onChange={(e) => setAngle(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-3 text-center text-xs">
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">Max Height</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {m.maxHeight.toFixed(1)} m
          </p>
        </div>
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">Range</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {m.range.toFixed(1)} m
          </p>
        </div>
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">Time of Flight</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {m.timeOfFlight.toFixed(2)} s
          </p>
        </div>
      </div>
    </div>
  );
}

function ShmView({
  amplitude,
  setAmplitude,
  omega,
  setOmega,
  time,
}: {
  amplitude: number;
  setAmplitude: (v: number) => void;
  omega: number;
  setOmega: (v: number) => void;
  time: number;
}) {
  const pt = computeShmPoint(amplitude, omega, time);
  const posX = 180 + (pt.x / 5) * 120;

  return (
    <div className="space-y-4">
      <svg
        aria-label="Simple harmonic motion oscillator"
        className="border-border bg-background w-full rounded-xl border"
        viewBox="0 0 360 120"
      >
        <line
          stroke="currentColor"
          strokeOpacity={0.2}
          x1="40"
          x2="320"
          y1="60"
          y2="60"
        />
        <line
          stroke="currentColor"
          strokeOpacity={0.3}
          strokeDasharray="3 3"
          x1="180"
          x2="180"
          y1="20"
          y2="100"
        />
        <circle cx={posX} cy="60" fill="var(--accent)" r="12" />
      </svg>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Amplitude A: {amplitude} m</span>
          <input
            className="w-full"
            max={5}
            min={1}
            step={0.5}
            type="range"
            value={amplitude}
            onChange={(e) => setAmplitude(Number(e.target.value))}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">
            Angular frequency ω: {omega} rad/s
          </span>
          <input
            className="w-full"
            max={5}
            min={0.5}
            step={0.1}
            type="range"
            value={omega}
            onChange={(e) => setOmega(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-3 text-center text-xs">
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">Displacement x</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {pt.x.toFixed(2)} m
          </p>
        </div>
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">Velocity v</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {pt.v.toFixed(2)} m/s
          </p>
        </div>
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">Acceleration a</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {pt.a.toFixed(2)} m/s²
          </p>
        </div>
      </div>
    </div>
  );
}

function KineticsView({
  temperature,
  setTemperature,
  catalyst,
  setCatalyst,
}: {
  temperature: number;
  setTemperature: (v: number) => void;
  catalyst: boolean;
  setCatalyst: (v: boolean) => void;
}) {
  const eaX = catalyst ? 200 : 250;
  const peakShift = ((temperature - 280) / 220) * 60;
  const points: string[] = [];
  for (let x = 20; x <= 340; x += 8) {
    const norm = (x - 20) / (90 + peakShift);
    const y = 175 - 140 * norm * Math.exp(1 - norm);
    points.push(`${x},${y.toFixed(1)}`);
  }

  return (
    <div className="space-y-4">
      <svg
        aria-label="Maxwell-Boltzmann distribution"
        className="border-border bg-background w-full rounded-xl border"
        viewBox="0 0 360 190"
      >
        <line
          stroke="currentColor"
          strokeOpacity={0.25}
          x1="20"
          x2="340"
          y1="175"
          y2="175"
        />
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          points={points.join(" ")}
        />
        <line
          stroke="#d97706"
          strokeDasharray="4 4"
          strokeWidth="2"
          x1={eaX}
          x2={eaX}
          y1="25"
          y2="175"
        />
        <text fill="#d97706" fontSize="11" x={eaX + 4} y="38">
          {catalyst ? "Ea (Catalysed)" : "Ea"}
        </text>
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="flex-1 space-y-1 text-sm">
          <span className="font-medium">Temperature T: {temperature} K</span>
          <input
            className="w-full"
            max={500}
            min={280}
            step={10}
            type="range"
            value={temperature}
            onChange={(e) => setTemperature(Number(e.target.value))}
          />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            checked={catalyst}
            type="checkbox"
            onChange={(e) => setCatalyst(e.target.checked)}
          />
          Add Catalyst (Lower Ea)
        </label>
      </div>
    </div>
  );
}

function CalculusView({
  xPoint,
  setXPoint,
  coeffA,
  setCoeffA,
}: {
  xPoint: number;
  setXPoint: (v: number) => void;
  coeffA: number;
  setCoeffA: (v: number) => void;
}) {
  const f = (x: number) => coeffA * x * x + 0.5;
  const slope = 2 * coeffA * xPoint;
  const integral = (coeffA / 3) * xPoint ** 3 + 0.5 * xPoint;

  const mapX = (x: number) => 60 + x * 70;
  const mapY = (y: number) => 170 - y * 25;

  const curve: string[] = [];
  for (let x = 0; x <= 3.5; x += 0.1) {
    curve.push(`${mapX(x).toFixed(1)},${mapY(f(x)).toFixed(1)}`);
  }

  return (
    <div className="space-y-4">
      <svg
        aria-label="Derivative and integral visualizer"
        className="border-border bg-background w-full rounded-xl border"
        viewBox="0 0 360 190"
      >
        <line
          stroke="currentColor"
          strokeOpacity={0.25}
          x1="30"
          x2="340"
          y1="170"
          y2="170"
        />
        <line
          stroke="currentColor"
          strokeOpacity={0.25}
          x1="60"
          x2="60"
          y1="15"
          y2="180"
        />
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          points={curve.join(" ")}
        />
        <circle cx={mapX(xPoint)} cy={mapY(f(xPoint))} fill="#d97706" r="5" />
      </svg>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Point x₀: {xPoint.toFixed(1)}</span>
          <input
            className="w-full"
            max={3}
            min={0.2}
            step={0.1}
            type="range"
            value={xPoint}
            onChange={(e) => setXPoint(Number(e.target.value))}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Curvature a: {coeffA.toFixed(2)}</span>
          <input
            className="w-full"
            max={1.2}
            min={0.2}
            step={0.1}
            type="range"
            value={coeffA}
            onChange={(e) => setCoeffA(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-3 text-center text-xs">
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">f(x₀)</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {f(xPoint).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">Gradient f&apos;(x₀)</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {slope.toFixed(2)}
          </p>
        </div>
        <div className="bg-surface-raised rounded-xl p-3">
          <p className="text-muted">Area ∫₀ˣ⁰ f(x)dx</p>
          <p className="text-foreground mt-1 text-sm font-bold tabular-nums">
            {integral.toFixed(2)}
          </p>
        </div>
      </div>
    </div>
  );
}
