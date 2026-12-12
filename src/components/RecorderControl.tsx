import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, Square, AlertCircle, Upload, Volume2, Sparkles } from 'lucide-react';
import { SoundClip, RecordingState } from '../types';
import {
  getAudioContext,
  reverseAudioBuffer,
  extractPeaks,
  audioBufferToWavBlob,
  formatTime,
} from '../utils/audio';

interface RecorderControlProps {
  onClipCreated: (clip: SoundClip) => void;
  isProcessing?: boolean;
}

export const RecorderControl: React.FC<RecorderControlProps> = ({
  onClipCreated,
  isProcessing: externalProcessing = false,
}) => {
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [elapsedTime, setElapsedTime] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inputLevel, setInputLevel] = useState<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const monitorAudioLevel = useCallback(() => {
    if (!analyserRef.current) return;
    const analyser = analyserRef.current;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(dataArray);

    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    const avg = sum / dataArray.length;
    // Normalize 0..1
    setInputLevel(Math.min(1, avg / 128));

    animFrameRef.current = requestAnimationFrame(monitorAudioLevel);
  }, []);

  const startRecording = async () => {
    setErrorMessage(null);
    try {
      const audioCtx = getAudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Connect to analyser for live VU meter
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;
      monitorAudioLevel();

      // Find supported mime type
      const mimeTypes = ['audio/webm', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
      let chosenMime = '';
      for (const m of mimeTypes) {
        if (MediaRecorder.isTypeSupported(m)) {
          chosenMime = m;
          break;
        }
      }

      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        setRecordingState('processing');
        try {
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const arrayBuffer = await blob.arrayBuffer();
          const decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer);

          const reversedBuffer = reverseAudioBuffer(audioCtx, decodedBuffer);
          const peaks = extractPeaks(decodedBuffer, 120);
          const reversedPeaks = extractPeaks(reversedBuffer, 120);

          const originalWav = audioBufferToWavBlob(decodedBuffer);
          const reversedWav = audioBufferToWavBlob(reversedBuffer);

          const now = new Date();
          const timestampStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

          const newClip: SoundClip = {
            id: `clip_${Date.now()}`,
            name: `Sound Recording (${timestampStr})`,
            createdAt: Date.now(),
            duration: decodedBuffer.duration,
            sampleRate: decodedBuffer.sampleRate,
            numberOfChannels: decodedBuffer.numberOfChannels,
            peaks,
            reversedPeaks,
            originalBuffer: decodedBuffer,
            reversedBuffer,
            originalBlob: originalWav,
            reversedBlob: reversedWav,
          };

          onClipCreated(newClip);
          setRecordingState('idle');
          setElapsedTime(0);
        } catch (err) {
          console.error('Failed to decode recorded audio:', err);
          setErrorMessage('Could not process the audio recording. Please try again.');
          setRecordingState('idle');
        }
      };

      recorder.start(100); // chunk every 100ms
      setRecordingState('recording');
      setElapsedTime(0);

      const startTime = Date.now();
      timerIntervalRef.current = window.setInterval(() => {
        setElapsedTime((Date.now() - startTime) / 1000);
      }, 50);
    } catch (err: unknown) {
      console.error('Error accessing microphone:', err);
      let msg = 'Could not access your microphone. Please check permissions.';
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          msg = 'Microphone permission was denied. Please allow microphone access in your browser.';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          msg = 'No microphone device was detected on your system.';
        }
      }
      setErrorMessage(msg);
      setRecordingState('idle');
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setInputLevel(0);
  };

  const cancelRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.ondataavailable = null;
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    setRecordingState('idle');
    setElapsedTime(0);
    setInputLevel(0);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRecordingState('processing');
    setErrorMessage(null);

    try {
      const audioCtx = getAudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const arrayBuffer = await file.arrayBuffer();
      const decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer);

      const reversedBuffer = reverseAudioBuffer(audioCtx, decodedBuffer);
      const peaks = extractPeaks(decodedBuffer, 120);
      const reversedPeaks = extractPeaks(reversedBuffer, 120);

      const originalWav = audioBufferToWavBlob(decodedBuffer);
      const reversedWav = audioBufferToWavBlob(reversedBuffer);

      const cleanName = file.name.replace(/\.[^/.]+$/, '');

      const newClip: SoundClip = {
        id: `file_${Date.now()}`,
        name: cleanName,
        createdAt: Date.now(),
        duration: decodedBuffer.duration,
        sampleRate: decodedBuffer.sampleRate,
        numberOfChannels: decodedBuffer.numberOfChannels,
        peaks,
        reversedPeaks,
        originalBuffer: decodedBuffer,
        reversedBuffer,
        originalBlob: originalWav,
        reversedBlob: reversedWav,
      };

      onClipCreated(newClip);
      setRecordingState('idle');
    } catch (err) {
      console.error('Failed to decode uploaded audio:', err);
      setErrorMessage('Failed to decode this audio file. Please try a standard MP3 or WAV file.');
      setRecordingState('idle');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const isRecording = recordingState === 'recording';
  const isBusy = recordingState === 'processing' || externalProcessing;

  return (
    <div className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center relative overflow-hidden shadow-xl">
      {/* Background ambient glow when recording */}
      {isRecording && (
        <div className="absolute inset-0 bg-rose-500/10 pointer-events-none transition-opacity animate-pulse" />
      )}

      {/* Main Record Action Area */}
      <div className="relative z-10 flex flex-col items-center text-center">
        {/* Giant tactile circular button */}
        <div className="relative mb-6">
          {/* Dynamic pulse rings during recording */}
          {isRecording && (
            <>
              <div
                className="absolute -inset-4 rounded-full bg-rose-500/20 animate-ping opacity-75"
                style={{ animationDuration: '1.8s' }}
              />
              <div
                className="absolute -inset-2 rounded-full bg-rose-500/40"
                style={{
                  transform: `scale(${1 + inputLevel * 0.4})`,
                  transition: 'transform 75ms ease-out',
                }}
              />
            </>
          )}

          <button
            id="record-toggle-button"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isBusy}
            className={`relative flex items-center justify-center w-24 h-24 sm:w-28 sm:h-28 rounded-full font-semibold transition-all duration-200 cursor-pointer shadow-2xl focus:outline-none focus:ring-4 ${
              isRecording
                ? 'bg-rose-600 hover:bg-rose-500 text-white focus:ring-rose-500/50 scale-105'
                : 'bg-neutral-800 hover:bg-neutral-700 text-rose-500 hover:text-rose-400 border-2 border-neutral-700 hover:border-rose-500/60 focus:ring-rose-500/30 active:scale-95'
            } ${isBusy ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={isRecording ? 'Click to stop recording' : 'Click to start recording microphone'}
          >
            {isRecording ? (
              <Square className="w-9 h-9 fill-current text-white" />
            ) : (
              <Mic className="w-10 h-10 transition-transform group-hover:scale-110" />
            )}
          </button>
        </div>

        {/* State Label & Timer */}
        <div className="mb-4">
          {isRecording ? (
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                <span className="text-sm font-semibold tracking-wide text-rose-400 uppercase">
                  Recording In Progress
                </span>
              </div>
              <div className="font-mono text-3xl sm:text-4xl font-bold tracking-wider text-neutral-100">
                {formatTime(elapsedTime)}
              </div>
              <p className="text-xs text-neutral-400 mt-1">Speak clearly into your microphone</p>
            </div>
          ) : isBusy ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium text-amber-400">Reversing audio samples...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <h2 className="text-lg font-bold text-neutral-100">
                Click the Microphone to Record
              </h2>
              <p className="text-sm text-neutral-400 max-w-md">
                Record any word, sentence, or noise — we will instantly flip the sound waveform so you can hear it backwards!
              </p>
            </div>
          )}
        </div>

        {/* Live Audio Level Meter during recording */}
        {isRecording && (
          <div className="w-64 max-w-full flex flex-col items-center gap-1.5 mb-5">
            <div className="w-full flex items-center justify-between text-[11px] text-neutral-400 font-mono">
              <span className="flex items-center gap-1">
                <Volume2 className="w-3 h-3 text-neutral-500" /> Input Level
              </span>
              <span>{Math.round(inputLevel * 100)}%</span>
            </div>
            <div className="w-full h-2.5 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800 p-0.5">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: `${Math.max(4, inputLevel * 100)}%`,
                  backgroundColor: inputLevel > 0.85 ? '#ef4444' : inputLevel > 0.5 ? '#f59e0b' : '#10b981',
                }}
              />
            </div>
          </div>
        )}

        {/* Control Action Buttons (Stop / Cancel) during recording */}
        {isRecording && (
          <div className="flex items-center gap-3">
            <button
              id="stop-recording-btn"
              onClick={stopRecording}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold rounded-xl transition-all shadow-lg flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              Done & Reverse
            </button>
            <button
              id="cancel-recording-btn"
              onClick={cancelRecording}
              className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-sm font-medium rounded-xl transition-all border border-neutral-700 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Secondary option: Upload audio file */}
        {!isRecording && !isBusy && (
          <div className="mt-4 pt-4 border-t border-neutral-800/80 w-full flex flex-wrap items-center justify-center gap-4 text-xs text-neutral-400">
            <span>Or reverse an existing file:</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileUpload}
              className="hidden"
              id="audio-file-upload-input"
            />
            <label
              htmlFor="audio-file-upload-input"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded-lg cursor-pointer border border-neutral-700 transition-colors font-medium"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Audio File
            </label>
          </div>
        )}
      </div>

      {/* Error alert if mic fails */}
      {errorMessage && (
        <div className="mt-4 p-3.5 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-200 text-sm flex items-start gap-2.5 max-w-lg">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">{errorMessage}</p>
            <p className="text-xs text-rose-300/80 mt-1">
              Tip: You can also use the sample sound presets below or upload an audio file to test backwards playback immediately.
            </p>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-200 text-xs font-semibold underline ml-2"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};
