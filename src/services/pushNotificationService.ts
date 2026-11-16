import { messaging, db, auth } from '../firebase/config';
import { getToken, onMessage } from 'firebase/messaging';
import { doc, setDoc } from 'firebase/firestore';

export interface NotificationPermissionState {
  isSupported: boolean;
  permission: NotificationPermission;
  token: string | null;
}

class PushNotificationService {
  private currentToken: string | null = null;
  private onMessageUnsubscribe: (() => void) | null = null;

  public isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      messaging !== null
    );
  }

  public getPermissionStatus(): NotificationPermission {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'denied';
    }
    return Notification.permission;
  }

  /**
   * Request user permission, retrieve FCM token, and store it in Firestore for the salon owner/admin
   */
  public async requestPermissionAndRegister(ownerUid?: string, tenantId?: string): Promise<{ success: boolean; token?: string; error?: string }> {
    if (!this.isSupported() || !messaging) {
      return { success: false, error: 'Push notifications are not supported on this device/browser.' };
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        return { success: false, error: 'Notification permission was denied.' };
      }

      // Register or obtain existing service worker registration
      const swRegistration = await navigator.serviceWorker.ready;

      // Retrieve device token from Firebase Cloud Messaging
      const token = await getToken(messaging, {
        serviceWorkerRegistration: swRegistration,
      });

      if (!token) {
        return { success: false, error: 'Could not generate FCM device token.' };
      }

      this.currentToken = token;

      // Save token to Firestore so Cloud Functions trigger `onAppointmentCreated` can reach this device
      const effectiveUid = ownerUid || auth?.currentUser?.uid;
      if (db && effectiveUid) {
        await setDoc(doc(db, 'admins', effectiveUid), {
          fcmToken: token,
          ownerUid: effectiveUid,
          tenantId: tenantId || null,
          device: navigator.userAgent,
          updatedAt: new Date().toISOString(),
        }, { merge: true });

        console.info('✅ FCM token registered in Firestore for owner:', effectiveUid);
      }

      // Listen for foreground notifications
      this.listenToForegroundMessages();

      return { success: true, token };
    } catch (err: any) {
      console.error('Failed to register FCM push notification token:', err);
      return { success: false, error: err.message || 'Failed to register push token.' };
    }
  }

  /**
   * Listen for incoming push notifications while the browser tab is open
   */
  public listenToForegroundMessages(onReceived?: (payload: any) => void) {
    if (!messaging || this.onMessageUnsubscribe) return;

    this.onMessageUnsubscribe = onMessage(messaging, (payload) => {
      console.log('📬 [Foreground Push Received]', payload);

      const title = payload.notification?.title || '✦ New Salon Booking';
      const body = payload.notification?.body || 'A new appointment was just booked!';

      // Display system notification if permission is granted
      if (Notification.permission === 'granted') {
        new Notification(title, {
          body,
          icon: '/favicon.ico',
          badge: '/favicon.ico',
        });
      }

      if (onReceived) {
        onReceived(payload);
      }
    });
  }
}

export const pushNotificationService = new PushNotificationService();

