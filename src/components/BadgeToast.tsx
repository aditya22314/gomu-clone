import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { success } from '../lib/haptics';
import { ACHIEVEMENTS, useStore } from '../lib/store';
import { C } from '../lib/theme';

type QueuedBadge = [string, number];

// Pops up a small banner when a new badge is earned.
export default function BadgeToast() {
  const { state, loaded } = useStore();
  const achievements = state.achievements;
  const seen = useRef<typeof achievements | null>(null);
  const [queue, setQueue] = useState<QueuedBadge[]>([]);

  useEffect(() => {
    if (!loaded) return;
    const previous = seen.current;
    seen.current = achievements;
    // Badges already present when the app opened are not new.
    if (!previous) return;

    const fresh = Object.entries(achievements).filter(([id]) => !Object.hasOwn(previous, id) && ACHIEVEMENTS.some((item) => item.id === id));
    const changed = Object.entries(previous).some(([id, earnedAt]) => achievements[id] !== earnedAt);
    if (fresh.length || changed) {
      setQueue((pending) => [...pending.filter(([id, earnedAt]) => achievements[id] === earnedAt), ...fresh]);
    }
  }, [achievements, loaded]);

  const remove = useCallback((badge: QueuedBadge) => {
    setQueue((pending) => pending.filter((item) => item !== badge));
  }, []);

  const current = queue.find(([id, earnedAt]) => achievements[id] === earnedAt);
  const achievement = current && ACHIEVEMENTS.find((item) => item.id === current[0]);
  if (!current || !achievement) return null;

  return <BadgeBanner key={`${current[0]}-${current[1]}`} badge={current} achievement={achievement} onDismiss={remove} />;
}

function BadgeBanner({ badge, achievement, onDismiss }: {
  badge: QueuedBadge;
  achievement: (typeof ACHIEVEMENTS)[number];
  onDismiss: (badge: QueuedBadge) => void;
}) {
  const insets = useSafeAreaInsets();
  const [y] = useState(() => new Animated.Value(-140));
  const exiting = useRef(false);

  const dismiss = useCallback(() => {
    if (exiting.current) return;
    exiting.current = true;
    Animated.timing(y, { toValue: -140, duration: 220, useNativeDriver: true }).start(({ finished }) => {
      if (finished) onDismiss(badge);
    });
  }, [badge, onDismiss, y]);

  useEffect(() => {
    success();
    Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 7 }).start();
    const timer = setTimeout(dismiss, 3200);
    return () => {
      clearTimeout(timer);
      y.stopAnimation();
      exiting.current = false;
    };
  }, [dismiss, y]);

  return (
    <Animated.View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8, transform: [{ translateY: y }] }]}>
      <Pressable style={styles.toast} onPress={dismiss} accessibilityRole="alert" accessibilityLabel={`Badge earned: ${achievement.title}`}>
        <Text style={styles.emoji}>{achievement.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>Badge earned</Text>
          <Text style={styles.title}>{achievement.title}</Text>
          <Text style={styles.desc}>{achievement.desc}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 100, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.ink,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: 480,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  emoji: { fontSize: 34 },
  kicker: { color: C.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  title: { color: '#fff', fontSize: 16, fontWeight: '800' },
  desc: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
});
