import { forwardRef } from 'react';
import YoutubeIframe, { type YoutubeIframeProps, type YoutubeIframeRef } from 'react-native-youtube-iframe';

export type { YoutubeIframeRef } from 'react-native-youtube-iframe';

// YouTube's mobile WebView integration uses the package ID as the local embed's referrer.
const APP_ORIGIN = 'https://com.mimi.japanese';

export default forwardRef<YoutubeIframeRef, YoutubeIframeProps>(function YouTubeView(props, ref) {
  return <YoutubeIframe {...props} ref={ref} useLocalHTML baseUrlOverride={APP_ORIGIN} />;
});
