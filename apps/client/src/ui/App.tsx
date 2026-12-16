import { useEffect, useState } from 'preact/hooks';
import { soundManager } from '../audio/sound-manager.js';
import { APP_VERSION, RELEASE_DATE } from '../config/version.js';
import { getMessages } from '../i18n/index.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { DeckBuilderView } from './DeckBuilderView.js';
import { DeckMenu } from './DeckMenu.js';
import { HeroMapWheelOverlay } from './HeroMapWheelOverlay.js';
import { HudOverlay } from './HudOverlay.js';
import { MainMenu } from './MainMenu.js';
import { MatchResultModal } from './MatchResultModal.js';
import { MerchantsMarketView } from './MerchantsMarketView.js';
import { NarrativeDialogueOverlay } from './NarrativeDialogueOverlay.js';
import { SelectionModals } from './SelectionModals.js';
import { TutorialHub } from './TutorialHub.js';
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
  const [menuView, setMenuView] = useState<'TITLE' | 'QUICK_MATCH' | 'TUTORIAL' | 'DECK_BUILDER' | 'MARKET'>('TITLE');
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

  useEffect(() => {
    if (snapshot.screen !== 'MENU') return;
    const context =
      menuView === 'TUTORIAL'
        ? 'HUB'
        : menuView === 'DECK_BUILDER'
          ? 'DECK_BUILDER'
          : 'MENU';
    soundManager.setMusicContext(context);
    const unlockMenuAudio = () => {
      soundManager.startAmbientBgm(context);
    };
    window.addEventListener('pointerdown', unlockMenuAudio, { once: true });
    return () => window.removeEventListener('pointerdown', unlockMenuAudio);
  }, [snapshot.screen, menuView]);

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
        menuView === 'TITLE' ? (
          <MainMenu
            snapshot={snapshot}
            controller={controller}
            onOpenQuickMatch={() => setMenuView('QUICK_MATCH')}
            onOpenStory={() => setMenuView('TUTORIAL')}
            onOpenDeckBuilder={() => setMenuView('DECK_BUILDER')}
            onOpenMarket={() => setMenuView('MARKET')}
          />
        ) : menuView === 'TUTORIAL' ? (
          <TutorialHub
            snapshot={snapshot}
            controller={controller}
            onBackToTitle={() => setMenuView('TITLE')}
            onOpenMarket={() => setMenuView('MARKET')}
          />
        ) : menuView === 'DECK_BUILDER' ? (
          <DeckBuilderView
            snapshot={snapshot}
            controller={controller}
            onBackToTitle={() => setMenuView('TITLE')}
            onOpenMarket={() => setMenuView('MARKET')}
            onOpenStory={() => setMenuView('TUTORIAL')}
          />
        ) : menuView === 'MARKET' ? (
          <MerchantsMarketView
            snapshot={snapshot}
            controller={controller}
            onBackToTitle={() => setMenuView('TITLE')}
          />
        ) : (
          <DeckMenu
            snapshot={snapshot}
            controller={controller}
            onBackToTitle={() => setMenuView('TITLE')}
          />
        )
      ) : (
        <>
          <HudOverlay snapshot={snapshot} controller={controller} />
          <NarrativeDialogueOverlay snapshot={snapshot} controller={controller} />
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
