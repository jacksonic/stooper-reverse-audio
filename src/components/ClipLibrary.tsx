import React from 'react';
import {
  ListMusic,
  Trash2,
  Play,
  RotateCcw,
  Sparkles,
  Clock,
  Download,
} from 'lucide-react';
import { SoundClip } from '../types';

interface ClipLibraryProps {
  clips: SoundClip[];
  activeClipId: string | null;
  onSelectClip: (clip: SoundClip) => void;
  onDeleteClip: (id: string) => void;
  onLoadDemo: (type: 'melodic-chime' | 'countdown-tones') => void;
}

export const ClipLibrary: React.FC<ClipLibraryProps> = ({
  clips,
  activeClipId,
  onSelectClip,
  onDeleteClip,
  onLoadDemo,
}) => {
  return (
    <div className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-xl flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <ListMusic className="w-5 h-5 text-amber-400" />
          <h3 className="font-bold text-base text-neutral-100">Sound Clips ({clips.length})</h3>
        </div>

        {/* Demo Generators */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500 hidden sm:inline">Try Demo:</span>
          <button
            id="load-demo-chime-btn"
            onClick={() => onLoadDemo('melodic-chime')}
            className="px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-amber-300 text-xs font-medium rounded-lg border border-neutral-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Load a chime chord arpeggio that sounds mesmerizing in reverse"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Chime Arpeggio</span>
          </button>
          <button
            id="load-demo-beeps-btn"
            onClick={() => onLoadDemo('countdown-tones')}
            className="px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium rounded-lg border border-neutral-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Load countdown beeps"
          >
            <span>Countdown</span>
          </button>
        </div>
      </div>

      {clips.length === 0 ? (
        <div className="text-center py-8 text-neutral-500 text-sm">
          No sound clips yet. Record something with your microphone or try a demo sound above!
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 max-h-72 overflow-y-auto pr-1">
          {clips.map((clip) => {
            const isActive = clip.id === activeClipId;
            return (
              <div
                key={clip.id}
                id={`clip-item-${clip.id}`}
                onClick={() => onSelectClip(clip)}
                className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  isActive
                    ? 'bg-neutral-800/90 border-amber-500/50 shadow-md ring-1 ring-amber-500/20'
                    : 'bg-neutral-950/60 hover:bg-neutral-800/50 border-neutral-800/80 hover:border-neutral-700'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold text-sm truncate ${
                        isActive ? 'text-amber-400' : 'text-neutral-200'
                      }`}
                    >
                      {clip.name}
                    </span>
                    {clip.isPreset && (
                      <span className="px-1.5 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        Demo
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-neutral-500 font-mono mt-0.5">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {clip.duration.toFixed(2)}s
                    </span>
                    <span>{new Date(clip.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>

                {/* Quick actions */}
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  {/* Quick reversed download */}
                  {clip.reversedBlob && (
                    <button
                      onClick={() => {
                        const url = URL.createObjectURL(clip.reversedBlob!);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${clip.name}_reversed.wav`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="p-1.5 text-neutral-400 hover:text-amber-400 rounded-lg hover:bg-neutral-700 transition-colors"
                      title="Download reversed WAV"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    onClick={() => onDeleteClip(clip.id)}
                    className="p-1.5 text-neutral-500 hover:text-rose-400 rounded-lg hover:bg-neutral-700 transition-colors"
                    title="Delete clip"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
