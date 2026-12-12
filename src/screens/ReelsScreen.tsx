import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  ListViewToken as ViewToken,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import YoutubePlayer, { type YoutubeIframeRef } from '../components/YouTubeView';
import WordSheet from '../components/WordSheet';
import { hasKanji } from '../data/dictionary';
import { resolveLookup } from '../lib/lookupInput';
import { Show, SHOWS, ShowWord, showById } from '../data/officialClips';
import { parseYouTubeId, Reel, ReelLine, ReelToken, REELS, reelLineAt } from '../data/reels';
import { toRomaji } from '../lib/romaji';
import { useStore } from '../lib/store';
import { C, LEVEL_COLOR } from '../lib/theme';
import { useAppIsActive } from '../lib/useAppIsActive';

type Tapped = {
  surface: string;
  hint?: { reading?: string; base?: string; pos?: string; meaning?: string; level?: ShowWord['lv'] };
  context: { jp: string; en: string };
};

const REEL_VIEWABILITY = { itemVisiblePercentThreshold: 60 };
const MIN_PLAYER_SIZE = 200;
const PLAYER_LOAD_TIMEOUT = 15000;
const CAPTION_POLL_MS = 250;
// Wide enough for tablets, while phones keep a full-width player.
const MAX_CARD_WIDTH = 720;



function lineText(l: ReelLine) {
  return l.tokens.map((t) => t.s).join(' ');
}

function ReelSubtitle({
  line,
  saved,
  showFurigana,
  showRomaji,
  showEnglish,
  onTap,
}: {
  line: ReelLine;
  saved: Record<string, unknown>;
  showFurigana: boolean;
  showRomaji: boolean;
  showEnglish: boolean;
  onTap: (t: ReelToken) => void;
}) {
  return (
    <View>
      <View style={styles.subRow}>
        {line.tokens.map((t, i) => {
          const word = !!t.p && !/symbol|記号/.test(t.p);
          if (!word)
            return (
              <Text key={i} style={styles.subJp}>
                {t.s}
              </Text>
            );
          return (
            <Pressable key={i} onPress={() => onTap(t)} style={styles.subToken} accessibilityRole="button" accessibilityLabel={t.s}>
              {showFurigana && <Text style={styles.subFuri}>{hasKanji(t.s) && t.r ? t.r : ' '}</Text>}
              <Text style={[styles.subJp, styles.tappable, saved[t.s] ? { color: '#FFB199' } : null]}>{t.s}</Text>
            </Pressable>
          );
        })}
      </View>
      {showRomaji && line.tokens.every((t) => t.r || !hasKanji(t.s)) && <Text style={styles.subRomaji}>{line.tokens.map((t) => toRomaji(t.r ?? t.s, t.p === 'particle' || t.p === '助詞')).join(' ')}</Text>}
      {showEnglish && line.en && <Text style={styles.subEn}>{line.en}</Text>}
    </View>
  );
}

function LookupBox({ onLookup }: { onLookup: (word: string) => void }) {
  const [q, setQ] = useState('');
  const [error, setError] = useState(false);
  const go = () => {
    if (!q.trim()) return;
    const word = resolveLookup(q);
    setError(!word);
    if (word) onLookup(word);
  };
  return (
    <View style={styles.lookup}>
      <Text style={styles.lookupLabel}>Heard a word? Look it up and save it with this video.</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          id="reel-lookup"
          value={q}
          onChangeText={(t) => {
            setQ(t);
            setError(false);
          }}
          onSubmitEditing={go}
          placeholder="例: 大丈夫, たべる, arigatou"
          placeholderTextColor="rgba(255,255,255,0.45)"
          style={styles.input}
          autoCapitalize="none"
          returnKeyType="search"
        />
        <Pressable style={styles.lookupBtn} onPress={go} accessibilityRole="button" accessibilityLabel="Look up word">
          <Text style={{ color: '#fff', fontWeight: '800' }}>Look up</Text>
        </Pressable>
      </View>
      {error && <Text style={styles.lookupError}>Type a Japanese word, or its romaji like “arigatou”.</Text>}
    </View>
  );
}

function ShowWords({ showId, saved, onTap }: { showId?: string; saved: Record<string, unknown>; onTap: (w: ShowWord) => void }) {
  const show = showById(showId);
  if (!show) return null;
  return (
    <View style={styles.words}>
      <Text style={styles.wordsLabel}>Vocabulary for {show.name}</Text>
      <View style={styles.wordsRow}>
        {show.words.map((w) => (
          <Pressable
            key={w.w}
            onPress={() => onTap(w)}
            style={[styles.wordChip, saved[w.w] ? styles.wordChipSaved : null]}
            accessibilityRole="button"
            accessibilityLabel={`${w.w}, ${w.en}`}
          >
            <Text style={styles.wordJp}>{w.w}</Text>
            <Text style={styles.wordEn} numberOfLines={1}>
              {w.en}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// The browser version can't embed YouTube, so it shows the clip's show and title (and the
// YouTube thumbnail where images from YouTube are allowed) with a link to watch it there.
function Thumb({ videoId, show, title, height, onPress }: { videoId: string; show?: Show; title: string; height: number; onPress: () => void }) {
  const label = `Watch on YouTube: ${title}`;
  return (
    <Pressable style={[styles.webPlayer, { height, backgroundColor: show?.color ?? '#000' }]} onPress={onPress} accessibilityRole="link" accessibilityLabel={label}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={StyleSheet.absoluteFill}>
        <Image source={{ uri: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.thumbShade} />
      </View>
      <View style={styles.playDot} aria-hidden>
        <Ionicons name="play" size={22} color="#fff" style={{ marginLeft: 3 }} />
      </View>
      <Text style={styles.thumbLabel}>{label}</Text>
    </Pressable>
  );
}

function ReelPlayer({ reel, width, height, lookupOpen, setLine, openOnYouTube, onNext }: {
  reel: Reel;
  width: number;
  height: number;
  lookupOpen: boolean;
  setLine: (line?: ReelLine) => void;
  openOnYouTube: () => void;
  onNext?: () => void;
}) {
  const { addWatchSeconds } = useStore();
  const player = useRef<YoutubeIframeRef>(null);
  const lookupPausePending = useRef(false);
  const [playRequested, setPlayRequested] = useState(false);
  const [playerState, setPlayerState] = useState('unstarted');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playbackInterrupted, setPlaybackInterrupted] = useState(false);
  const lines = reel.lines;
  const suspended = lookupOpen && playbackInterrupted;
  const playing = ready && !failed && !lookupOpen && playerState === 'playing';

  const fail = useCallback(() => {
    lookupPausePending.current = false;
    setFailed(true);
    setReady(false);
    setPlayRequested(false);
    setPlayerState('unstarted');
    setLine(undefined);
  }, [setLine]);

  useEffect(() => {
    if (ready || failed || suspended) return;
    const timer = setTimeout(fail, PLAYER_LOAD_TIMEOUT);
    return () => clearTimeout(timer);
  }, [ready, failed, suspended, fail]);

  useLayoutEffect(() => {
    if (lookupOpen && playRequested) lookupPausePending.current = true;
  }, [lookupOpen, playRequested]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => addWatchSeconds(5), 5000);
    return () => clearInterval(timer);
  }, [playing, addWatchSeconds]);

  useEffect(() => {
    if (!playing || !lines?.length) return;
    let cancelled = false;
    let inFlight = false;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const time = await player.current?.getCurrentTime();
        if (!cancelled && typeof time === 'number') setLine(reelLineAt(lines, time));
      } catch {
        // The player may have been removed while answering.
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const timer = setInterval(() => { void poll(); }, CAPTION_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [lines, playing, setLine]);

  useEffect(() => () => setLine(undefined), [setLine]);

  const onChangeState = (state: string) => {
    if (state === 'playing' && lookupOpen && !playRequested) {
      // Native Play can arrive after a lookup opens, before React has requested playback.
      // Remove that player while the sheet is open because there is no new Pause prop to send.
      setReady(false);
      setPlayerState('unstarted');
      setPlaybackInterrupted(true);
      return;
    }
    setPlayerState(state);
    if (state === 'playing' && !lookupOpen) {
      lookupPausePending.current = false;
      setPlayRequested(true);
    } else if (state === 'paused') {
      if (!lookupPausePending.current) setPlayRequested(false);
      lookupPausePending.current = false;
    } else if (state === 'ended') {
      lookupPausePending.current = false;
      setPlayRequested(false);
      setLine(undefined);
    }
  };

  if (suspended) return <View style={[styles.playerWrap, { height, width }]} />;

  if (failed) {
    return (
      <View style={[styles.webPlayer, { height }]}>
        <Text style={styles.failTitle}>This clip couldn’t play</Text>
        <Text style={styles.webPlayerText}>Check your connection, or open the clip on YouTube if embedding is unavailable.</Text>
        <View style={styles.failActions}>
          <Pressable accessibilityRole="button" style={styles.failBtn} onPress={() => setFailed(false)}>
            <Text style={styles.failBtnText}>Retry</Text>
          </Pressable>
          <Pressable accessibilityRole="link" style={styles.failBtn} onPress={openOnYouTube}>
            <Text style={styles.failBtnText}>Open on YouTube</Text>
          </Pressable>
          {onNext && (
            <Pressable accessibilityRole="button" style={styles.failBtn} onPress={onNext}>
              <Text style={styles.failBtnText}>Next clip</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.playerWrap}>
      <YoutubePlayer
        ref={player}
        height={height}
        width={width}
        videoId={reel.videoId}
        play={playRequested && !lookupOpen}
        onReady={() => {
          setPlaybackInterrupted(false);
          setReady(true);
        }}
        onError={fail}
        onChangeState={onChangeState}
        webViewProps={{ onError: fail }}
        initialPlayerParams={{
          cc_lang_pref: 'ja',
          showClosedCaptions: !lines?.length,
          start: reel.start,
          end: reel.end,
          rel: false,
        }}
      />
    </View>
  );
}

function ReelCard({ reel, active, height, onRemove, onNext }: { reel: Reel; active: boolean; height: number; onRemove?: () => void; onNext?: () => void }) {
  const { state, saveWord, removeWord } = useStore();
  const { width } = useWindowDimensions();
  const p = state.profile;
  const [line, setLine] = useState<ReelLine>();
  const [tapped, setTapped] = useState<Tapped | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  useEffect(() => {
    if (!confirmRemove) return;
    const timer = setTimeout(() => setConfirmRemove(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmRemove]);
  const show = showById(reel.show);
  const openOnYouTube = () => {
    void Linking.openURL(`https://www.youtube.com/watch?v=${reel.videoId}`).catch(() => {});
  };
  const playerW = Math.min(width - 24, MAX_CARD_WIDTH);
  const externalPlayer = Platform.OS === 'web' || playerW < MIN_PLAYER_SIZE;
  const aspectHeight = Math.round((playerW * 9) / 16);
  const playerH = externalPlayer ? aspectHeight : Math.max(MIN_PLAYER_SIZE, aspectHeight);
  const context = (l?: ReelLine) => ({ jp: l ? lineText(l) : reel.title, en: l?.en || `From “${reel.title}” · ${reel.channel} on YouTube` });
  const captionHint = externalPlayer
    ? 'Use CC on YouTube to see available captions.'
    : reel.lines?.length
      ? 'Play the clip to follow its tappable subtitles.'
      : 'Use CC in the player to see available YouTube captions. You can look up words below.';

  return (
    <View style={[styles.card, { height, width: Math.min(width, MAX_CARD_WIDTH + 24), alignSelf: 'center' }]}>
      {externalPlayer ? (
        <Thumb videoId={reel.videoId} show={show} title={reel.title} height={playerH} onPress={openOnYouTube} />
      ) : active ? (
        <ReelPlayer reel={reel} width={playerW} height={playerH} lookupOpen={!!tapped} setLine={setLine} openOnYouTube={openOnYouTube} onNext={onNext} />
      ) : (
        <View style={[styles.playerWrap, { height: playerH, width: playerW }]} />
      )}

      <View style={styles.metaRow}>
        <Text style={[styles.badge, { backgroundColor: LEVEL_COLOR[reel.level] }]}>{reel.level === 'Other' ? 'Your video' : reel.level}</Text>
        <View style={{ flex: 1 }}>
          {show && (
            <Text style={[styles.showTag, { color: show.color }]}>
              {show.name} · {show.jp}
            </Text>
          )}
          <Text style={styles.title} numberOfLines={2}>
            {reel.title}
          </Text>
          <Pressable accessibilityRole="link" onPress={openOnYouTube}>
            <Text style={styles.channel}>▶ {show ? `Official clip from ${reel.channel}` : reel.channel} · YouTube</Text>
          </Pressable>
        </View>
        {onRemove && (
          <Pressable
            onPress={() => (confirmRemove ? onRemove() : setConfirmRemove(true))}
            style={[styles.removeBtn, confirmRemove && styles.removeConfirm]}
            accessibilityRole="button"
            accessibilityLabel={confirmRemove ? 'Tap again to remove this video' : 'Remove video'}
          >
            <Text style={{ color: '#fff', fontWeight: '800' }}>{confirmRemove ? 'Remove?' : '✕'}</Text>
          </Pressable>
        )}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
        {line ? (
          <View style={styles.subBox}>
            <ReelSubtitle
              line={line}
              saved={state.cards}
              showFurigana={p.showFurigana}
              showRomaji={p.showRomaji}
              showEnglish={p.showEnglish}
              onTap={(t) => setTapped({ surface: t.s, hint: { reading: t.r, base: t.b, pos: t.p }, context: context(line) })}
            />
          </View>
        ) : (
          <Text style={styles.hint}>{captionHint}</Text>
        )}
        <ShowWords
          showId={reel.show}
          saved={state.cards}
          onTap={(w) =>
            setTapped({
              surface: w.w,
              hint: { reading: w.r, meaning: w.en, level: w.lv },
              context: { jp: w.w, en: `${w.en} · from “${reel.title}”, ${show?.name ?? ''}` },
            })
          }
        />
        <LookupBox onLookup={(w) => setTapped({ surface: w, context: context(line) })} />
      </ScrollView>

      <WordSheet
        word={tapped?.surface ?? null}
        hint={tapped?.hint}
        saved={!!(tapped && state.cards[tapped.surface])}
        isSaved={(surface) => Object.hasOwn(state.cards, surface)}
        context={tapped?.context}
        onSave={(entry) => tapped && saveWord(entry.surface, `yt:${reel.videoId}`, tapped.context.jp, tapped.context.en, entry)}
        onRemove={(surface) => removeWord(surface)}
        onClose={() => setTapped(null)}
      />
    </View>
  );
}

function AddVideo({ onDone }: { onDone: (added?: boolean) => void }) {
  const { addReel } = useStore();
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);

  const abort = useCallback(() => {
    request.current?.abort();
    request.current = null;
  }, []);
  useEffect(() => abort, [abort]);

  const add = async () => {
    if (request.current) return;
    const id = parseYouTubeId(url);
    if (!id) {
      setError("That doesn't look like a YouTube link. Paste a link like youtube.com/watch?v=… or youtube.com/shorts/…");
      return;
    }
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 4000);
    let title = 'YouTube video';
    try {
      const watchUrl = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
      const response = await fetch(`https://www.youtube.com/oembed?url=${watchUrl}&format=json`, { signal: controller.signal });
      if (response.ok) {
        const meta = await response.json();
        if (typeof meta.title === 'string' && meta.title.trim()) title = meta.title;
      }
    } catch {
      // keep the default title
    } finally {
      clearTimeout(timeout);
    }
    if (request.current !== controller) return;
    request.current = null;
    addReel(id, title);
    onDone(true);
  };
  return (
    <View style={styles.addBox}>
      <Text style={styles.addTitle}>Add a YouTube video</Text>
      <Text style={styles.addSub}>Paste a YouTube video or Short. Playback and captions depend on what YouTube makes available.</Text>
      <TextInput
        id="add-video-url"
        value={url}
        onChangeText={(t) => {
          setUrl(t);
          setError(null);
        }}
        placeholder="https://youtube.com/shorts/…"
        placeholderTextColor={C.sub}
        style={styles.addInput}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={add}
      />
      {error && <Text style={{ color: C.danger, marginTop: 6 }}>{error}</Text>}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Pressable accessibilityRole="button" style={[styles.addBtn, { backgroundColor: C.line }]} onPress={() => { abort(); onDone(); }}>
          <Text style={{ fontWeight: '800', color: C.ink }}>Cancel</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.addBtn} onPress={add} disabled={busy}>
          <Text style={{ fontWeight: '800', color: '#fff' }}>{busy ? 'Adding…' : 'Add video'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function ReelsScreen() {
  const { state, removeReel } = useStore();
  const focused = useIsFocused();
  const appIsActive = useAppIsActive();
  const [height, setHeight] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const list = useRef<FlatList<Reel & { mine?: boolean }>>(null);

  const reels = useMemo<(Reel & { mine?: boolean })[]>(
    () =>
      (
        [
          ...state.userReels.map((r) => ({ id: r.id, videoId: r.videoId, title: r.title, channel: 'Added by you', level: 'Other' as const, mine: true })),
          ...REELS,
        ] as (Reel & { mine?: boolean })[]
      ).filter((r) => filter === 'all' || (filter === 'mine' ? r.mine : r.show === filter)),
    [state.userReels, filter],
  );

  const onViewable = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems.find((v) => v.isViewable);
    setActiveId(first ? (first.item as Reel).id : null);
  }, []);

  const playableId = focused && appIsActive && !adding ? activeId : null;

  // Removing your last video must not leave the list on an empty "My videos" filter whose chip is gone.
  useEffect(() => {
    if (filter === 'mine' && state.userReels.length === 0 && !adding) {
      setActiveId(null);
      setFilter('all');
    }
  }, [adding, filter, state.userReels.length]);

  const renderItem = useCallback(
    ({ item, index }: { item: Reel & { mine?: boolean }; index: number }) => (
      <ReelCard
        reel={item}
        active={item.id === playableId}
        height={height}
        onRemove={item.mine ? () => removeReel(item.videoId) : undefined}
        onNext={index < reels.length - 1 ? () => list.current?.scrollToIndex({ index: index + 1, animated: true }) : undefined}
      />
    ),
    [height, playableId, reels.length, removeReel],
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {focused && <StatusBar style="light" />}
      {/* Android draws edge to edge, so the window no longer resizes for the keyboard: pad on both platforms. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <View style={styles.topBar}>
          <Text style={styles.logo}>Reels</Text>
          <Text style={styles.topSub}>Official anime clips</Text>
          <Pressable accessibilityRole="button" style={styles.addTop} onPress={() => setAdding(true)} accessibilityLabel="Add video from YouTube">
            <Text style={{ color: C.ink, fontWeight: '800' }}>＋ Add video</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={styles.chipsRow}>
          {[{ id: 'all', name: 'All' }, ...SHOWS, ...(state.userReels.length ? [{ id: 'mine', name: 'My videos' }] : [])].map((s) => (
            <Pressable
              key={s.id}
              onPress={() => {
                if (filter === s.id) return;
                setActiveId(null);
                setFilter(s.id);
              }}
              style={[styles.chip, filter === s.id ? styles.chipOn : null]}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === s.id }}
            >
              <Text style={[styles.chipText, filter === s.id ? styles.chipTextOn : null]}>{s.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {adding && (
          <AddVideo onDone={(added) => {
            setAdding(false);
            if (!added) return;
            if (filter === 'mine') list.current?.scrollToOffset({ offset: 0, animated: false });
            else {
              setActiveId(null);
              setFilter('mine');
            }
          }} />
        )}
        <View style={{ flex: 1 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
          {height > 0 && reels.length > 0 && (
            <FlatList
              ref={list}
              key={filter}
              data={reels}
              keyExtractor={(r) => r.id}
              renderItem={renderItem}
              pagingEnabled
              snapToInterval={height}
              decelerationRate="fast"
              showsVerticalScrollIndicator={false}
              onViewableItemsChanged={onViewable}
              viewabilityConfig={REEL_VIEWABILITY}
              getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
              extraData={playableId}
              keyboardShouldPersistTaps="handled"
            />
          )}
          {reels.length === 0 && !adding && (
            <View style={styles.empty}>
              <Text style={{ fontSize: 54 }}>🎬</Text>
              <Text style={styles.emptyTitle}>Learn from real Japanese videos</Text>
              <Text style={styles.emptySub}>
                Add a Japanese YouTube video or Short. Look up the words you hear and save them to your review deck.
              </Text>
              <Pressable accessibilityRole="button" style={styles.addBtnBig} onPress={() => setAdding(true)}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>＋ Add your first video</Text>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.feedBg },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  logo: { color: '#fff', fontSize: 22, fontWeight: '800' },
  topSub: { color: 'rgba(255,255,255,0.55)', fontSize: 13, flex: 1 },
  addTop: { backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  card: { paddingHorizontal: 12, paddingTop: 4 },
  playerWrap: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#000', alignSelf: 'center' },
  webPlayer: { borderRadius: 16, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', padding: 20, gap: 8 },
  webPlayerText: { color: 'rgba(255,255,255,0.85)', textAlign: 'center', fontSize: 13, fontWeight: '600' },
  thumbShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  thumbLabel: { color: '#fff', backgroundColor: 'rgba(0,0,0,0.82)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden', fontSize: 13, textAlign: 'center' },
  playDot: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,0,0,0.9)', alignItems: 'center', justifyContent: 'center' },
  failTitle: { color: '#fff', fontWeight: '800', fontSize: 16 },
  failActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 6 },
  failBtn: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  failBtnText: { color: '#fff', fontWeight: '800' },
  showTag: { fontSize: 12, fontWeight: '800', marginBottom: 2 },
  chips: { flexGrow: 0 },
  chipsRow: { paddingHorizontal: 12, gap: 8, paddingBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  chipOn: { backgroundColor: '#fff' },
  chipText: { color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 13 },
  chipTextOn: { color: C.ink },
  words: { marginTop: 16, gap: 8 },
  wordsLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
  wordsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wordChip: { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, maxWidth: 150 },
  wordChipSaved: { borderWidth: 1, borderColor: '#FFB199' },
  wordJp: { color: '#fff', fontSize: 17, fontWeight: '700' },
  wordEn: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 12 },
  badge: { color: '#fff', fontWeight: '800', fontSize: 11, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', marginTop: 2 },
  title: { color: '#fff', fontWeight: '800', fontSize: 16 },
  channel: { color: 'rgba(255,255,255,0.65)', fontSize: 13, marginTop: 2 },
  removeConfirm: { backgroundColor: C.danger, width: 'auto', paddingHorizontal: 10 },
  lookupError: { color: '#FFB199', fontSize: 12, marginTop: 6 },
  removeBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  hint: { color: 'rgba(255,255,255,0.55)', fontSize: 13, marginTop: 14 },
  subBox: { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 12, marginTop: 12 },
  subRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' },
  subToken: { alignItems: 'center', marginRight: 2 },
  subFuri: { color: 'rgba(255,255,255,0.65)', fontSize: 10, lineHeight: 13 },
  subJp: { color: '#fff', fontSize: 22, fontWeight: '600' },
  tappable: { textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
  subRomaji: { color: 'rgba(255,255,255,0.6)', fontStyle: 'italic', marginTop: 4 },
  subEn: { color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  lookup: { marginTop: 16, gap: 8 },
  lookupLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
  input: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', color: '#fff', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  lookupBtn: { backgroundColor: C.accent, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' },
  addBox: { backgroundColor: C.card, margin: 12, borderRadius: 18, padding: 16 },
  addTitle: { fontSize: 18, fontWeight: '800', color: C.ink },
  addSub: { color: C.sub, marginTop: 4, marginBottom: 10 },
  addInput: { borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 15, color: C.ink },
  addBtn: { flex: 1, backgroundColor: C.accent, borderRadius: 12, padding: 14, alignItems: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  emptyTitle: { color: '#fff', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  emptySub: { color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 20 },
  addBtnBig: { backgroundColor: C.accent, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 14, marginTop: 8 },
});
