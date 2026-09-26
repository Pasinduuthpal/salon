// Firebase Cloud Messaging Service Worker
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyCsoexM3FipwU1P6CEF_1GCX1Q6gnbwJBY",
  authDomain: "saloon-b77ad.firebaseapp.com",
  projectId: "saloon-b77ad",
  storageBucket: "saloon-b77ad.firebasestorage.app",
  messagingSenderId: "970863751547",
  appId: "1:970863751547:web:e8b7740a658822cb52cdde",
  measurementId: "G-84ZMCSC6T7"
};

try {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message: ', payload);
    const notificationTitle = payload.notification?.title || '✦ AURA Salon Alert';
    const notificationOptions = {
      body: payload.notification?.body || 'You have a new appointment notification.',
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      data: payload.data || {}
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
  });
} catch (e) {
  console.log('Firebase messaging service worker status:', e);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes('/admin') && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/admin');
      }
    })
  );
});
