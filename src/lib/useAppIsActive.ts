import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

function getSnapshot() {
  return AppState.currentState === 'active' || AppState.currentState === null;
}

export function useAppIsActive() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
