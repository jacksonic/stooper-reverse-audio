/**
 * Web Audio API utilities for recording, reversing, analyzing, and exporting audio.
 */

let globalAudioCtx: AudioContext | null = null;

export function getAudioContext(): AudioContext {
  if (!globalAudioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    globalAudioCtx = new AudioContextClass();
  }
  if (globalAudioCtx.state === 'suspended') {
    globalAudioCtx.resume();
  }
  return globalAudioCtx;
}

/**
 * Creates an in-memory reversed AudioBuffer from a source buffer.
 */
export function reverseAudioBuffer(ctx: AudioContext, source: AudioBuffer): AudioBuffer {
  const numberOfChannels = source.numberOfChannels;
  const length = source.length;
  const sampleRate = source.sampleRate;
  
  const reversedBuffer = ctx.createBuffer(numberOfChannels, length, sampleRate);
  
  for (let channel = 0; channel < numberOfChannels; channel++) {
    const srcData = source.getChannelData(channel);
    const destData = reversedBuffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      destData[i] = srcData[length - 1 - i];
    }
  }
  
  return reversedBuffer;
}

/**
 * Extracts downsampled peak data (0.0 to 1.0) for visual waveform rendering.
 */
export function extractPeaks(buffer: AudioBuffer, points = 120): number[] {
  const channelData = buffer.getChannelData(0);
  const totalSamples = channelData.length;
  if (totalSamples === 0) return new Array(points).fill(0.05);

  const blockSize = Math.floor(totalSamples / points);
  const peaks: number[] = [];

  for (let i = 0; i < points; i++) {
    const start = i * blockSize;
    const end = Math.min(start + blockSize, totalSamples);
    let max = 0;
    for (let j = start; j < end; j++) {
      const val = Math.abs(channelData[j]);
      if (val > max) max = val;
    }
    // ensure a small visible minimum height
    peaks.push(Math.max(0.05, Math.min(1.0, max)));
  }

  return peaks;
}

/**
 * Converts an AudioBuffer to a standard 16-bit PCM WAV Blob.
 */
export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  
  const numSamples = buffer.length * numChannels;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataByteCount = numSamples * bytesPerSample;
  
  const bufferLength = 44 + dataByteCount;
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);
  
  function writeString(offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }
  
  /* RIFF identifier */
  writeString(0, 'RIFF');
  /* file length */
  view.setUint32(4, 36 + dataByteCount, true);
  /* RIFF type */
  writeString(8, 'WAVE');
  /* format chunk identifier */
  writeString(12, 'fmt ');
  /* format chunk length */
  view.setUint32(16, 16, true);
  /* sample format (raw) */
  view.setUint16(20, format, true);
  /* channel count */
  view.setUint16(22, numChannels, true);
  /* sample rate */
  view.setUint32(24, sampleRate, true);
  /* byte rate (sample rate * block align) */
  view.setUint32(28, byteRate, true);
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, blockAlign, true);
  /* bits per sample */
  view.setUint16(34, bitDepth, true);
  /* data chunk identifier */
  writeString(36, 'data');
  /* data chunk length */
  view.setUint32(40, dataByteCount, true);
  
  // Write interleaved PCM samples
  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      // Convert to 16-bit signed integer
      const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }
  
  return new Blob([view], { type: 'audio/wav' });
}

/**
 * Generates an engaging synthetic demo sound clip for immediate testing.
 * Preset 1: Melodic arpeggio chime that sounds magical in reverse.
 * Preset 2: Acoustic guitar-style chord progression with percussive plucks.
 */
export function createSyntheticDemoClip(
  ctx: AudioContext,
  type: 'melodic-chime' | 'countdown-tones'
): { buffer: AudioBuffer; reversedBuffer: AudioBuffer } {
  const sampleRate = ctx.sampleRate;
  const duration = type === 'melodic-chime' ? 3.5 : 3.0;
  const numFrames = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(2, numFrames, sampleRate);
  
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  if (type === 'melodic-chime') {
    // Frequencies: C4 (261.63), E4 (329.63), G4 (392.00), B4 (493.88), D5 (587.33), G5 (783.99)
    const notes = [261.63, 329.63, 392.00, 493.88, 587.33, 783.99];
    const noteDuration = 0.45;
    
    for (let n = 0; n < notes.length; n++) {
      const freq = notes[n];
      const startSample = Math.floor(n * noteDuration * sampleRate);
      const noteSamples = Math.floor((duration - n * noteDuration) * sampleRate);
      
      for (let i = 0; i < noteSamples; i++) {
        const globalIdx = startSample + i;
        if (globalIdx >= numFrames) break;
        const t = i / sampleRate;
        // Bell envelope: sharp attack, exponential decay
        const env = Math.exp(-3.5 * t);
        // Fundamental + harmonics
        const val = (
          0.6 * Math.sin(2 * Math.PI * freq * t) +
          0.3 * Math.sin(2 * Math.PI * (freq * 2) * t) +
          0.15 * Math.sin(2 * Math.PI * (freq * 3.01) * t) +
          0.05 * Math.sin(2 * Math.PI * (freq * 4.98) * t)
        ) * env;
        
        // Slight stereo panning across notes
        const pan = (n / (notes.length - 1)) * 0.8 - 0.4;
        const leftGain = 0.5 * (1 - pan);
        const rightGain = 0.5 * (1 + pan);
        
        left[globalIdx] += val * leftGain * 0.4;
        right[globalIdx] += val * rightGain * 0.4;
      }
    }
  } else {
    // 3, 2, 1 countdown beeps + energetic blast
    const beeps = [440, 554.37, 659.25, 880];
    const timings = [0.0, 0.7, 1.4, 2.1];
    
    for (let b = 0; b < beeps.length; b++) {
      const freq = beeps[b];
      const startSample = Math.floor(timings[b] * sampleRate);
      const isLast = b === beeps.length - 1;
      const beepLen = isLast ? 0.8 : 0.4;
      const beepSamples = Math.floor(beepLen * sampleRate);
      
      for (let i = 0; i < beepSamples; i++) {
        const globalIdx = startSample + i;
        if (globalIdx >= numFrames) break;
        const t = i / sampleRate;
        const env = isLast 
          ? Math.sin(Math.min(1, t / 0.05) * Math.PI * 0.5) * Math.exp(-2.5 * t)
          : Math.exp(-6 * t);
        const val = (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(2 * Math.PI * freq * 2 * t)) * env;
        left[globalIdx] += val * 0.45;
        right[globalIdx] += val * 0.45;
      }
    }
  }

  // Normalize to prevent clipping
  let maxAmp = 0;
  for (let i = 0; i < numFrames; i++) {
    maxAmp = Math.max(maxAmp, Math.abs(left[i]), Math.abs(right[i]));
  }
  if (maxAmp > 0.95) {
    const scale = 0.95 / maxAmp;
    for (let i = 0; i < numFrames; i++) {
      left[i] *= scale;
      right[i] *= scale;
    }
  }

  const reversedBuffer = reverseAudioBuffer(ctx, buffer);
  return { buffer, reversedBuffer };
}

/**
 * Format seconds to MM:SS.cc
 */
export function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${tenths}`;
}
