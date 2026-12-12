import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { FlatList, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, ListViewToken as ViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SceneArt from '../components/SceneArt';
import Subtitle from '../components/Subtitle';
import WordSheet from '../components/WordSheet';
import { CATEGORIES, Category, Clip, CLIPS } from '../data/clips';
import { LEVELS } from '../data/dictionary';
import { success } from '../lib/haptics';
import { recheckJapaneseVoice, speakJapanese, useVoiceStatus } from '../lib/speech';
import { useAppIsActive } from '../lib/useAppIsActive';
import { useStore } from '../lib/store';
import { C, LEVEL_COLOR } from '../lib/theme';

type Filter = 'mine' | 'all' | Category;
const SCENE_VIEWABILITY = { itemVisiblePercentThreshold: 60 };
// Below this card height (small phones, large text) the scene art shrinks and the gesture hint is hidden.
const COMPACT_HEIGHT = 560;

function openVoiceSettings() {
  const fallback = () => Linking.openSettings().catch(() => {});
  if (Platform.OS === 'android') Linking.sendIntent('com.android.settings.TTS_SETTINGS').catch(fallback);
  else void fallback();
}

// Shown when the phone can't speak Japanese: lines still play silently at reading pace.
function NoVoiceBanner() {
  const status = useVoiceStatus();
  if (status !== 'missing' || Platform.OS === 'web') return null;
  return (
    <View style={styles.voiceBanner} accessibilityRole="alert">
      <Text style={styles.voiceTitle}>No Japanese voice on this phone</Text>
      <Text style={styles.voiceText}>
        Scenes play silently for now. Install a Japanese voice in your text-to-speech settings, then tap Check again.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
        <Pressable style={styles.voiceBtn} accessibilityRole="button" onPress={openVoiceSettings}>
          <Text style={styles.voiceBtnText}>Open settings</Text>
        </Pressable>
        <Pressable style={styles.voiceBtn} accessibilityRole="button" onPress={recheckJapaneseVoice}>
          <Text style={styles.voiceBtnText}>Check again</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ClipCard({ clip, selected, visible, height }: { clip: Clip; selected: boolean; visible: boolean; height: number }) {
  const { state, saveWord, removeWord, addWatchSeconds, markClipWatched, updateProfile } = useStore();
  const p = state.profile;
  const [lineIdx, setLineIdx] = useState(0);
  const [playing, setPlaying] = useState(selected);
  const [finished, setFinished] = useState(false);
  const [word, setWord] = useState<{ surface: string; line: number } | null>(null);
  const [replay, setReplay] = useState(0);
  const [wasSelected, setWasSelected] = useState(selected);
  const watchRemainderMs = useRef(0);
  const playLine = selected && visible && playing && !word;

  if (selected !== wasSelected) {
    setWasSelected(selected);
    setLineIdx(0);
    setPlaying(selected);
    setFinished(false);
    if (!selected) setWord(null);
  }

  useEffect(() => {
    if (!playLine) return;
    const line = clip.lines[lineIdx];
    let nextLine: ReturnType<typeof setTimeout> | undefined;
    let speakingSince: number | undefined;
    let watchTimer: ReturnType<typeof setInterval> | undefined;

    const recordWatchTime = () => {
      if (speakingSince === undefined) return;
      const now = performance.now();
      const elapsed = now - speakingSince + watchRemainderMs.current;
      speakingSince = now;
      watchRemainderMs.current = elapsed % 1000;
      const seconds = Math.floor(elapsed / 1000);
      if (seconds > 0) addWatchSeconds(seconds);
    };
    const stopWatchTime = () => {
      clearInterval(watchTimer);
      recordWatchTime();
      speakingSince = undefined;
    };

    const cancel = speakJapanese(line.jp.replace(/ /g, ''), {
      slow: p.slowAudio,
      voice: line.voice,
      onStart: () => {
        if (speakingSince !== undefined) return;
        speakingSince = performance.now();
        watchTimer = setInterval(recordWatchTime, 5000);
      },
      onStopped: stopWatchTime,
      onDone: () => {
        stopWatchTime();
        nextLine = setTimeout(() => {
          if (lineIdx + 1 < clip.lines.length) setLineIdx(lineIdx + 1);
          else {
            setPlaying(false);
            setFinished(true);
            markClipWatched(clip.id);
          }
        }, 650);
      },
    });
    return () => {
      cancel();
      stopWatchTime();
      clearTimeout(nextLine);
    };
  }, [addWatchSeconds, clip, lineIdx, markClipWatched, p.slowAudio, playLine, replay]);

  const togglePlay = () => {
    if (finished) {
      setLineIdx(0);
      setFinished(false);
      setPlaying(true);
    } else setPlaying((x) => !x);
  };

  const replayLine = (i: number) => {
    setLineIdx(i);
    setFinished(false);
    setPlaying(true);
    setReplay((current) => current + 1);
  };

  const sel = word ? clip.lines[word.line] : undefined;
  const seen = state.watched.includes(clip.id);
  const shownLine = playing || finished ? lineIdx : -1;

  return (
    <View style={[styles.card, { height, backgroundColor: clip.color }]}>
      <View style={[styles.sceneArea, height < COMPACT_HEIGHT && { minHeight: 110 }]}>
        <SceneArt
          backdrop={clip.backdrop}
          cast={clip.cast}
          rain={clip.rain}
          speaker={playing || finished ? clip.lines[lineIdx].speaker : undefined}
          talking={playLine}
        />
        {(playing || finished) && (
          <Text style={styles.speaker}>{clip.lines[lineIdx].speaker}</Text>
        )}
        <View
          style={styles.dots}
          accessibilityRole="progressbar"
          accessibilityLabel="Scene progress"
          accessibilityValue={{ min: 0, max: clip.lines.length, now: shownLine + 1 }}
        >
          {clip.lines.map((l, i) => (
            <View key={`${l.speaker}:${l.jp}`} style={[styles.dot, i <= shownLine && styles.dotOn]} />
          ))}
        </View>
      </View>

      <View style={styles.meta}>
        <Text style={[styles.badge, { backgroundColor: LEVEL_COLOR[clip.level] }]}>{clip.level}</Text>
        <Text style={styles.badgeGhost}>{CATEGORIES.find((c) => c.key === clip.category)?.jp}</Text>
        <Text style={styles.title} numberOfLines={1}>{clip.title}</Text>
        {seen && (
          <View style={styles.seen}>
            <Ionicons name="checkmark-circle" size={14} color="#7CE0C3" />
            <Text style={styles.seenText}>Watched</Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.subs} contentContainerStyle={{ paddingBottom: 8 }}>
        {clip.lines.map((l, i) => (
          <Pressable key={i} onLongPress={() => replayLine(i)}>
            <Subtitle
              jp={l.jp}
              en={l.en}
              dark
              active={i === lineIdx && (playing || finished)}
              showFurigana={p.showFurigana}
              showRomaji={p.showRomaji}
              showEnglish={p.showEnglish}
              savedWords={state.cards}
              onTapWord={(s) => setWord({ surface: s, line: i })}
            />
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.controls}>
        <Pressable style={styles.ctrl} onPress={() => replayLine(Math.max(0, lineIdx - 1))} accessibilityRole="button" accessibilityLabel="Previous line">
          <Ionicons name="play-skip-back" size={20} color="#fff" />
        </Pressable>
        <Pressable style={[styles.ctrl, styles.ctrlMain]} onPress={togglePlay} accessibilityRole="button" accessibilityLabel={finished ? 'Replay scene' : playing ? 'Pause' : 'Play'}>
          <Ionicons name={finished ? 'refresh' : playing ? 'pause' : 'play'} size={28} color={C.ink} style={!playing && !finished ? { marginLeft: 3 } : undefined} />
        </Pressable>
        <Pressable style={styles.ctrl} onPress={() => replayLine(lineIdx)} accessibilityRole="button" accessibilityLabel="Repeat line">
          <Ionicons name="repeat" size={22} color="#fff" />
        </Pressable>
        <Pressable
          style={[styles.ctrl, p.slowAudio && styles.ctrlOn]}
          onPress={() => updateProfile({ slowAudio: !p.slowAudio })}
          accessibilityRole="button"
          accessibilityLabel="0.7× slow audio"
          accessibilityState={{ selected: p.slowAudio }}
        >
          <Text style={[styles.ctrlText, p.slowAudio && { color: C.ink }]}>0.7×</Text>
        </Pressable>
      </View>
      {height >= COMPACT_HEIGHT && (
        <Text style={styles.hint}>Tap a word to look it up · long-press a line to replay it · swipe up for the next scene</Text>
      )}

      <WordSheet
        word={word?.surface ?? null}
        saved={!!(word && state.cards[word.surface])}
        context={sel ? { jp: sel.jp, en: sel.en } : undefined}
        onSave={(entry) => {
          if (!word || !sel) return;
          success();
          saveWord(word.surface, clip.id, sel.jp, sel.en, entry);
        }}
        onRemove={() => word && removeWord(word.surface)}
        onClose={() => setWord(null)}
      />
    </View>
  );
}

export default function FeedScreen() {
  const { state } = useStore();
  const focused = useIsFocused();
  const appActive = useAppIsActive();
  const [{ feed, activeId }, setFeedState] = useState(() => ({
    feed: { filter: 'mine' as Filter, level: state.profile.level, watched: state.watched },
    activeId: undefined as string | undefined,
  }));
  const [height, setHeight] = useState(0);
  const visible = focused && appActive;

  if (feed.level !== state.profile.level) {
    setFeedState({ feed: { filter: feed.filter, level: state.profile.level, watched: state.watched }, activeId: undefined });
  }

  const clips = useMemo(() => {
    const myLevel = LEVELS.indexOf(feed.level);
    let list = CLIPS;
    if (feed.filter === 'mine') list = CLIPS.filter((c) => Math.abs(LEVELS.indexOf(c.level) - myLevel) <= 1);
    else if (feed.filter !== 'all') list = CLIPS.filter((c) => c.category === feed.filter);
    // put the learner's own level first, then nearest levels; unwatched first
    return [...list].sort((a, b) => {
      const da = Math.abs(LEVELS.indexOf(a.level) - myLevel);
      const db = Math.abs(LEVELS.indexOf(b.level) - myLevel);
      if (da !== db) return da - db;
      return Number(feed.watched.includes(a.id)) - Number(feed.watched.includes(b.id));
    });
    // only re-sort when the filter or level changes, not on every watch
  }, [feed]);

  const onViewable = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems.find((v) => v.isViewable);
    const id = (first?.item as Clip | undefined)?.id;
    setFeedState((current) => current.feed === feed && current.activeId !== id ? { feed, activeId: id } : current);
  }, [feed]);

  const renderItem = useCallback(
    ({ item }: { item: Clip }) => {
      const selected = item.id === activeId;
      return <ClipCard clip={item} selected={selected} visible={visible} height={height} />;
    },
    [activeId, height, visible],
  );

  const chips: { key: Filter; label: string }[] = [
    { key: 'mine', label: `My level (${state.profile.level})` },
    { key: 'all', label: 'All' },
    ...CATEGORIES.map((c) => ({ key: c.key as Filter, label: `${c.jp} ${c.label}` })),
  ];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {focused && <StatusBar style="light" />}
      <View style={styles.topBar}>
        <Text style={styles.logo}>mimi<Text style={{ color: C.accentOnDark }}>耳</Text></Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 12 }}>
          {chips.map((c) => (
            <Pressable
              key={c.key}
              onPress={() => {
                if (c.key === feed.filter) return;
                setFeedState({ feed: { filter: c.key, level: state.profile.level, watched: state.watched }, activeId: undefined });
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: feed.filter === c.key }}
              style={[styles.chip, feed.filter === c.key && styles.chipOn]}
            >
              <Text style={[styles.chipText, feed.filter === c.key && { color: C.ink }]}>{c.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <NoVoiceBanner />
      <View style={{ flex: 1 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {height > 0 && (
          <FlatList
            key={`${feed.filter}:${feed.level}`}
            data={clips}
            keyExtractor={(c) => c.id}
            renderItem={renderItem}
            pagingEnabled
            snapToInterval={height}
            decelerationRate="fast"
            showsVerticalScrollIndicator={false}
            onViewableItemsChanged={onViewable}
            viewabilityConfig={SCENE_VIEWABILITY}
            getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
            extraData={activeId}
            ListEmptyComponent={<Text style={{ color: '#fff', padding: 24 }}>No scenes match this filter yet.</Text>}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.feedBg },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 10 },
  logo: { color: '#fff', fontSize: 22, fontWeight: '800', flexShrink: 0 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
  chipOn: { backgroundColor: '#fff' },
  chipText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  card: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  sceneArea: { flex: 1, minHeight: 150, marginBottom: 10 },
  speaker: { position: 'absolute', top: 10, left: 10, color: '#fff', fontSize: 13, fontWeight: '800', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  badge: { color: '#fff', fontWeight: '800', fontSize: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  badgeGhost: { color: '#fff', fontSize: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  title: { color: '#fff', fontWeight: '700', fontSize: 16, flex: 1 },
  subs: { flexGrow: 0, maxHeight: '46%' },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 8 },
  ctrl: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  ctrlMain: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
  ctrlOn: { backgroundColor: '#fff' },
  ctrlText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  dots: { position: 'absolute', bottom: 8, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  dot: { width: 14, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotOn: { backgroundColor: '#fff' },
  seen: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  seenText: { color: '#7CE0C3', fontSize: 11, fontWeight: '700' },
  voiceBanner: { marginHorizontal: 12, marginBottom: 6, padding: 10, borderRadius: 12, backgroundColor: '#3A2A12' },
  voiceTitle: { color: '#FFD58A', fontWeight: '800', fontSize: 13 },
  voiceText: { color: '#fff', fontSize: 12, marginTop: 2 },
  voiceBtn: { backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  voiceBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  hint: { color: '#fff', backgroundColor: 'rgba(0,0,0,0.65)', fontSize: 11, textAlign: 'center', marginTop: 8, borderRadius: 6, overflow: 'hidden', padding: 4 },
});
