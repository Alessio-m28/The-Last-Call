import './styles.css';
import './v3.css';
import './v3-menu.css';
import './world3d.css';
import './v4.css';
import './v5.css';
import './v5_2.css';
import './v5_3.css';
import './v5_4.css';
import './v5_5.css';
import './v5_6_ui.css';
import './v6_1_definitive.css';
import { exposePwaDebug, registerServiceWorker } from './core/pwa';
const root = document.getElementById('app');
// v5.2 — l'application est chargée en différé : l'écran de démarrage s'affiche tout de suite
// et le premier écran (menu) ne télécharge ni la 3D, ni le poste 911, ni les nuits.
if (root) {
  void import('./ui/app').then(({ App }) => new App(root));
}

// v4.6 — complete pre-cache, explicit update, installable offline PWA.
registerServiceWorker();
exposePwaDebug();
