import { useEffect, useState } from 'preact/hooks';
import { APP_VERSION, RELEASE_DATE } from '../config/version.js';
import { getMessages } from '../i18n/index.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { DeckMenu } from './DeckMenu.js';
import { HeroMapWheelOverlay } from './HeroMapWheelOverlay.js';
import { HudOverlay } from './HudOverlay.js';
import { MatchResultModal } from './MatchResultModal.js';
import { SelectionModals } from './SelectionModals.js';
import { ZoomedCardOverlay } from './ZoomedCardOverlay.js';

interface AppProps {
  controller: MatchController;
}

export function App({ controller }: AppProps) {
  const [snapshot, setSnapshot] = useState<ClientSnapshot>(() => controller.getSnapshot());
  const [isPortrait, setIsPortrait] = useState<boolean>(
    () => window.innerHeight > window.innerWidth * 1.05
  );
  const [dismissPortrait, setDismissPortrait] = useState(false);
  const t = getMessages(snapshot.locale);

  useEffect(() => {
    return controller.subscribe(setSnapshot);
  }, [controller]);

  useEffect(() => {
    const onResize = () => {
      const portrait = window.innerHeight > window.innerWidth * 1.05;
      setIsPortrait(portrait);
      if (!portrait) setDismissPortrait(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div class="ui-overlay-root">
      {isPortrait && !dismissPortrait && (
        <div class="portrait-guard">
          <div class="portrait-card">
            <h2>{t.rotateTitle}</h2>
            <p>{t.rotateHint}</p>
            <button type="button" class="ghost-btn" onClick={() => setDismissPortrait(true)}>
              {t.continuePortrait}
            </button>
          </div>
        </div>
      )}

      {snapshot.screen === 'MENU' ? (
        <DeckMenu snapshot={snapshot} controller={controller} />
      ) : (
        <>
          <HudOverlay snapshot={snapshot} controller={controller} />
          <ZoomedCardOverlay snapshot={snapshot} controller={controller} />
          <HeroMapWheelOverlay snapshot={snapshot} controller={controller} />
          <SelectionModals snapshot={snapshot} controller={controller} />
          <MatchResultModal snapshot={snapshot} controller={controller} />
        </>
      )}

      <div class="version-stamp" aria-label="Application version">
        {APP_VERSION} · {RELEASE_DATE}
      </div>
    </div>
  );
}
