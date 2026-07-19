import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

// Self-hosted variable fonts — no CDN, no telemetry leakage.
import '@fontsource-variable/fraunces';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';

import { App } from './App.jsx';
import { useTheme } from './theme.js';
import './styles.css';

// Attach data-theme to <html> before React mounts so first paint matches.
useTheme.getState().init();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
