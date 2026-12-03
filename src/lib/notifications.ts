import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

const ID = 'mimi-daily-reminder';
const CHANNEL = 'daily';
let reminderRevision = 0;
let reminderQueue = Promise.resolve();

function queueReminder<T>(update: (isLatest: () => boolean) => Promise<T>) {
  const revision = ++reminderRevision;
  const result = reminderQueue.then(() => update(() => revision === reminderRevision));
  reminderQueue = result.then(() => {}, () => {});
  return result;
}

// A superseded request, a denied permission, or a scheduling error returns false.
export async function scheduleDailyReminder(hour: number, minute: number): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return queueReminder(async (isLatest) => {
    if (!isLatest()) return false;
    try {
      // Android 13+ needs a notification channel before the system permission prompt.
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL, {
          name: 'Daily reminder',
          importance: AndroidImportance.DEFAULT,
        });
        if (!isLatest()) return false;
      }
      let { granted } = await Notifications.getPermissionsAsync();
      if (!isLatest()) return false;
      if (!granted) ({ granted } = await Notifications.requestPermissionsAsync());
      if (!isLatest()) return false;
      if (!granted) {
        await Notifications.cancelScheduledNotificationAsync(ID);
        return false;
      }
      // Scheduling with the same identifier replaces the existing alarm on Android and iOS.
      await Notifications.scheduleNotificationAsync({
        identifier: ID,
        content: { title: 'Time for some Japanese 🍊', body: 'A few scenes and a quick review keep your streak alive.' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL },
      });
      return isLatest();
    } catch (error) {
      console.warn('Could not set up the daily reminder', error);
      if (isLatest()) {
        await Notifications.cancelScheduledNotificationAsync(ID).catch((cancelError) => {
          console.warn('Could not clear the daily reminder', cancelError);
        });
      }
      return false;
    }
  });
}

export async function cancelDailyReminder() {
  if (Platform.OS === 'web') return;
  return queueReminder(async (isLatest) => {
    if (isLatest()) await Notifications.cancelScheduledNotificationAsync(ID);
  });
}
