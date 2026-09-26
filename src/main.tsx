import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Register FCM Service worker if supported
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/firebase-messaging-sw.js')
      .then((registration) => {
        console.log('FCM ServiceWorker registered with scope:', registration.scope);
      })
      .catch((err) => {
        console.log('FCM ServiceWorker registration note:', err);
      });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
