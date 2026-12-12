export type RecordingState = 'idle' | 'recording' | 'processing';

export type PlaybackDirection = 'forward' | 'reverse';

export type PlaybackStatus = 'stopped' | 'playing' | 'paused';

export interface SoundClip {
  id: string;
  name: string;
  createdAt: number;
  duration: number; // in seconds
  sampleRate: number;
  numberOfChannels: number;
  peaks: number[]; // normalized 0..1 for visual waveform
  reversedPeaks: number[];
  originalBuffer: AudioBuffer;
  reversedBuffer: AudioBuffer;
  originalBlob?: Blob;
  reversedBlob?: Blob;
  isPreset?: boolean;
}

export interface AudioPlaybackState {
  clipId: string | null;
  status: PlaybackStatus;
  direction: PlaybackDirection;
  currentTime: number;
  duration: number;
  playbackRate: number;
  isLooping: boolean;
}
