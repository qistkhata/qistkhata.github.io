import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { preserveStartupSplash } from './utils/splash';
import { initSwUpdater } from './utils/swUpdater';
import { applyTheme, loadSavedTheme } from './utils/theme';

applyTheme(loadSavedTheme());
preserveStartupSplash();
initSwUpdater();

createRoot(document.getElementById('root')!).render(<App />);
