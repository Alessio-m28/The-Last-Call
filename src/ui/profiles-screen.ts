/**
 * v5.3 — écran de sélection des trois profils de sauvegarde.
 * Module chargé à la demande par le menu (chunk séparé).
 */
import { h } from '../core/util';
import { button } from './common';
import { Audio } from '../core/audio';
import {
  PROFILE_IDS,
  clearProfileStorage,
  exportProfileData,
  getActiveProfileId,
  getProfile,
  getProfiles,
  importProfileData,
  markProfileUsed,
  profileSummary,
  renameProfile,
  resetProfileMeta,
  setActiveProfile,
  type ProfileId,
} from '../core/profile';
import { SaveSystem, type PortableSave } from '../core/save';
import { formatChrono } from '../core/timer';
import { META } from '../data/meta';
import { getLocale, setLocale, t } from '../core/i18n';
import { getActiveProfileId as activeProfileId, getProfileLocale } from '../core/profile';

export interface ProfilesScreenOptions {
  initial?: boolean;
  onChosen: () => void;
  onBack?: () => void;
  /** v5.6 — accès direct à la salle de projection du profil actif. */
  onProjection?: () => void;
}

interface ProfileExportFile {
  format: 'tlc-profile';
  version: 1;
  exportedAt: string;
  name: string;
  data: Record<string, string>;
  saves: PortableSave[];
}

function isoDate(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString(getLocale() === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return '—';
  }
}

function profileStatsText(id: ProfileId): string[] {
  const s = profileSummary(id);
  const time = s.totalPlayMs > 0 ? formatChrono(s.totalPlayMs) : '—';
  return [
    t(`${s.endings} / ${META.endings} fins`, `${s.endings} / ${META.endings} endings`),
    t(`${s.achievements} / ${META.achievements} succès`, `${s.achievements} / ${META.achievements} achievements`),
    t(`${s.runs} partie${s.runs > 1 ? 's' : ''}`, `${s.runs} run${s.runs > 1 ? 's' : ''}`),
    t(`${s.anomalies} anomalie${s.anomalies > 1 ? 's' : ''}`, `${s.anomalies} anomal${s.anomalies > 1 ? 'ies' : 'y'}`),
    t(`Temps ${time}`, `Time ${time}`),
  ];
}

export function renderProfilesScreen(host: HTMLElement, opts: ProfilesScreenOptions): void {
  setLocale(getProfileLocale(activeProfileId()));
  const displayName = (name: string): string => (getLocale() === 'en' && /^Profil [123]$/.test(name) ? name.replace('Profil', 'Profile') : name);
  host.innerHTML = '';
  Audio.music('menu');

  const render = (status = ''): void => {
    host.innerHTML = '';
    const profiles = getProfiles();
    const active = getActiveProfileId();
    const root = h('div', {
      class: 'screen profiles-screen',
      role: 'main',
      'aria-label': t('Profils de sauvegarde', 'Save profiles'),
      'data-profiles-screen': '1',
    });
    const top = h('div', { class: 'topbar' }, [
      h('div', { class: 'topbar__brand' }, [
        h('span', { class: 'topbar__title', text: 'THE LAST CALL' }),
        h('span', { class: 'topbar__sub', text: t('PROFILS DE SAUVEGARDE', 'SAVE PROFILES') }),
      ]),
      h('div', { class: 'topbar__actions' }, [
        opts.onProjection
          ? button(t('Salle de projection', 'Projection room'), 'ghost small profile-projection', () => {
              Audio.sfx('click');
              opts.onProjection?.();
            })
          : null,
        opts.initial || !opts.onBack ? null : button(t('Retour', 'Back'), 'ghost small', () => opts.onBack?.()),
      ]),
    ]);
    root.appendChild(top);
    const page = h('div', { class: 'page profiles-page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: t('La maison a trois foyers.', 'The house has three homes.') }),
        h('p', {
          text: t(
            'Choisissez un profil de sauvegarde. Chaque profil garde ses propres fins, succès, codex, chronos, statistiques et sauvegardes. Le profil 1 contient automatiquement la sauvegarde existante de ce navigateur.',
            'Choose a save profile. Each profile keeps its own endings, achievements, codex, stopwatches, statistics and saves. Profile 1 automatically holds this browser’s existing save.',
          ),
        }),
      ]),
    );
    if (status) {
      page.appendChild(h('div', { class: 'notice profiles-status', role: 'status', 'aria-live': 'polite', text: status }));
    }
    const grid = h('div', { class: 'profiles-grid', role: 'list' });
    for (const p of profiles) {
      const isActive = p.id === active;
      const stats = profileStatsText(p.id);
      const summary = profileSummary(p.id);
      const card = h('article', {
        class: `profile-card${isActive ? ' is-active' : ''}`,
        role: 'listitem',
        'data-profile': String(p.id),
        'aria-label': `${displayName(p.name)} — ${t('profil', 'profile')} ${p.id}${isActive ? ` — ${t('actif', 'active')}` : ''}`,
      }, [
        h('div', { class: 'profile-card__head' }, [
          h('span', { class: 'profile-card__no mono', text: `${t('PROFIL', 'PROFILE')} ${String(p.id).padStart(2, '0')}` }),
          isActive ? h('span', { class: 'tag amber', 'data-active-profile': '1', text: t('ACTIF', 'ACTIVE') }) : null,
        ]),
        h('h3', { class: 'profile-card__name', text: displayName(p.name) }),
        h('div', { class: 'profile-card__meta mono small dim', text: `${t('Créé le', 'Created')} ${isoDate(p.createdAt)}${summary.hasSave ? ` · ${t('sauvegarde présente', 'save present')}` : ` · ${t('vide', 'empty')}`}` }),
        h('div', { class: 'profile-card__completion', 'data-profile-completion': String(summary.completion) }, [
          h('div', { class: 'profile-card__completion-head mono small' }, [h('span', { text: t('COMPLÉTION GLOBALE', 'OVERALL COMPLETION') }), h('b', { text: `${summary.completion} %` })]),
          h('div', { class: 'completion-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(summary.completion), 'aria-label': t('Complétion globale du profil', 'Profile overall completion') }, [h('span', { style: `width:${Math.max(0, Math.min(100, summary.completion))}%` })]),
        ]),
        h('ul', { class: 'profile-card__stats' }, stats.map((s) => h('li', { text: s }))),
        h('div', { class: 'profile-card__actions' }, [
          button(isActive ? t('Continuer avec ce profil', 'Continue with this profile') : t('Choisir ce profil', 'Choose this profile'), 'primary small profile-choose', () => {
            Audio.sfx('click');
            setActiveProfile(p.id);
            markProfileUsed(p.id);
            opts.onChosen();
          }),
          button(t('Renommer', 'Rename'), 'ghost small profile-rename', () => openRename(p.id, p.name)),
          button(t('Exporter', 'Export'), 'ghost small profile-export', () => void exportProfile(p.id, p.name, render)),
          button(t('Importer', 'Import'), 'ghost small profile-import', () => {
            const input = card.querySelector<HTMLInputElement>('.profile-import-input');
            input?.click();
          }),
          button(t('Supprimer', 'Delete'), 'ghost small danger profile-delete', () => openDeleteConfirm(p.id, p.name)),
          h('input', {
            type: 'file',
            class: 'profile-import-input',
            accept: 'application/json,.json',
            'aria-label': t(`Importer un profil dans le profil ${p.id}`, `Import a profile into profile ${p.id}`),
            style: 'display:none',
          }),
        ]),
      ]);
      const input = card.querySelector<HTMLInputElement>('.profile-import-input');
      input?.addEventListener('change', () => {
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;
        void file.text().then((text) => {
          let parsed: unknown;
          try {
            parsed = JSON.parse(text);
          } catch {
            render(t('Fichier de profil illisible.', 'Unreadable profile file.'));
            return;
          }
          const data = parsed as Partial<ProfileExportFile>;
          if (!data || data.format !== 'tlc-profile' || typeof data.data !== 'object' || data.data === null) {
            render(t('Ce fichier n’est pas un export de profil THE LAST CALL.', 'This file is not a THE LAST CALL profile export.'));
            return;
          }
          openImportConfirm(p.id, p.name, data as ProfileExportFile);
        });
      });
      grid.appendChild(card);
    }
    page.appendChild(grid);
    page.appendChild(
      h('div', { class: 'notice', style: 'margin-top:20px' }, [
        h('strong', { text: t('Sauvegarde locale. ', 'Local save. ') }),
        h('span', {
          text: t(
            'Les trois profils restent dans ce navigateur et fonctionnent hors ligne. Les réglages d’affichage, de son et de langue restent communs à l’appareil.',
            'All three profiles stay in this browser and work offline. Display, sound and language settings remain shared on the device.',
          ),
        }),
      ]),
    );
    root.appendChild(page);
    host.appendChild(root);
    window.setTimeout(() => {
      const focusTarget = root.querySelector<HTMLElement>('.profile-card.is-active .profile-choose') ?? root.querySelector<HTMLElement>('.profile-choose');
      focusTarget?.focus({ preventScroll: true });
    }, 40);
  };

  const modal = (title: string, body: HTMLElement[], actions: HTMLElement[]): void => {
    const existing = host.querySelector('.profile-modal-layer');
    existing?.remove();
    const layer = h('div', { class: 'modal-layer profile-modal-layer' }, [
      h('div', { class: 'modal profile-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, [
        h('div', { class: 'modal__head' }, [h('div', {}, [h('h3', { text: title })])]),
        h('div', { class: 'modal__body' }, body),
        h('div', { class: 'modal__foot' }, actions),
      ]),
    ]);
    layer.addEventListener('click', (e) => {
      if (e.target === layer) layer.remove();
    });
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        layer.remove();
        document.removeEventListener('keydown', onKey);
      }
    };
    document.addEventListener('keydown', onKey);
    layer.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) document.removeEventListener('keydown', onKey);
    });
    host.appendChild(layer);
    window.setTimeout(() => layer.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true }), 40);
  };

  const openRename = (id: ProfileId, currentName: string): void => {
    const input = h('input', {
      type: 'text',
      class: 'profile-rename-input',
      value: currentName,
      maxlength: '24',
      'aria-label': t('Nouveau nom du profil', 'New profile name'),
      autocomplete: 'off',
    }) as HTMLInputElement;
    const form = h('form', { class: 'profile-rename-form' }, [
      h('label', { class: 'small dim', for: 'profile-rename-field', text: t('Nom du profil (24 caractères maximum)', 'Profile name (24 characters max)') }),
      input,
      h('div', { class: 'btn-row' }, [
        button(t('Annuler', 'Cancel'), 'ghost', () => host.querySelector('.profile-modal-layer')?.remove()),
        h('button', { class: 'btn primary profile-rename-save', type: 'submit', text: t('Enregistrer', 'Save') }),
      ]),
    ]);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!renameProfile(id, input.value)) {
        input.focus();
        return;
      }
      Audio.sfx('chime');
      render(t('Profil renommé.', 'Profile renamed.'));
    });
    input.id = 'profile-rename-field';
    modal(t('Renommer le profil', 'Rename profile'), [form], []);
  };

  const openDeleteConfirm = (id: ProfileId, name: string): void => {
    modal(
      t('Supprimer ce profil ?', 'Delete this profile?'),
      [
        h('p', {
          text: t(
            `Le profil « ${name} » et toutes ses données (sauvegardes, fins, succès, codex, chronos, statistiques, anomalies) seront effacés définitivement de ce navigateur.`,
            `Profile “${name}” and all its data (saves, endings, achievements, codex, stopwatches, statistics, anomalies) will be permanently erased from this browser.`,
          ),
        }),
        h('p', { class: 'small dim', text: t('Cette action est irréversible.', 'This action cannot be undone.') }),
      ],
      [
        button(t('Annuler', 'Cancel'), 'ghost', () => host.querySelector('.profile-modal-layer')?.remove()),
        button(t('Supprimer définitivement', 'Delete permanently'), 'danger profile-confirm-delete', () => {
          clearProfileStorage(id);
          void SaveSystem.clearProfileSaves(id);
          resetProfileMeta(id);
          if (getActiveProfileId() === id) setActiveProfile(1);
          Audio.sfx('switch');
          render(t(`Profil « ${name} » supprimé.`, `Profile “${name}” deleted.`));
        }),
      ],
    );
  };

  const openImportConfirm = (id: ProfileId, name: string, data: ProfileExportFile): void => {
    const savesCount = Array.isArray(data.saves) ? data.saves.length : 0;
    modal(
      t('Importer ce profil ?', 'Import this profile?'),
      [
        h('p', {
          text: t(
            `Le fichier « ${data.name || 'sans nom'} » (${savesCount} sauvegarde${savesCount > 1 ? 's' : ''}) va remplacer toutes les données du profil ${id} « ${name} ».`,
            `File “${data.name || 'unnamed'}” (${savesCount} save${savesCount > 1 ? 's' : ''}) will replace all data in profile ${id} “${name}”.`,
          ),
        }),
        h('p', { class: 'small dim', text: t('Les données actuelles de ce profil seront perdues.', 'This profile’s current data will be lost.') }),
      ],
      [
        button(t('Annuler', 'Cancel'), 'ghost', () => host.querySelector('.profile-modal-layer')?.remove()),
        button(t('Importer et remplacer', 'Import and replace'), 'primary profile-confirm-import', () => {
          clearProfileStorage(id);
          importProfileData(id, data.data);
          void SaveSystem.importSaves(id, Array.isArray(data.saves) ? data.saves : []).then((count) => {
            if (data.name) renameProfile(id, data.name);
            markProfileUsed(id);
            Audio.sfx('chime');
            render(t(`Profil importé : ${count} sauvegarde${count > 1 ? 's' : ''}.`, `Profile imported: ${count} save${count > 1 ? 's' : ''}.`));
          });
        }),
      ],
    );
  };

  const exportProfile = async (id: ProfileId, name: string, rerender: (status: string) => void): Promise<void> => {
    const payload: ProfileExportFile = {
      format: 'tlc-profile',
      version: 1,
      exportedAt: new Date().toISOString(),
      name,
      data: exportProfileData(id),
      saves: await SaveSystem.exportSaves(id),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safe = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || `profil-${id}`;
    a.href = url;
    a.download = `tlc-${safe}-profil-${id}.json`;
    a.className = 'profile-export-link';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    Audio.sfx('chime');
    rerender(t(`Profil « ${name} » exporté.`, `Profile “${name}” exported.`));
  };

  render();
}

/** Utilitaire de test : construit le même export qu'un clic sur Exporter. */
export async function buildProfileExport(id: ProfileId): Promise<ProfileExportFile> {
  return {
    format: 'tlc-profile',
    version: 1,
    exportedAt: new Date().toISOString(),
    name: getProfile(id).name,
    data: exportProfileData(id),
    saves: await SaveSystem.exportSaves(id),
  };
}

export function profileIdsForTest(): ProfileId[] {
  return [...PROFILE_IDS];
}
