import React from 'react';
import { createRoot } from 'react-dom/client';
import { StyleExplorerApp } from './StyleExplorerApp.tsx';

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <React.StrictMode>
      <StyleExplorerApp />
    </React.StrictMode>,
  );
}
