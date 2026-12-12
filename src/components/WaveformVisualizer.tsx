import React, { useRef, useEffect, useCallback } from 'react';
import { PlaybackDirection, PlaybackStatus } from '../types';
import { formatTime } from '../utils/audio';

interface WaveformVisualizerProps {
  peaks: number[];
  reversedPeaks: number[];
  direction: PlaybackDirection;
  currentTime: number;
  duration: number;
  status: PlaybackStatus;
  onSeek: (time: number) => void;
  onDirectionToggle?: () => void;
}

export const WaveformVisualizer: React.FC<WaveformVisualizerProps> = ({
  peaks,
  reversedPeaks,
  direction,
  currentTime,
  duration,
  status,
  onSeek,
  onDirectionToggle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef<boolean>(false);

  const activePeaks = direction === 'reverse' ? reversedPeaks : peaks;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const numBars = activePeaks.length || 100;
    const barWidth = width / numBars;
    const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
    const playheadX = progress * width;

    // Draw background grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const x = (width / 5) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    // Center horizontal line
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    // Draw bars
    for (let i = 0; i < numBars; i++) {
      const peak = activePeaks[i] ?? 0.1;
      const barHeight = Math.max(4, peak * (height * 0.85));
      const x = i * barWidth + barWidth * 0.15;
      const y = (height - barHeight) / 2;
      const w = Math.max(1.5, barWidth * 0.7);

      const isPassed = x <= playheadX;

      if (isPassed) {
        if (direction === 'reverse') {
          // Electric Amber / Orange for backwards
          ctx.fillStyle = status === 'playing' ? '#f59e0b' : '#d97706';
        } else {
          // Mint Emerald / Cyan for forward
          ctx.fillStyle = status === 'playing' ? '#10b981' : '#059669';
        }
      } else {
        // Unplayed waveform
        ctx.fillStyle = direction === 'reverse' ? 'rgba(245, 158, 11, 0.25)' : 'rgba(16, 185, 129, 0.22)';
      }

      // Rounded rect bars
      const radius = Math.min(w / 2, 2);
      ctx.beginPath();
      ctx.roundRect(x, y, w, barHeight, radius);
      ctx.fill();
    }

    // Draw Playhead line with glowing head
    if (duration > 0) {
      ctx.shadowBlur = 8;
      ctx.shadowColor = direction === 'reverse' ? '#f59e0b' : '#10b981';
      ctx.strokeStyle = direction === 'reverse' ? '#fbbf24' : '#34d399';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, height);
      ctx.stroke();

      // Playhead top marker
      ctx.fillStyle = direction === 'reverse' ? '#fbbf24' : '#34d399';
      ctx.beginPath();
      ctx.arc(playheadX, 8, 4, 0, Math.PI * 2);
      ctx.fill();

      // Reset shadow
      ctx.shadowBlur = 0;
    }
  }, [activePeaks, currentTime, duration, direction, status]);

  // Handle canvas resizing for sharp HiDPI rendering
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }
      draw();
    };

    handleResize();
    const observer = new ResizeObserver(handleResize);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, [draw]);

  useEffect(() => {
    draw();
  }, [draw]);

  const handlePointerSeek = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current || duration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const clampedX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const ratio = clampedX / rect.width;
    onSeek(ratio * duration);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    handlePointerSeek(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingRef.current) {
      handlePointerSeek(e);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl p-5 shadow-2xl">
      {/* Top Header of the Visualizer */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
              direction === 'reverse'
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                status === 'playing'
                  ? direction === 'reverse'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-emerald-400 animate-pulse'
                  : direction === 'reverse'
                  ? 'bg-amber-400/60'
                  : 'bg-emerald-400/60'
              }`}
            />
            {direction === 'reverse' ? 'Backwards Mode' : 'Normal (Forward) Mode'}
          </span>
          {onDirectionToggle && (
            <button
              id="switch-waveform-view-btn"
              onClick={onDirectionToggle}
              className="text-xs text-neutral-400 hover:text-neutral-200 transition-colors underline underline-offset-4 decoration-neutral-700 hover:decoration-neutral-400"
            >
              Switch view to {direction === 'reverse' ? 'forward' : 'backwards'}
            </button>
          )}
        </div>

        {/* Time display */}
        <div className="flex items-center gap-2 font-mono text-sm">
          <span className="text-neutral-200 font-medium">{formatTime(currentTime)}</span>
          <span className="text-neutral-600">/</span>
          <span className="text-neutral-400">{formatTime(duration)}</span>
        </div>
      </div>

      {/* Interactive Canvas Stage */}
      <div
        ref={containerRef}
        id="waveform-container"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="relative w-full h-36 bg-neutral-950 rounded-xl overflow-hidden cursor-crosshair border border-neutral-800/80 hover:border-neutral-700 transition-colors"
        title="Click or drag to scrub playhead position"
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Direction Indicator Overlay watermark */}
        <div className="absolute right-3 bottom-2 pointer-events-none text-[10px] font-mono tracking-widest uppercase text-neutral-600">
          {direction === 'reverse' ? '◀ Reversed playback' : 'Forward playback ▶'}
        </div>

        {/* Hover / Scrub instruction hint */}
        <div className="absolute left-3 bottom-2 pointer-events-none text-[10px] text-neutral-600 font-mono">
          Click waveform to jump position
        </div>
      </div>
    </div>
  );
};
