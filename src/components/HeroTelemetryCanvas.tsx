import React, { useEffect, useRef } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { Language, TELEMETRY_MODES, TelemetryMode } from '../data/platformData';

interface HeroTelemetryCanvasProps {
  mode: TelemetryMode;
  onModeChange: (mode: TelemetryMode) => void;
  onExploreArchitecture: () => void;
  onLaunchDashboard: () => void;
  isDark: boolean;
  language: Language;
}

interface TelemetrySample {
  encoderRpm: number;
  kalmanRpm: number;
  isSpike: boolean;
}

const RPM_MIN = 400;
const RPM_MAX = 2000;
const WINDOW_DURATION_SEC = 8.0;
const SAMPLE_DT = 1 / 60;
const SAMPLE_COUNT = Math.round(WINDOW_DURATION_SEC / SAMPLE_DT) + 1;

interface SimState {
  simTime: number;
  plantRpm: number;
  plantVel: number;
  kalmanRpm: number;
  kalmanVel: number;
}

function advanceSimulationStep(state: SimState, activeMode: TelemetryMode): TelemetrySample {
  state.simTime += SAMPLE_DT;
  const tSec = state.simTime;

  let targetRpm = 1450;
  let encoderOffset = 0;
  let kalmanOffset = 0;
  let isSpike = false;

  if (activeMode === 'normal') {
    const ripple = Math.sin(tSec * 2.2) * 5.5 + Math.cos(tSec * 5.7) * 2.8;
    targetRpm = 1450 + ripple;
    encoderOffset = Math.sin(tSec * 29.3) * 2.1 + Math.cos(tSec * 41.1) * 1.4;
    kalmanOffset = -ripple * 0.12;
  } else if (activeMode === 'step-response') {
    const period = 4.6;
    const phase = ((tSec % period) + period) % period;
    targetRpm = phase < period / 2 ? 1660 : 820;
    encoderOffset = Math.sin(tSec * 33.7) * 6.5 + Math.cos(tSec * 51.3) * 4.2;
  } else {
    const cycle = 3.2;
    const phase = ((tSec % cycle) + cycle) % cycle;
    targetRpm = 1450 + Math.sin(tSec * 2.1) * 8;

    const inBurst = phase > 0.9 && phase < 1.85;
    if (inBurst) {
      const burstProgress = (phase - 0.9) / 0.95;
      const burstEnv = Math.sin(burstProgress * Math.PI);
      const highFreqVib =
        Math.sin(tSec * 68) * 185 +
        Math.cos(tSec * 107) * 110 +
        Math.sin(tSec * 149) * 65;
      encoderOffset = -210 * burstEnv + highFreqVib * burstEnv;
      kalmanOffset = 72 * burstEnv + Math.sin(tSec * 18) * 24 * burstEnv;
    } else {
      encoderOffset = Math.sin(tSec * 38) * 16;
    }
  }

  const wn = 9.2;
  const zeta = 0.34;
  const plantAccel = wn * wn * (targetRpm - state.plantRpm) - 2 * zeta * wn * state.plantVel;
  state.plantVel += plantAccel * SAMPLE_DT;
  state.plantRpm += state.plantVel * SAMPLE_DT;

  const wnK = 8.6;
  const zetaK = 0.42;
  const kalmanAccel = wnK * wnK * (targetRpm - state.kalmanRpm) - 2 * zetaK * wnK * state.kalmanVel;
  state.kalmanVel += kalmanAccel * SAMPLE_DT;
  state.kalmanRpm += state.kalmanVel * SAMPLE_DT;

  const encoderRpm = state.plantRpm + encoderOffset;
  const kalmanRpm = state.kalmanRpm + kalmanOffset;

  if (activeMode === 'anomaly' && Math.abs(encoderRpm - kalmanRpm) > 90) {
    isSpike = true;
  }

  return { encoderRpm, kalmanRpm, isSpike };
}

export const HeroTelemetryCanvas: React.FC<HeroTelemetryCanvasProps> = ({
  mode,
  onModeChange,
  onExploreArchitecture,
  onLaunchDashboard,
  isDark,
  language,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<TelemetryMode>(mode);
  const isDarkRef = useRef<boolean>(isDark);

  const encoderValueRef = useRef<HTMLSpanElement | null>(null);
  const kalmanValueRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = container.clientWidth;
    let height = container.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!container || !canvas) return;
      width = container.clientWidth;
      height = container.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const simState: SimState = {
      simTime: 0,
      plantRpm: 820,
      plantVel: 0,
      kalmanRpm: 820,
      kalmanVel: 0,
    };

    const samples: TelemetrySample[] = [];
    const warmupSteps = Math.round(4.0 / SAMPLE_DT);
    for (let i = 0; i < warmupSteps; i++) {
      advanceSimulationStep(simState, modeRef.current);
    }
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      samples.push(advanceSimulationStep(simState, modeRef.current));
    }

    let timeAccumulator = 0;
    let lastFrameMs = performance.now();
    let lastHudUpdateMs = 0;
    let rafId = 0;

    const mapRpmToY = (rpm: number, h: number) => {
      const topPad = 36;
      const bottomPad = 68;
      const usableH = Math.max(120, h - topPad - bottomPad);
      const clamped = Math.max(RPM_MIN, Math.min(RPM_MAX, rpm));
      const norm = (clamped - RPM_MIN) / (RPM_MAX - RPM_MIN);
      return topPad + (1 - norm) * usableH;
    };

    const drawFrame = (nowMs: number) => {
      const elapsedSec = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      if (!prefersReducedMotion) {
        timeAccumulator += elapsedSec;
        while (timeAccumulator >= SAMPLE_DT) {
          timeAccumulator -= SAMPLE_DT;
          samples.push(advanceSimulationStep(simState, modeRef.current));
          if (samples.length > SAMPLE_COUNT) {
            samples.shift();
          }
        }
      }

      const dark = isDarkRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Subtle oscilloscope grid adapted for Light / Dark theme
      ctx.strokeStyle = dark ? 'rgba(51, 65, 85, 0.55)' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;

      const rpmTicks = [600, 1000, 1450, 1800];
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.7)' : 'rgba(71, 85, 105, 0.55)';
      ctx.textBaseline = 'middle';

      for (const tick of rpmTicks) {
        const y = Math.round(mapRpmToY(tick, height)) + 0.5;
        ctx.beginPath();
        ctx.setLineDash(tick === 1450 ? [3, 4] : []);
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(`${tick} RPM`, 14, y - 9);
      }

      const vSpacing = Math.max(90, width / 10);
      const scrollPx = ((simState.simTime / WINDOW_DURATION_SEC) * width) % vSpacing;
      ctx.strokeStyle = dark ? 'rgba(51, 65, 85, 0.38)' : 'rgba(148, 163, 184, 0.18)';
      for (let x = width - scrollPx; x >= 0; x -= vSpacing) {
        const rx = Math.round(x) + 0.5;
        ctx.beginPath();
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx, height);
        ctx.stroke();
      }

      // Highlight anomaly spike zones cleanly per sample
      const sliceWidth = width / (SAMPLE_COUNT - 1) + 1;
      for (let i = 0; i < samples.length; i++) {
        if (samples[i].isSpike) {
          const x = (i / (SAMPLE_COUNT - 1)) * width;
          ctx.fillStyle = dark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(217, 119, 6, 0.08)';
          ctx.fillRect(x, 0, sliceWidth, height);
        }
      }

      // 1. Actual Motor RPM (Solid Cyan line + vertical gradient fill)
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (SAMPLE_COUNT - 1)) * width;
        const y = mapRpmToY(samples[i].encoderRpm, height);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const fillPath = new Path2D();
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (SAMPLE_COUNT - 1)) * width;
        const y = mapRpmToY(samples[i].encoderRpm, height);
        if (i === 0) fillPath.moveTo(x, y);
        else fillPath.lineTo(x, y);
      }
      fillPath.lineTo(width, height);
      fillPath.lineTo(0, height);
      fillPath.closePath();

      const grad = ctx.createLinearGradient(0, 24, 0, height);
      if (dark) {
        grad.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
        grad.addColorStop(0.7, 'rgba(8, 145, 178, 0.07)');
        grad.addColorStop(1, 'rgba(8, 145, 178, 0.0)');
      } else {
        grad.addColorStop(0, 'rgba(8, 145, 178, 0.18)');
        grad.addColorStop(0.7, 'rgba(8, 145, 178, 0.05)');
        grad.addColorStop(1, 'rgba(8, 145, 178, 0.0)');
      }
      ctx.fillStyle = grad;
      ctx.fill(fillPath);

      ctx.strokeStyle = dark ? '#22D3EE' : '#0891B2';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      // 2. Kalman Observer Predicted RPM (Subtle dashed curve)
      ctx.beginPath();
      ctx.setLineDash([7, 5]);
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (SAMPLE_COUNT - 1)) * width;
        const y = mapRpmToY(samples[i].kalmanRpm, height);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = dark ? '#94A3B8' : '#475569';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);

      // Live rightmost sampling point markers
      const latest = samples[samples.length - 1];
      const endX = width - 4;
      const encEndY = mapRpmToY(latest.encoderRpm, height);
      const kalEndY = mapRpmToY(latest.kalmanRpm, height);

      ctx.beginPath();
      ctx.arc(endX, kalEndY, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#94A3B8' : '#475569';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(endX, encEndY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#22D3EE' : '#0891B2';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = dark ? '#0F172A' : '#FFFFFF';
      ctx.stroke();

      ctx.restore();

      if (nowMs - lastHudUpdateMs > 66 || prefersReducedMotion) {
        lastHudUpdateMs = nowMs;
        if (encoderValueRef.current) {
          encoderValueRef.current.textContent = `${Math.round(latest.encoderRpm).toLocaleString()} RPM`;
        }
        if (kalmanValueRef.current) {
          kalmanValueRef.current.textContent = `${Math.round(latest.kalmanRpm).toLocaleString()} RPM`;
        }
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <section
      id="hero-telemetry"
      ref={containerRef}
      aria-label={language === 'th' ? 'กราฟจำลองความเร็วรอบมอเตอร์แบบเรียลไทม์' : 'Real-time Motor Telemetry Hero'}
      className="relative w-full min-h-[calc(100dvh-4rem)] scroll-mt-16 flex flex-col justify-between overflow-hidden bg-[#F1F5F9] dark:bg-[#0F172A] border-b border-[#CBD5E1] dark:border-[#1E293B] transition-colors duration-200"
    >
      {/* 60 FPS Continuous Step-Response / Telemetry Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Top spacer balancing bottom controls for optical centering */}
      <div className="h-8 sm:h-12 relative z-10 pointer-events-none shrink-0" />

      {/* Left-Aligned Hero Foreground — No card box or background fill behind text */}
      <div className="relative z-10 my-auto w-full flex flex-col items-start justify-center text-left px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-3xl">
          <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-[1.15] text-left text-balance">
            Edge AI Factory monitor
          </h1>

          <p className="mt-4 text-base sm:text-xl font-medium text-[#334155] dark:text-[#CBD5E1] leading-relaxed max-w-2xl text-left">
            {language === 'th'
              ? 'ระบบเฝ้าติดตามและวิเคราะห์ข้อมูลเครื่องจักรในโรงงานด้วยปัญญาประดิษฐ์แบบ Real-Time Edge Computing'
              : 'ระบบเฝ้าติดตามและวิเคราะห์ข้อมูลเครื่องจักรในโรงงานด้วยปัญญาประดิษฐ์'}
          </p>

          {/* Two Action Buttons at 80% opacity with backdrop-blur, 100% on hover */}
          <div className="mt-8 flex flex-wrap items-center justify-start gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onLaunchDashboard}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0891B2] text-white text-sm font-semibold shadow-sm opacity-80 backdrop-blur-md hover:opacity-100 hover:bg-[#0E7490] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0891B2] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {language === 'th' ? 'เปิดแดชบอร์ดแสดงผลสด' : 'Launch Live Dashboard'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onExploreArchitecture}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] border border-[#CBD5E1] dark:border-[#334155] text-sm font-semibold shadow-sm opacity-80 backdrop-blur-md hover:opacity-100 hover:border-[#0891B2]/60 hover:text-[#0891B2] dark:hover:text-[#22D3EE] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0891B2] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {language === 'th' ? 'สำรวจสถาปัตยกรรมระบบ' : 'Explore System Architecture'}
              </span>
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Hero Controls: Left Monospace Legend + Right Graph Mode Switcher */}
      <div className="relative z-10 w-full px-3 sm:px-6 lg:px-8 pb-4 pt-2 flex flex-col lg:flex-row items-start lg:items-end justify-between gap-2.5 sm:gap-3">
        {/* Bottom-left: Compact single-line monospace curve legend */}
        <div className="bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md border border-[#CBD5E1] dark:border-[#334155] rounded-lg px-2.5 sm:px-3.5 py-2 shadow-xs flex flex-nowrap items-center gap-x-3 sm:gap-x-4 text-[11px] sm:text-xs whitespace-nowrap max-w-full overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-block w-3.5 sm:w-4 h-0.5 bg-[#0891B2] dark:bg-[#22D3EE] shrink-0" aria-hidden="true" />
            <span className="text-[#475569] dark:text-[#94A3B8] font-medium">
              {language === 'th' ? 'Encoder:' : 'Encoder RPM:'}
            </span>
            <span
              ref={encoderValueRef}
              className="font-mono tabular-nums font-semibold text-[#0891B2] dark:text-[#22D3EE]"
            >
              1,450 RPM
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="inline-block w-3.5 sm:w-4 border-t-2 border-dashed border-[#475569] dark:border-[#94A3B8] shrink-0"
              aria-hidden="true"
            />
            <span className="text-[#475569] dark:text-[#94A3B8] font-medium">
              {language === 'th' ? 'Kalman:' : 'Kalman RPM:'}
            </span>
            <span
              ref={kalmanValueRef}
              className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              1,450 RPM
            </span>
          </div>
        </div>

        {/* Bottom-right: Compact smaller graph mode switcher buttons */}
        <div
          role="group"
          aria-label={language === 'th' ? 'เลือกโหมดจำลองสัญญาณกราฟ' : 'Telemetry graph simulation mode'}
          className="bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md border border-[#CBD5E1] dark:border-[#334155] rounded-lg p-1 shadow-xs flex flex-wrap items-center gap-1 max-w-full"
        >
          {TELEMETRY_MODES.map((item) => {
            const isActive = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onModeChange(item.id)}
                aria-pressed={isActive}
                title={item.description[language]}
                className={`px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0891B2] ${
                  isActive
                    ? item.id === 'anomaly'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-[#0891B2] text-white shadow-xs'
                    : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
                }`}
              >
                {item.shortLabel[language]}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
