
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './App.css';
import App from './App.jsx';
import LiveMeeting from './LiveMeeting.jsx';

const isInviteLink = new URLSearchParams(window.location.search).has('joinMeeting');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isInviteLink ? <LiveMeeting /> : <App />}
  </StrictMode>,
);
