/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  RotateCcw,
  Sparkles,
  Volume2,
  Mic,
  AudioWaveform,
  Keyboard,
  Info,
} from 'lucide-react';
import { SoundClip, PlaybackDirection } from './types';
import {
  getAudioContext,
  createSyntheticDemoClip,
  extractPeaks,
  audioBufferToWavBlob,
} from './utils/audio';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { WaveformVisualizer } from './components/WaveformVisualizer';
import { PlaybackControls } from './components/PlaybackControls';
import { RecorderControl } from './components/RecorderControl';
import { ClipLibrary } from './components/ClipLibrary';
import { BackwardsTips } from './components/BackwardsTips';

export default function App() {
  const [clips, setClips] = useState<SoundClip[]>([]);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [waveformViewDirection, setWaveformViewDirection] = useState<PlaybackDirection>('reverse');

  // Derive active clip
  const activeClip = clips.find((c) => c.id === activeClipId) || clips[0] || null;

  // Initialize playback hook
  const {
    status,
    direction,
    currentTime,
    duration,
    playbackRate,
    isLooping,
    play,
    pause,
    stop,
    seek,
    setPlaybackRate,
    toggleLoop,
    setDirection,
  } = useAudioPlayer(activeClip);

  // Sync waveform view with player direction when playback begins
  useEffect(() => {
    if (status === 'playing') {
      setWaveformViewDirection(direction);
    }
  }, [direction, status]);

  // Load a starter demo sound clip so the user has immediate audio to reverse
  const loadDemoClip = useCallback((type: 'melodic-chime' | 'countdown-tones') => {
    try {
      const ctx = getAudioContext();
      const { buffer, reversedBuffer } = createSyntheticDemoClip(ctx, type);
      const peaks = extractPeaks(buffer, 120);
      const reversedPeaks = extractPeaks(reversedBuffer, 120);
      const originalBlob = audioBufferToWavBlob(buffer);
      const reversedBlob = audioBufferToWavBlob(reversedBuffer);

      const name =
        type === 'melodic-chime' ? 'Demo: Melodic Chime Arpeggio' : 'Demo: Countdown Tones';

      const demoClip: SoundClip = {
        id: `demo_${type}_${Date.now()}`,
        name,
        createdAt: Date.now(),
        duration: buffer.duration,
        sampleRate: buffer.sampleRate,
        numberOfChannels: buffer.numberOfChannels,
        peaks,
        reversedPeaks,
        originalBuffer: buffer,
        reversedBuffer,
        originalBlob,
        reversedBlob,
        isPreset: true,
      };

      setClips((prev) => [demoClip, ...prev]);
      setActiveClipId(demoClip.id);
      setWaveformViewDirection('reverse');
    } catch (err) {
      console.error('Failed to create demo clip:', err);
    }
  }, []);

  // Pre-seed demo on first mount
  useEffect(() => {
    loadDemoClip('melodic-chime');
  }, [loadDemoClip]);

  const handleClipCreated = (newClip: SoundClip) => {
    setClips((prev) => [newClip, ...prev]);
    setActiveClipId(newClip.id);
    setWaveformViewDirection('reverse');
  };

  const handleDeleteClip = (id: string) => {
    setClips((prev) => {
      const filtered = prev.filter((c) => c.id !== id);
      if (activeClipId === id) {
        setActiveClipId(filtered[0]?.id || null);
      }
      return filtered;
    });
  };

  const handleRenameClip = (newName: string) => {
    if (!activeClipId) return;
    setClips((prev) =>
      prev.map((c) => (c.id === activeClipId ? { ...c, name: newName } : c))
    );
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (status === 'playing') {
          pause();
        } else if (activeClip) {
          play(direction);
        }
      } else if (e.key === 'b' || e.key === 'B') {
        if (activeClip) {
          play('reverse');
        }
      } else if (e.key === 'f' || e.key === 'F') {
        if (activeClip) {
          play('forward');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, activeClip, direction, play, pause]);

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col selection:bg-amber-500 selection:text-neutral-950">
      {/* Top Navigation Bar */}
      <header className="border-b border-neutral-800/80 bg-neutral-900/60 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-neutral-950 shadow-lg shadow-amber-500/20">
              <RotateCcw className="w-5 h-5 font-bold" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-neutral-100">
                  Reverse Audio Recorder
                </h1>
                <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  DSP WebAudio
                </span>
              </div>
              <p className="text-xs text-neutral-400 hidden sm:block">
                Record sound clips and play them backwards with audio waveform scrubbers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center gap-2 text-xs text-neutral-400 font-mono bg-neutral-900 px-3 py-1.5 rounded-lg border border-neutral-800">
              <Keyboard className="w-3.5 h-3.5 text-neutral-500" />
              <span>[Space] Play/Pause</span>
              <span>•</span>
              <span>[B] Reverse</span>
              <span>•</span>
              <span>[F] Forward</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {/* TOP SECTION: Microphone Recording Station */}
        <section aria-labelledby="record-heading">
          <RecorderControl onClipCreated={handleClipCreated} />
        </section>

        {/* MIDDLE SECTION: Waveform & Playback Station */}
        {activeClip ? (
          <section className="flex flex-col gap-6">
            {/* Waveform Visualizer */}
            <WaveformVisualizer
              peaks={activeClip.peaks}
              reversedPeaks={activeClip.reversedPeaks}
              direction={waveformViewDirection}
              currentTime={currentTime}
              duration={duration}
              status={status}
              onSeek={seek}
              onDirectionToggle={() =>
                setWaveformViewDirection((prev) => (prev === 'reverse' ? 'forward' : 'reverse'))
              }
            />

            {/* Playback Controls */}
            <PlaybackControls
              activeClip={activeClip}
              status={status}
              direction={direction}
              currentTime={currentTime}
              duration={duration}
              playbackRate={playbackRate}
              isLooping={isLooping}
              onPlay={play}
              onPause={pause}
              onStop={stop}
              onSeek={seek}
              onSetRate={setPlaybackRate}
              onToggleLoop={toggleLoop}
              onRenameClip={handleRenameClip}
            />
          </section>
        ) : (
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-10 text-center flex flex-col items-center justify-center gap-3">
            <AudioWaveform className="w-12 h-12 text-neutral-600 animate-pulse" />
            <h3 className="text-base font-semibold text-neutral-200">No Sound Clip Loaded</h3>
            <p className="text-xs text-neutral-400 max-w-md">
              Record a sound clip with your microphone or click the button below to load a demo sound.
            </p>
            <button
              onClick={() => loadDemoClip('melodic-chime')}
              className="mt-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              Load Sample Sound
            </button>
          </div>
        )}

        {/* BOTTOM SECTION: Two-column grid for Library & Fun Backwards Speech Tips */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <ClipLibrary
              clips={clips}
              activeClipId={activeClipId}
              onSelectClip={(clip) => {
                setActiveClipId(clip.id);
                setWaveformViewDirection('reverse');
              }}
              onDeleteClip={handleDeleteClip}
              onLoadDemo={loadDemoClip}
            />
          </div>

          <div className="lg:col-span-5">
            <BackwardsTips />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-800/80 bg-neutral-900/40 py-4 text-center text-xs text-neutral-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Reverse Audio Recorder — Real-time Web Audio API & In-Memory DSP</span>
          <span className="flex items-center gap-1.5 text-neutral-400">
            <Volume2 className="w-3.5 h-3.5 text-amber-500" />
            Microphone audio processed locally in browser
          </span>
        </div>
      </footer>
    </div>
  );
}
