import React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { injectDesignTokens } from './tokens/designTokens.js';
import App from './App.js';
import './styles/base.css';
import './styles/sections.css';
import './styles/responsive.css';
import './styles/components.css';

injectDesignTokens();

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </React.StrictMode>
  );
}
