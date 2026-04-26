import notifee, { AndroidImportance, AndroidColor } from '@notifee/react-native';

//  YOUR THEME COLOR (Berry Wine)
const THEME_COLOR = '#720f32'; 

class NotificationService {
  
  // 1. Setup the Channel (Required for Android)
  async configure() {
    await notifee.requestPermission();

    // Create a channel
    await notifee.createChannel({
      id: 'adaptistudy_focus',
      name: 'Focus Alerts',
      lights: true,
      lightColor: AndroidColor.RED, // closest system color to berry
      vibration: true,
      importance: AndroidImportance.HIGH, 
    });
  }

  // 2. The "Simple & Engaging" Notification Trigger
  async showNotification(title: string, body: string) {
    await notifee.displayNotification({
      title: title,
      body: body,
      android: {
        channelId: 'adaptistudy_focus',
        color: THEME_COLOR, 
        smallIcon: 'ic_launcher', // Uses your new Target Logo
        pressAction: {
          id: 'default',
        },
      },
    });
  }

  // 3. Specific Pre-made Alerts (Professional Tone)
  async triggerHydrationAlert() {
    await this.showNotification(
      'Hydration Check',
      'You are halfway through. Drink water to maintain focus.'
    );
  }

  async triggerSessionComplete(minutes: number) {
    await this.showNotification(
      'Session Complete',
      `Mission accomplished. ${minutes} minutes recorded.`
    );
  }

  // 4. Cleanup (if needed)
  async cancelAll() {
    await notifee.cancelAllNotifications();
  }
}

export default new NotificationService();