export const C = {
  bg: '#FFF8F1',
  card: '#FFFFFF',
  ink: '#1F1B2E',
  sub: '#68617D',
  line: '#ECE6DD',
  accent: '#AF3E26',
  accentOnDark: '#FF6B4A',
  accentSoft: '#FFE3DA',
  teal: '#046D60',
  tealSoft: '#D7F3EC',
  gold: '#F2B705',
  danger: '#BC3B3B',
  feedBg: '#120F1C',
};

export const LEVEL_COLOR: Record<string, string> = {
  N5: '#08796A',
  N4: '#1669BD',
  N3: '#7443D1',
  N2: '#9E5800',
  N1: C.danger,
  Other: '#6B7280',
};

// Keeps text screens at a readable width on tablets; phones are unaffected.
export const READABLE = { width: '100%', maxWidth: 680, alignSelf: 'center' } as const;
