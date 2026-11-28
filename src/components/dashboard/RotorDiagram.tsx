import React from 'react';
import { Language } from '../../data/platformData';
import { RotorLoadEntry, RunState } from '../../data/dashboardData';

interface RotorDiagramProps {
  rotorLoads: RotorLoadEntry[];
  rotorPositionDeg: number;
  selectedSlotId: number;
  onSelectSlot: (slotId: number) => void;
  language: Language;
}

export const RotorDiagram: React.FC<RotorDiagramProps> = ({
  rotorLoads,
  rotorPositionDeg,
  selectedSlotId,
  onSelectSlot,
  language,
}) => {
  const cx = 120;
  const cy = 120;
  const radius = 84;

  const radNeedle = ((rotorPositionDeg - 90) * Math.PI) / 180;
  const nx = cx + Math.cos(radNeedle) * 58;
  const ny = cy + Math.sin(radNeedle) * 58;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      {/* 12-Slot Rotor SVG */}
      <svg
        viewBox="0 0 240 240"
        className="w-56 h-56 shrink-0 select-none"
        role="img"
        aria-label={
          language === 'th'
            ? `แผนภาพจานโรเตอร์ 12 ช่อง ตำแหน่งปัจจุบัน ${rotorPositionDeg.toFixed(1)} องศา`
            : `12-slot rotor imbalance diagram, current phase ${rotorPositionDeg.toFixed(1)} degrees`
        }
      >
        {/* Outer Ring */}
        <circle
          cx={cx}
          cy={cy}
          r={104}
          className="fill-[#F8FAFC] dark:fill-[#0F172A] stroke-[#CBD5E1] dark:stroke-[#334155]"
          strokeWidth="2"
        />
        <circle
          cx={cx}
          cy={cy}
          r={40}
          className="fill-[#F1F5F9] dark:fill-[#1E293B] stroke-[#CBD5E1] dark:stroke-[#334155]"
          strokeWidth="1.5"
        />

        {/* Current Rotor Phase Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          className="stroke-[#0891B2] dark:stroke-[#22D3EE]"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r={5} className="fill-[#0891B2] dark:fill-[#22D3EE]" />

        {/* 12 Slots */}
        {rotorLoads.map((slot) => {
          const angle = ((slot.positionDeg - 90) * Math.PI) / 180;
          const sx = cx + Math.cos(angle) * radius;
          const sy = cy + Math.sin(angle) * radius;
          const isSelected = selectedSlotId === slot.slotId;
          const hasWeight = slot.strength > 0;

          // Inward arrow vector when weighted
          const ax1 = cx + Math.cos(angle) * 68;
          const ay1 = cy + Math.sin(angle) * 68;
          const ax2 = cx + Math.cos(angle) * 53;
          const ay2 = cy + Math.sin(angle) * 53;

          return (
            <g
              key={slot.slotId}
              onClick={() => onSelectSlot(slot.slotId)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectSlot(slot.slotId);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`Slot ${slot.slotId} (${slot.positionDeg} deg), weight strength ${slot.strength}`}
              className="cursor-pointer focus:outline-none"
            >
              {hasWeight && (
                <line
                  x1={ax1}
                  y1={ay1}
                  x2={ax2}
                  y2={ay2}
                  className="stroke-amber-600 dark:stroke-amber-400"
                  strokeWidth="2"
                />
              )}
              <circle
                cx={sx}
                cy={sy}
                r={isSelected ? 15 : 13}
                className={
                  hasWeight
                    ? 'fill-amber-500/20 stroke-amber-600 dark:stroke-amber-400'
                    : isSelected
                    ? 'fill-[#0891B2]/15 stroke-[#0891B2] dark:stroke-[#22D3EE]'
                    : 'fill-white dark:fill-[#1E293B] stroke-[#94A3B8] dark:stroke-[#475569]'
                }
                strokeWidth={isSelected ? 2.5 : 1.5}
              />
              <text
                x={sx}
                y={sy + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                className={`text-[10px] font-mono font-bold ${
                  hasWeight
                    ? 'fill-amber-800 dark:fill-amber-300'
                    : 'fill-[#0F172A] dark:fill-[#F1F5F9]'
                }`}
              >
                {hasWeight ? `L${slot.strength}` : slot.slotId}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-col items-center sm:items-start gap-3">
        <p className="text-xs text-[#475569] dark:text-[#94A3B8] max-w-xs leading-relaxed">
          {language === 'th'
            ? 'ช่อง 0 ถึง 11 บนจานโรเตอร์ แสดงระดับน้ำหนักไม่สมดุล (1 ถึง 10) ที่ตั้งไว้บนเครื่อง'
            : 'Slots 0 to 11, in 30° steps, show the imbalance strength (1 to 10) set on the machine.'}
        </p>
      </div>
    </div>
  );
};

interface StatusLedArrayProps {
  runState: RunState;
  velocityRadS: number;
  isDetached: boolean;
}

/** Four-pixel rectangular WS2812 module (1: top-right, 2: bottom-right, 3: bottom-left, 4: top-left) */
export const StatusLedArray: React.FC<StatusLedArrayProps> = ({
  runState,
  velocityRadS,
  isDetached,
}) => {
  const activeColor = isDetached
    ? 'bg-slate-400 dark:bg-slate-600'
    : runState === 'FAULT'
    ? 'bg-rose-500 animate-pulse'
    : runState === 'ARMED'
    ? 'bg-rose-600'
    : runState === 'RUNNING'
    ? 'bg-[#0891B2] dark:bg-[#22D3EE]'
    : 'bg-emerald-500';

  const activePixel =
    runState === 'RUNNING'
      ? (Math.floor(Math.abs(velocityRadS) * 0.25 + Date.now() / 160) % 4) + 1
      : 0;

  const pixelClass = (pixelNum: number) => {
    if (runState === 'RUNNING' && !isDetached) {
      return pixelNum === activePixel
        ? 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.85)]'
        : 'bg-rose-500/25';
    }
    return activeColor;
  };

  return (
    <div
      title={`WS2812 Status LED (${isDetached ? 'DETACHED' : runState})`}
      className="inline-grid grid-cols-2 gap-1 p-1.5 rounded-md bg-[#0F172A] border border-[#334155] shrink-0"
    >
      {/* Top-Left = Pixel 4, Top-Right = Pixel 1 */}
      <span className={`w-2 h-2 rounded-xs ${pixelClass(4)}`} />
      <span className={`w-2 h-2 rounded-xs ${pixelClass(1)}`} />
      {/* Bottom-Left = Pixel 3, Bottom-Right = Pixel 2 */}
      <span className={`w-2 h-2 rounded-xs ${pixelClass(3)}`} />
      <span className={`w-2 h-2 rounded-xs ${pixelClass(2)}`} />
    </div>
  );
};
