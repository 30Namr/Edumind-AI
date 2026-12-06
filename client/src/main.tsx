import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { CognitiveLoadProvider } from './context/CognitiveLoadContext';
import { ToastViewport } from './components/common/ToastViewport';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <CognitiveLoadProvider>
            <App />
          </CognitiveLoadProvider>
        </AuthProvider>
        <ToastViewport />
      </ToastProvider>
    </ThemeProvider>
  </React.StrictMode>
);
