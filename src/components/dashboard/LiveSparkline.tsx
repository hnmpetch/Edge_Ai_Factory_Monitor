import React, { useEffect, useRef } from 'react';
import { TelemetrySampleRow } from '../../data/dashboardData';

interface LiveSparklineProps {
  values: number[];
  color: string;
  isDark: boolean;
  label: string;
  unit: string;
}

export const LiveSparkline: React.FC<LiveSparklineProps> = ({
  values,
  color,
  isDark,
  label,
  unit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.clientWidth || 180;
    const height = canvas.clientHeight || 36;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const pts = values.slice(-80);
    if (pts.length >= 2) {
      let min = Math.min(...pts);
      let max = Math.max(...pts);
      if (max - min < 0.15) {
        min -= 0.1;
        max += 0.1;
      }

      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const x = (i / (pts.length - 1)) * width;
        const norm = (pts[i] - min) / (max - min);
        const y = height - 4 - norm * (height - 8);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.stroke();

      const lastVal = pts[pts.length - 1];
      const lastY = height - 4 - ((lastVal - min) / (max - min)) * (height - 8);
      ctx.beginPath();
      ctx.arc(width - 2, lastY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = isDark ? '#334155' : '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
    }
    ctx.restore();
  }, [values, color, isDark]);

  const latest = values.length > 0 ? values[values.length - 1] : 0;

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`${label} 4-second telemetry sparkline, latest ${latest.toFixed(2)} ${unit}`}
      className="w-full h-9 block"
    />
  );
};

interface VelocityTrackingChartProps {
  samples: TelemetrySampleRow[];
  maxVelocityRadS: number;
  isDark: boolean;
}

export const VelocityTrackingChart: React.FC<VelocityTrackingChartProps> = ({
  samples,
  maxVelocityRadS,
  isDark,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.clientWidth || 640;
    const height = canvas.clientHeight || 220;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const limit = Math.max(60, maxVelocityRadS);
    const mapY = (v: number) => {
      const pad = 18;
      const clamped = Math.max(-limit, Math.min(limit, v));
      const norm = (clamped + limit) / (2 * limit);
      return height - pad - norm * (height - pad * 2);
    };

    // Grid lines
    ctx.strokeStyle = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(203, 213, 225, 0.7)';
    ctx.lineWidth = 1;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = isDark ? '#94A3B8' : '#475569';

    for (const tick of [-limit, -limit / 2, 0, limit / 2, limit]) {
      const y = Math.round(mapY(tick)) + 0.5;
      ctx.beginPath();
      ctx.setLineDash(tick === 0 ? [] : [3, 4]);
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillText(`${tick.toFixed(0)} rad/s`, 8, y - 6);
    }

    if (samples.length >= 2) {
      // Measured velocity (solid cyan)
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (samples.length - 1)) * width;
        const y = mapY(samples[i].measuredVelocityRadS);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isDark ? '#22D3EE' : '#0891B2';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Desired velocity (dashed slate)
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (samples.length - 1)) * width;
        const y = mapY(samples[i].desiredVelocityRadS);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isDark ? '#94A3B8' : '#475569';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }, [samples, maxVelocityRadS, isDark]);

  return <canvas ref={canvasRef} className="w-full h-56 block" />;
};
