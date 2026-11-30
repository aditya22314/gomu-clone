// Native: YouTube's official embedded player (through react-native-youtube-iframe).
//
// YouTube can refuse embeds that don't say which app they're in (player errors 152/153,
// "video player configuration error"); clips played in Expo Go but not in the installed APK.
// So the player page is built on the device and loaded with the app's own id as its address
// (https://com.mimi.japanese), which is how YouTube asks Android apps that use a WebView to
// identify themselves.
import React, { forwardRef } from 'react';
import YoutubeIframe, { YoutubeIframeProps, YoutubeIframeRef } from 'react-native-youtube-iframe';

export { getYoutubeMeta } from 'react-native-youtube-iframe';
export type { YoutubeIframeRef } from 'react-native-youtube-iframe';

const APP_ORIGIN = 'https://com.mimi.japanese';

export default forwardRef<YoutubeIframeRef, YoutubeIframeProps>(function YouTubeView(props, ref) {
  return <YoutubeIframe ref={ref} useLocalHTML baseUrlOverride={APP_ORIGIN} {...props} />;
});
