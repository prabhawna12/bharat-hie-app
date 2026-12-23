import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// ---- Foreground behaviour: still show the notification (native only) ----
if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,   // older SDKs
        shouldShowBanner: true,  // SDK 52+
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (e) {
    // no-op
  }
}

// ---- 5 slots a day ----
const TIMES = [
  [8, 0],
  [12, 30],
  [16, 0],
  [19, 0],
  [21, 30],
];
const DAYS_AHEAD = 7; // schedule a week; refreshed every time the app opens

// ---- Rotating pool of health + lifestyle tips ----
export const TIPS = [
  { t: '💧 Start with water', b: 'Begin with a glass of water — your body needs hydration after a night\'s rest. Aim: 8 glasses today.' },
  { t: '🚶 Move for 30', b: 'A brisk 30-minute walk lowers BP and lifts your mood. How about a short walk now?' },
  { t: '🥗 Half your plate', b: 'Make half your plate vegetables and fruit at the next meal. Colour = nutrients.' },
  { t: '😴 Wind down tonight', b: '7–8 hours of sleep protects your heart and memory. Screen off 30 min before bed.' },
  { t: '🧘 Breathe for a minute', b: 'Inhale 4s, hold 4s, exhale 6s — repeat 5 times. Instant calm, zero cost.' },
  { t: '🩺 Know your numbers', b: 'BP, sugar and BMI checked early catch risk before it grows. Free at your Ayushman Arogya Mandir.' },
  { t: '🧂 Go easy on salt', b: 'Under 5g a day keeps blood pressure in check. Skip the extra pinch and the papad.' },
  { t: '🚭 One step from smoke', b: 'Quitting improves your lungs within weeks. Tobacco cessation help is a call away.' },
  { t: '🦷 Two minutes, twice', b: 'Brush 2 minutes, morning and night. Healthy gums = a healthier heart, truly.' },
  { t: '🍎 Swap the snack', b: 'Craving chips? Try fruit, roasted chana or nuts. Same crunch, real fuel.' },
  { t: '🧠 Mind matters', b: 'Feeling low or anxious? Talk to someone today. Tele-MANAS and counsellors are free and confidential.' },
  { t: '🌞 Catch some sun', b: '10–15 minutes of morning sun helps Vitamin D and your body clock.' },
  { t: '🪑 Stand up & stretch', b: 'Sitting an hour? Stand, roll your shoulders, stretch your back. Your spine thanks you.' },
  { t: '🩸 Could you donate?', b: 'One blood donation can save up to 3 lives. Check if you’re eligible today.' },
  { t: '🆔 Update your ABHA', b: 'Keep your health record current — one ABHA, every test and prescription in one place.' },
  { t: '🥛 Bone-friendly day', b: 'Milk, curd, ragi or leafy greens today for calcium. Strong bones, fewer fractures.' },
  { t: '👀 20-20-20 for eyes', b: 'Every 20 min, look 20 feet away for 20 seconds. Screen strain, gone.' },
  { t: '🫀 Love your heart', b: 'Laugh, walk, eat greens, sleep well. Small habits, big heart health.' },
  { t: '🍚 Slow down meals', b: 'Eat slowly and stop at 80% full. Better digestion, fewer extra calories.' },
  { t: '💊 Take meds on time', b: 'On regular medicines? A fixed daily time keeps BP and sugar steady.' },
  { t: '🧼 Wash your hands', b: '20 seconds with soap before meals keeps infections away. Simple, powerful.' },
  { t: '🏃 Take the stairs', b: 'Skip the lift once today. Stairs are a free mini-workout for legs and heart.' },
  { t: '🥤 Cut the sugary drinks', b: 'One cola can hide 7 spoons of sugar. Choose water, lemon water or buttermilk.' },
  { t: '🧘‍♀️ Posture check', b: 'Shoulders back, screen at eye level, feet flat. Fix it now for a pain-free back.' },
  { t: '🌿 Breathe fresh air', b: 'Step outside for 5 minutes. A little green and fresh air resets your mind.' },
  { t: '📞 Check on someone', b: 'Call a parent or friend today. Connection is medicine for the mind.' },
  { t: '🍵 Warm, not fried', b: 'Pick a bowl of soup or dal over fried snacks this evening. Lighter and kinder.' },
  { t: '🦶 Diabetic? Check feet', b: 'A daily 30-second foot check spots problems early. Small habit, big protection.' },
  { t: '🧊 Rest your eyes & neck', b: 'Long screen day? Blink often, roll your neck gently, and hydrate.' },
  { t: '🥦 Add one veggie', b: 'Just one extra vegetable in today’s meal. Fibre keeps you full and your gut happy.' },
  { t: '🚰 Hydration check', b: 'Is your urine pale yellow? Good. Darker means drink more water now.' },
  { t: '🧎 Gratitude in 3', b: 'Name 3 good things from today before sleep. It calms the mind and improves rest.' },
  { t: '🩻 Screen on schedule', b: 'Over 30? Yearly BP, sugar and eye checks catch problems early. Book one.' },
  { t: '🍌 Potassium power', b: 'Banana, coconut water or beans today help balance the salt in your diet.' },
  { t: '⏰ Same sleep time', b: 'Sleeping and waking at the same time daily trains your body for deep rest.' },
  { t: '🙆 Loosen tight hips', b: 'Sit a lot? A 2-minute hip and hamstring stretch keeps your lower back happy.' },
  { t: '🧃 Read the label', b: 'Check sugar and salt on packets before buying. Your future self will thank you.' },
  { t: '🫁 Deep breaths outdoors', b: 'Five slow deep breaths in fresh air clear your head and oxygenate your blood.' },
  { t: '🥜 Smart evening snack', b: 'A small handful of nuts beats biscuits — steady energy, no sugar crash.' },
  { t: '❤️ You showed up', b: 'Every healthy choice counts. One small step today is a win. Keep going!' },
];

// ---- Schedule 5/day for the next week with rotating tips ----
export async function setupDailyNotifications() {
  if (Platform.OS === 'web') return { ok: false, reason: 'web' };

  let perm = await Notifications.getPermissionsAsync();
  if (perm.status !== 'granted') {
    perm = await Notifications.requestPermissionsAsync();
  }
  if (perm.status !== 'granted') return { ok: false, reason: 'denied' };

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('daily-health', {
      name: 'Daily health & lifestyle',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0B57D0',
    });
  }

  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();
  // start the rotation at a day-dependent offset so each day feels fresh
  let idx =
    (now.getFullYear() * 366 + (now.getMonth() + 1) * 31 + now.getDate()) % TIPS.length;
  let scheduled = 0;

  for (let d = 0; d < DAYS_AHEAD; d++) {
    for (const [h, m] of TIMES) {
      const when = new Date(now);
      when.setDate(now.getDate() + d);
      when.setHours(h, m, 0, 0);
      if (when.getTime() <= now.getTime() + 60 * 1000) continue; // skip past/near slots

      const tip = TIPS[idx % TIPS.length];
      idx++;
      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: tip.t,
            body: tip.b,
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: when,
            channelId: 'daily-health',
          },
        });
        scheduled++;
      } catch (e) {
        // ignore a single failed schedule, keep going
      }
    }
  }
  return { ok: true, scheduled };
}
