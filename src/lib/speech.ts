import * as Speech from 'expo-speech';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

type SpeechOptions = {
  slow?: boolean;
  voice?: 'a' | 'b';
  onStart?: () => void;
  onDone?: () => void;
  onStopped?: () => void;
};

// 'missing' means this device can't speak Japanese right now (no Japanese voice, or the engine failed).
// Lines then play silently at reading pace so scenes, watch time and streaks still work.
export type VoiceStatus = 'unknown' | 'available' | 'missing';

let voiceCache: Promise<Speech.Voice[]> | undefined;
let cancelCurrent: (() => void) | undefined;
let pendingStop = Promise.resolve();
let status: VoiceStatus = 'unknown';
const listeners = new Set<() => void>();

// How long the engine may take to start speaking before the line plays silently instead.
const START_TIMEOUT_MS = 4000;

function setStatus(next: VoiceStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => listener());
}

export function useVoiceStatus(): VoiceStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
    () => status,
  );
}

// Forget a missing voice, for example after the user installed one in system settings.
export function recheckJapaneseVoice() {
  voiceCache = undefined;
  setStatus('unknown');
  void japaneseVoices();
}

function japaneseVoices() {
  voiceCache ??= Speech.getAvailableVoicesAsync().then(
    (voices) => {
      const ja = voices.filter((voice) => voice.language?.toLowerCase().replace('_', '-').startsWith('ja'));
      // Some engines list no voices until they warm up, so an empty list is only a hint until a line fails.
      if (ja.length) setStatus('available');
      return ja;
    },
    () => [],
  );
  return voiceCache;
}

function stopNativeSpeech() {
  // Expo stops the entire queue. Wait for it before submitting the next utterance.
  pendingStop = pendingStop.then(() => Speech.stop()).catch(() => {});
}

// Roughly how long a line takes to say or read, in ms.
export function lineDurationMs(text: string, slow = false) {
  return 1200 + text.length * (slow ? 320 : 230);
}

export function speakJapanese(text: string, options: SpeechOptions = {}): () => void {
  cancelCurrent?.();
  let submitted = false;
  let started = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finish = (completed: boolean, stopNative = false) => {
    if (cancelCurrent !== cancel) return;
    cancelCurrent = undefined;
    clearTimeout(timer);
    if (stopNative && submitted) stopNativeSpeech();
    if (completed) options.onDone?.();
    else options.onStopped?.();
  };
  const cancel = () => finish(false, true);
  cancelCurrent = cancel;

  // Play the line without sound, at reading pace.
  const silent = () => {
    if (cancelCurrent !== cancel) return;
    clearTimeout(timer);
    if (submitted) stopNativeSpeech();
    submitted = false;
    if (!started) {
      started = true;
      options.onStart?.();
    }
    timer = setTimeout(() => finish(true), lineDurationMs(text, options.slow));
  };
  const fail = () => {
    if (cancelCurrent !== cancel) return;
    // A phone that lists a Japanese voice only had a slow or failed line: play it silently without flagging the voice.
    if (!started && status !== 'available') setStatus('missing');
    if (started) finish(true);
    else silent();
  };

  if (status === 'missing') {
    silent();
    return cancel;
  }

  // If the engine never starts, fall back to silent play and remember that speech is unavailable.
  timer = setTimeout(fail, START_TIMEOUT_MS);
  void (async () => {
    // Some browsers never resolve voice discovery. Let the engine choose by language on web.
    const voices = Platform.OS === 'web' ? [] : await japaneseVoices();
    await pendingStop;
    if (cancelCurrent !== cancel) return;
    const pick = voices.length > 1 && options.voice === 'b' ? voices[1] : voices[0];
    submitted = true;
    Speech.speak(text, {
      language: 'ja-JP',
      voice: pick?.identifier,
      rate: options.slow ? 0.7 : 0.95,
      pitch: options.voice === 'b' ? 1.15 : 0.95,
      onStart: () => {
        if (cancelCurrent !== cancel || started) return;
        started = true;
        setStatus('available');
        options.onStart?.();
        // Keep the scene moving if the engine never reports completion, with room for slow voices.
        clearTimeout(timer);
        timer = setTimeout(() => finish(true, true), lineDurationMs(text, options.slow) * 2 + 3000);
      },
      onDone: () => finish(true),
      onError: fail,
      onStopped: () => finish(false),
    });
  })().catch(fail);

  return cancel;
}
