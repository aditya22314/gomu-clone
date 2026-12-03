# Play Store listing and release notes

This folder contains draft store copy, assets, and release checks for Mimi.

## Store listing

- **App name:** Mimi: Learn Japanese
- **Short description:** Learn Japanese with short scenes, word lookups, quizzes, and flashcards.
- **Full description:**

  > Mimi helps you learn Japanese the way you actually hear it: in short scenes and real clips.
  >
  > • Swipe through a feed of 50 short scenes from N5 to N1, read aloud in Japanese
  > • Watch video clips through YouTube and turn on the player's captions when available
  > • Show or hide furigana, romaji, and English in the original scenes
  > • Tap any word for its reading, meaning and JLPT level, then save it with the line you heard it in
  > • Review saved words with spaced repetition, right before you'd forget them
  > • Quizzes for your saved words and for each JLPT level
  > • Streaks, daily goals, a 12-week activity calendar and badges
  > • A gentle daily reminder, if you want one
  >
  > Mimi is free and works without an account. Learning progress is stored on your device and can be exported as
  > a backup. YouTube may show ads in its player.
  >
  > Word lookups use JMdict data via Jisho.org. Clips play in YouTube's official player and are credited to their channels.

- **Category:** Education
- **Tags:** Language learning
- **App icon:** `play-icon-512.png` (512x512)
- **Feature graphic:** `feature-graphic-1024x500.png`
- **Phone screenshots:** `screenshots/01-scene.png` … `06-progress.png` (1080x1920)
- **Privacy policy URL:** https://github.com/aditya22314/gomu-clone/blob/main/docs/privacy-policy.md

Use artwork and names you own or have permission to use in the listing. Check that screenshots match the Android
release you submit.

## Data safety review

Complete the form for the signed Android release after inspecting its merged manifest, bundled dependencies, and network
traffic. Include the behavior of embedded services when Google's definitions apply, even when Mimi operates without
its own server. Review how YouTube handles video IDs, app and device details, playback and ads, and how Jisho.org
handles lookup queries and connection details. Check the data types, purposes, collection and sharing, whether each
transfer is optional, encryption in transit, and any applicable exceptions. [Play Data safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469)

Mimi stores learning progress and settings in app-private storage and provides a local reset under
**Profile > Danger zone > Delete all my data**. Users can export their own backup. Review the form's deletion answers
against the actual data flows and Google's definitions. Mimi's local reset does not delete data retained by external
services or copies a user has exported. Keep the public privacy policy and in-app link consistent with the release.

## App content answers

- **Ads:** The YouTube player can serve ads. Declare that in Play Console when ads can be shown in the submitted build, and verify it against the signed build. [Prepare your app for review](https://support.google.com/googleplay/android-developer/answer/9859455)
- **App access:** Mimi works without an account. YouTube can restrict access to individual videos.
- **Content rating (IARC questionnaire):** Report access to online videos, including user-added YouTube links. Review the curated clips for depicted violence, language, and other applicable content before answering. Some clips depict animated fighting. Use the rating assigned by IARC after submission.
- **Target audience:** Teens and adults learning Japanese. Confirm the selected age groups match the catalog, listing, and third-party services.
- **Other declarations:** Mimi is an education app. Verify any additional declarations presented by the console for the submitted build.

## Credits to keep in the app and listing

- Dictionary data: JMdict (EDRDG, CC BY-SA 4.0) via Jisho.org.
- Clips: played through YouTube's embedded player, credited to the publishing channel on screen.

## Release checks

1. Run `npm run check` and `npx expo-doctor` from the release revision. Sign in to Expo and link this project with
   `npx eas-cli@latest init` if it hasn't been linked.
2. Build an installable APK from that revision with `npx eas-cli@latest build -p android --profile preview`. On Android,
   test Reel playback and app identity, the player CC control on a clip with captions, the fallback on a clip without
   captions, and switching reels and tabs. Test pausing or backgrounding the app, the built-in Japanese voice, adding a
   video, notification permission and delivery, backup and reset, offline review, larger text, and TalkBack.
3. Build the signed bundle with `npx eas-cli@latest build -p android --profile production`. On the final bundle, verify
   Play's target SDK requirement of API 36 or higher, 16 KB compatibility for 64-bit native libraries, version code, and
   permissions. [Target API requirements](https://support.google.com/googleplay/android-developer/answer/11926878) · [16 KB compatibility](https://developer.android.com/guide/practices/page-sizes)
4. Add the public privacy policy, listing assets, and completed declarations in Play Console. Upload the bundle to the
   internal track and review the pre-launch report before promoting it. Confirm that the package and signing credentials
   match this Play app.
5. Personal developer accounts created after November 13, 2023 require a closed test with at least **12 testers opted
   in continuously for 14 days** before applying for production access. [Play closed testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
