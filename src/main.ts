import './styles.css';
import './v3.css';
import './v3-menu.css';
import './world3d.css';
import './v4.css';
import { App } from './ui/app';

const root = document.getElementById('app');
if (root) new App(root);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is optional */
    });
  });
}
