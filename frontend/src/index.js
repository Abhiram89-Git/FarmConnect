import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App, { createAppRouter } from './App';
import reportWebVitals from './reportWebVitals';

const root = ReactDOM.createRoot(document.getElementById('root'));
const router = createAppRouter();
root.render(
  <React.StrictMode>
    <App router={router} />
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();

if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/service-worker.js').catch(error => {
    console.error('FarmConnect offline setup failed', error);
    window.dispatchEvent(new Event('farm-offline-error'));
  });
}
