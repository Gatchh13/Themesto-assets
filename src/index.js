import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initHubSync } from './hub/hubSync';

const root = ReactDOM.createRoot(document.getElementById('root'));

// If the app is being served by the Themesto hub (Raspberry Pi), load the
// shared data first so every screen starts from the same state.
initHubSync().finally(() => {
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});
