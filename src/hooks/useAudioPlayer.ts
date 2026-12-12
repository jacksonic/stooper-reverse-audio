import { useState, useRef, useEffect, useCallback } from 'react';
import { SoundClip, PlaybackDirection, PlaybackStatus } from '../types';
import { getAudioContext } from '../utils/audio';

export interface UseAudioPlayerReturn {
  status: PlaybackStatus;
  direction: PlaybackDirection;
  currentTime: number;
  duration: number;
  playbackRate: number;
  isLooping: boolean;
  play: (direction: PlaybackDirection, startAtTime?: number) => void;
  pause: () => void;
  stop: () => void;
  seek: (time: number) => void;
  setPlaybackRate: (rate: number) => void;
  toggleLoop: () => void;
  setDirection: (direction: PlaybackDirection) => void;
}

export function useAudioPlayer(activeClip: SoundClip | null): UseAudioPlayerReturn {
  const [status, setStatus] = useState<PlaybackStatus>('stopped');
  const [direction, setDirection] = useState<PlaybackDirection>('reverse');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackRate, setPlaybackRateState] = useState<number>(1.0);
  const [isLooping, setIsLooping] = useState<boolean>(false);

  const duration = activeClip ? activeClip.duration : 0;

  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const startOffsetRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const activeClipRef = useRef<SoundClip | null>(activeClip);
  const playbackRateRef = useRef<number>(playbackRate);
  const isLoopingRef = useRef<boolean>(isLooping);
  const directionRef = useRef<PlaybackDirection>(direction);
  const durationRef = useRef<number>(duration);

  // Sync refs to avoid stale closures in callbacks
  useEffect(() => {
    activeClipRef.current = activeClip;
    durationRef.current = activeClip ? activeClip.duration : 0;
  }, [activeClip]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    isLoopingRef.current = isLooping;
  }, [isLooping]);

  useEffect(() => {
    directionRef.current = direction;
  }, [direction]);

  const stopActiveSource = useCallback(() => {
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.onended = null;
        currentSourceRef.current.stop();
        currentSourceRef.current.disconnect();
      } catch {
        // already stopped
      }
      currentSourceRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const updateProgress = useCallback(() => {
    const ctx = getAudioContext();
    const elapsedRealSecs = ctx.currentTime - startTimeRef.current;
    const effectiveOffset = startOffsetRef.current + elapsedRealSecs * playbackRateRef.current;
    const dur = durationRef.current;

    if (effectiveOffset >= dur) {
      if (isLoopingRef.current && dur > 0) {
        // Loop back
        startTimeRef.current = ctx.currentTime;
        startOffsetRef.current = 0;
        setCurrentTime(0);
        animFrameRef.current = requestAnimationFrame(updateProgress);
      } else {
        setCurrentTime(dur);
        setStatus('stopped');
        stopActiveSource();
      }
    } else {
      setCurrentTime(effectiveOffset);
      animFrameRef.current = requestAnimationFrame(updateProgress);
    }
  }, [stopActiveSource]);

  const play = useCallback(
    (newDirection: PlaybackDirection, startAtTime?: number) => {
      const clip = activeClipRef.current;
      if (!clip) return;

      const ctx = getAudioContext();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      stopActiveSource();

      const chosenBuffer = newDirection === 'reverse' ? clip.reversedBuffer : clip.originalBuffer;
      const bufferDuration = chosenBuffer.duration;

      let offset = startAtTime !== undefined ? startAtTime : currentTime;
      // If at the end or beyond duration, restart from beginning
      if (offset >= bufferDuration - 0.05) {
        offset = 0;
      }

      const source = ctx.createBufferSource();
      source.buffer = chosenBuffer;
      source.playbackRate.value = playbackRateRef.current;
      source.loop = isLoopingRef.current;
      source.loopStart = 0;
      source.loopEnd = bufferDuration;

      source.connect(ctx.destination);
      currentSourceRef.current = source;

      startTimeRef.current = ctx.currentTime;
      startOffsetRef.current = offset;
      setDirection(newDirection);
      setStatus('playing');

      source.start(0, offset);

      source.onended = () => {
        // Check if ended naturally (and not looping)
        if (!isLoopingRef.current) {
          setStatus('stopped');
          setCurrentTime(0);
          if (animFrameRef.current) {
            cancelAnimationFrame(animFrameRef.current);
            animFrameRef.current = null;
          }
        }
      };

      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = requestAnimationFrame(updateProgress);
    },
    [currentTime, stopActiveSource, updateProgress]
  );

  const pause = useCallback(() => {
    stopActiveSource();
    setStatus('paused');
  }, [stopActiveSource]);

  const stop = useCallback(() => {
    stopActiveSource();
    setStatus('stopped');
    setCurrentTime(0);
  }, [stopActiveSource]);

  const seek = useCallback(
    (time: number) => {
      const dur = durationRef.current;
      const clampedTime = Math.max(0, Math.min(dur, time));
      setCurrentTime(clampedTime);

      if (status === 'playing') {
        play(directionRef.current, clampedTime);
      }
    },
    [status, play]
  );

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.playbackRate.value = rate;
      } catch {
        // ignore
      }
    }
  }, []);

  const toggleLoop = useCallback(() => {
    setIsLooping((prev) => {
      const next = !prev;
      if (currentSourceRef.current) {
        currentSourceRef.current.loop = next;
      }
      return next;
    });
  }, []);

  // Stop playback when active clip changes
  useEffect(() => {
    stop();
  }, [activeClip?.id, stop]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopActiveSource();
    };
  }, [stopActiveSource]);

  return {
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
  };
}
