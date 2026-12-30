import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ProbeWallPage } from './components/ProbeWallPage';
import './index.css';

const savedTheme = window.localStorage.getItem('lite_site_theme');
if (
  savedTheme === 'dark' ||
  (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
) {
  document.documentElement.classList.add('dark');
}

const isProbeRoute =
  window.location.pathname === '/probe' || window.location.pathname.startsWith('/probe/');

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isProbeRoute ? <ProbeWallPage /> : <App />}</StrictMode>,
);
