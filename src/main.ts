import './styles.css';
import './v3.css';
import './v3-menu.css';
import './world3d.css';
import './v4.css';
import { exposePwaDebug, registerServiceWorker } from './core/pwa';
import { App } from './ui/app';

const root = document.getElementById('app');
if (root) new App(root);

// v4.6 — complete pre-cache, explicit update, installable offline PWA.
registerServiceWorker();
exposePwaDebug();
