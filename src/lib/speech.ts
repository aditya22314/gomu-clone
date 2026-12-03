import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

type SpeechOptions = {
  slow?: boolean;
  voice?: 'a' | 'b';
  onStart?: () => void;
  onDone?: () => void;
  onStopped?: () => void;
};

let voiceCache: Promise<Speech.Voice[]> | undefined;
let cancelCurrent: (() => void) | undefined;
let pendingStop = Promise.resolve();

function japaneseVoices() {
  voiceCache ??= Speech.getAvailableVoicesAsync().then(
    (voices) => voices.filter((voice) => voice.language?.toLowerCase().startsWith('ja')),
    () => [],
  );
  return voiceCache;
}

function stopNativeSpeech() {
  // Expo stops the entire queue. Wait for it before submitting the next utterance.
  pendingStop = pendingStop.then(() => Speech.stop()).catch(() => {});
}

export function speakJapanese(text: string, options: SpeechOptions = {}): () => void {
  cancelCurrent?.();
  let submitted = false;
  const finish = (completed: boolean, stopNative = false) => {
    if (cancelCurrent !== cancel) return;
    cancelCurrent = undefined;
    clearTimeout(fallback);
    if (stopNative && submitted) stopNativeSpeech();
    if (completed) options.onDone?.();
    else options.onStopped?.();
  };
  const cancel = () => finish(false, true);
  cancelCurrent = cancel;

  // Keep the scene moving if the speech engine never reports completion.
  const fallback = setTimeout(() => finish(true, true), 1500 + text.length * (options.slow ? 380 : 260));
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
        if (cancelCurrent === cancel) options.onStart?.();
      },
      onDone: () => finish(true),
      onError: () => finish(true),
      onStopped: () => finish(false),
    });
  })().catch(() => finish(true, true));

  return cancel;
}
