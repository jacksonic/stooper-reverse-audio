import React from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Repeat,
  Download,
  Gauge,
  Music2,
  Check,
} from 'lucide-react';
import { SoundClip, PlaybackDirection, PlaybackStatus } from '../types';
import { formatTime } from '../utils/audio';

interface PlaybackControlsProps {
  activeClip: SoundClip;
  status: PlaybackStatus;
  direction: PlaybackDirection;
  currentTime: number;
  duration: number;
  playbackRate: number;
  isLooping: boolean;
  onPlay: (dir: PlaybackDirection) => void;
  onPause: () => void;
  onStop: () => void;
  onSeek: (time: number) => void;
  onSetRate: (rate: number) => void;
  onToggleLoop: () => void;
  onRenameClip?: (newName: string) => void;
}

const PLAYBACK_RATES = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  activeClip,
  status,
  direction,
  currentTime,
  duration,
  playbackRate,
  isLooping,
  onPlay,
  onPause,
  onStop,
  onSeek,
  onSetRate,
  onToggleLoop,
  onRenameClip,
}) => {
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [nameInput, setNameInput] = React.useState(activeClip.name);

  React.useEffect(() => {
    setNameInput(activeClip.name);
  }, [activeClip.name]);

  const handleDownload = (type: 'reversed' | 'original') => {
    const blob = type === 'reversed' ? activeClip.reversedBlob : activeClip.originalBlob;
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const sanitizedName = activeClip.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    a.download = `${sanitizedName}_${type}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveName = () => {
    if (nameInput.trim() && onRenameClip) {
      onRenameClip(nameInput.trim());
    }
    setIsEditingName(false);
  };

  const isPlaying = status === 'playing';

  return (
    <div className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-xl flex flex-col gap-6">
      {/* Clip Header & Meta */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <Music2 className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            {isEditingName ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  className="bg-neutral-950 border border-amber-500 rounded-lg px-2.5 py-1 text-sm text-neutral-100 focus:outline-none"
                  autoFocus
                />
                <button
                  onClick={handleSaveName}
                  className="p-1 text-amber-400 hover:text-amber-300 cursor-pointer"
                  title="Save name"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h3
                  onClick={() => setIsEditingName(true)}
                  className="font-semibold text-neutral-100 text-base truncate hover:text-amber-400 cursor-pointer transition-colors"
                  title="Click to rename"
                >
                  {activeClip.name}
                </h3>
                <button
                  onClick={() => setIsEditingName(true)}
                  className="text-[11px] text-neutral-500 hover:text-neutral-300 underline cursor-pointer"
                >
                  rename
                </button>
              </div>
            )}
            <p className="text-xs text-neutral-500 font-mono mt-0.5">
              {activeClip.numberOfChannels === 1 ? 'Mono' : 'Stereo'} • {(activeClip.sampleRate / 1000).toFixed(1)} kHz • {activeClip.duration.toFixed(2)}s
            </p>
          </div>
        </div>

        {/* Download Action Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            id="download-reversed-btn"
            onClick={() => handleDownload('reversed')}
            className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-amber-400 hover:text-amber-300 text-xs font-semibold rounded-lg border border-amber-500/30 hover:border-amber-500/60 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Download reversed WAV file to your device"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Reversed WAV</span>
          </button>
          <button
            id="download-original-btn"
            onClick={() => handleDownload('original')}
            className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white text-xs font-medium rounded-lg border border-neutral-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Download original WAV file"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Original</span>
          </button>
        </div>
      </div>

      {/* Scrub Time Slider */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs font-mono text-neutral-400">
          <span className="font-semibold text-neutral-200">{formatTime(currentTime)}</span>
          <span className="text-neutral-500">
            {direction === 'reverse' ? 'Backwards' : 'Forward'} playback
          </span>
          <span>{formatTime(duration)}</span>
        </div>
        <div className="relative flex items-center">
          <input
            id="playback-scrubber-slider"
            type="range"
            min={0}
            max={duration || 1}
            step={0.01}
            value={currentTime}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="w-full h-2 bg-neutral-950 rounded-lg appearance-none cursor-pointer accent-amber-500 hover:accent-amber-400 focus:outline-none border border-neutral-800"
          />
        </div>
      </div>

      {/* Primary Playback Control Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 py-2">
        {/* PLAY BACKWARDS (HERO FEATURE) */}
        <button
          id="play-backwards-button"
          onClick={() => {
            if (isPlaying && direction === 'reverse') {
              onPause();
            } else {
              onPlay('reverse');
            }
          }}
          className={`relative group px-6 py-3.5 rounded-xl font-bold text-sm tracking-wide uppercase transition-all duration-200 flex items-center gap-2.5 cursor-pointer shadow-xl ${
            isPlaying && direction === 'reverse'
              ? 'bg-amber-500 text-neutral-950 ring-4 ring-amber-500/30 scale-105'
              : 'bg-neutral-800 hover:bg-amber-500/20 text-amber-400 border-2 border-amber-500/50 hover:border-amber-400 hover:text-amber-300'
          }`}
          title="Play audio reversed (backwards)"
        >
          {isPlaying && direction === 'reverse' ? (
            <>
              <Pause className="w-5 h-5 fill-current" />
              <span>Pause Backwards</span>
            </>
          ) : (
            <>
              <RotateCcw className="w-5 h-5 group-hover:-rotate-45 transition-transform" />
              <span>Play Backwards</span>
            </>
          )}
        </button>

        {/* PLAY FORWARD (NORMAL) */}
        <button
          id="play-forward-button"
          onClick={() => {
            if (isPlaying && direction === 'forward') {
              onPause();
            } else {
              onPlay('forward');
            }
          }}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center gap-2 cursor-pointer shadow-lg ${
            isPlaying && direction === 'forward'
              ? 'bg-emerald-500 text-neutral-950 ring-4 ring-emerald-500/30'
              : 'bg-neutral-800 hover:bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 hover:border-emerald-400'
          }`}
          title="Play audio forward normally"
        >
          {isPlaying && direction === 'forward' ? (
            <>
              <Pause className="w-4 h-4 fill-current" />
              <span>Pause Normal</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>Play Normal</span>
            </>
          )}
        </button>

        {/* STOP BUTTON */}
        <button
          id="stop-playback-button"
          onClick={onStop}
          disabled={status === 'stopped'}
          className="p-3 bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-neutral-300 hover:text-white rounded-xl border border-neutral-700 transition-colors cursor-pointer disabled:cursor-not-allowed"
          title="Stop and rewind to start"
        >
          <Square className="w-4 h-4 fill-current" />
        </button>

        {/* LOOP TOGGLE */}
        <button
          id="loop-toggle-button"
          onClick={onToggleLoop}
          className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
            isLooping
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm'
              : 'bg-neutral-800/80 hover:bg-neutral-800 text-neutral-400 border-neutral-700'
          }`}
          title={isLooping ? 'Looping enabled' : 'Looping disabled'}
        >
          <Repeat className="w-3.5 h-3.5" />
          <span>Loop</span>
        </button>
      </div>

      {/* Playback Speed Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-800/80 text-xs">
        <div className="flex items-center gap-2 text-neutral-400">
          <Gauge className="w-3.5 h-3.5 text-neutral-500" />
          <span className="font-medium">Playback Speed:</span>
        </div>

        <div className="flex items-center gap-1.5 bg-neutral-950 p-1 rounded-xl border border-neutral-800">
          {PLAYBACK_RATES.map((rate) => {
            const isActive = playbackRate === rate;
            return (
              <button
                key={rate}
                id={`speed-rate-${rate}x`}
                onClick={() => onSetRate(rate)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-amber-500 text-neutral-950 font-bold shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
                }`}
              >
                {rate}x
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
