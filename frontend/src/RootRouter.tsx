import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { boundedOffset } from '../../shared/daily';
import { googleAuthService, type GoogleUserProfile } from './game/googleAuth';
import { safeStorage } from './game/storage';

const LandingHub = lazy(() =>
  import('./components/LandingHub').then((m) => ({ default: m.LandingHub }))
);
const LiveOverlayStage916 = lazy(() =>
  import('./components/LiveOverlayStage916').then((m) => ({ default: m.LiveOverlayStage916 }))
);
const DailyTrial = lazy(() => import('./components/DailyTrial'));
const Drop1GameApp = lazy(() => import('./App'));

export type AppRouteMode = 'hub' | 'play' | 'live';

export interface ParsedUrlRoute {
  mode: AppRouteMode;
  room: string;
  bridge: string;
  demo: boolean;
}

export function parseUrlRoute(): ParsedUrlRoute {
  if (typeof window === 'undefined') {
    return { mode: 'hub', room: '', bridge: 'ws://localhost:8788', demo: true };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMode = (params.get('mode') || '').trim().toLowerCase();
  const room = (params.get('room') || '').trim();
  const bridgeParam = (params.get('bridge') || '').trim();
  const demoParam = params.get('demo');
  const autostart = params.get('autostart') === '1';

  const mode: AppRouteMode =
    rawMode === 'live' ? 'live' : rawMode === 'play' || autostart ? 'play' : 'hub';

  const demo = demoParam === '1' || (!room && !bridgeParam);
  return {
    mode,
    room,
    bridge: bridgeParam || 'ws://localhost:8788',
    demo,
  };
}

export function updateUrlMode(
  nextMode: AppRouteMode,
  liveOpts?: { room?: string; bridge?: string; demo?: boolean }
) {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('autostart');
    url.searchParams.delete('tab');
    if (nextMode === 'hub') {
      url.searchParams.delete('mode');
      url.searchParams.delete('room');
      url.searchParams.delete('bridge');
      url.searchParams.delete('demo');
    } else if (nextMode === 'play') {
      url.searchParams.set('mode', 'play');
      url.searchParams.delete('room');
      url.searchParams.delete('bridge');
      url.searchParams.delete('demo');
    } else if (nextMode === 'live') {
      url.searchParams.set('mode', 'live');
      if (liveOpts?.room) url.searchParams.set('room', liveOpts.room);
      if (liveOpts?.bridge) url.searchParams.set('bridge', liveOpts.bridge);
      if (liveOpts?.demo) url.searchParams.set('demo', '1');
    }
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore history API errors on restricted origins
  }
}

function resolveHubPlayerName(profile: GoogleUserProfile | null): string {
  const saved = safeStorage.getItem('phatroi_user_name');
  if (saved && saved.trim()) return saved.trim();
  if (profile?.name) return profile.name;
  const userId = safeStorage.getItem('phatroi_user');
  if (userId) return `Thợ Rèn #${userId.slice(-4)}`;
  return 'Thợ Rèn';
}

export function RootRouter() {
  const [route, setRoute] = useState<ParsedUrlRoute>(() => parseUrlRoute());
  const [dailyOpen, setDailyOpen] = useState(false);
  const [latency, setLatency] = useState(() =>
    boundedOffset(Number(safeStorage.getItem('phatroi_latency')))
  );
  const [googleUser, setGoogleUser] = useState<GoogleUserProfile | null>(() =>
    googleAuthService.getProfile()
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseUrlRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Initialize Google GSI SDK lazily on hub for optional cloud login
  useEffect(() => {
    if (route.mode !== 'hub') return;
    let active = true;
    googleAuthService.onLogin((profile) => {
      if (active) setGoogleUser(profile);
    });
    void googleAuthService.initGsi(
      () => safeStorage.getItem('phatroi_guest_save') || safeStorage.getItem('phatroi_save_v6') || '{}'
    );
    return () => {
      active = false;
    };
  }, [route.mode]);

  const handleHubGoogleLogin = useCallback(() => {
    googleAuthService.promptLogin();
  }, []);

  const handleStartDrop1 = useCallback(() => {
    setDailyOpen(false);
    updateUrlMode('play');
    setRoute((prev) => ({ ...prev, mode: 'play' }));
  }, []);

  const handleOpenLiveMode = useCallback(() => {
    setDailyOpen(false);
    setRoute((prev) => {
      const nextDemo = !prev.room && prev.bridge === 'ws://localhost:8788' ? true : prev.demo;
      updateUrlMode('live', {
        room: prev.room || undefined,
        bridge: prev.room ? prev.bridge : undefined,
        demo: nextDemo,
      });
      return { ...prev, mode: 'live', demo: nextDemo };
    });
  }, []);

  const handleReturnToHub = useCallback(() => {
    setDailyOpen(false);
    setGoogleUser(googleAuthService.getProfile());
    updateUrlMode('hub');
    setRoute((prev) => ({ ...prev, mode: 'hub' }));
  }, []);

  if (route.mode === 'live') {
    return (
      <div
        key="route-live"
        className="relative min-h-screen h-screen w-screen overflow-hidden bg-pt-ink text-pt-ivory"
      >
        <Suspense
          fallback={
            <div className="fixed inset-0 bg-pt-ink text-pt-ivory flex items-center justify-center font-tech text-xs tracking-[0.2em] uppercase">
              ĐANG KHỞI TẠO CHẾ ĐỘ TIKTOK LIVE 9:16...
            </div>
          }
        >
          <LiveOverlayStage916
            initialRoom={route.room}
            initialBridgeUrl={route.bridge}
            demoMode={route.demo}
            onExit={handleReturnToHub}
          />
        </Suspense>
      </div>
    );
  }

  if (route.mode === 'play') {
    return (
      <div key="route-play" className="relative min-h-screen w-screen bg-pt-ink text-pt-ivory">
        <Suspense
          fallback={
            <div className="fixed inset-0 bg-pt-ink text-pt-brass flex items-center justify-center font-tech text-xs tracking-[0.22em] uppercase">
              ĐANG NHÓM LÒ RÈN · PHÁ TRỜI...
            </div>
          }
        >
          <Drop1GameApp
            onReturnToHub={handleReturnToHub}
            onOpenLiveMode={handleOpenLiveMode}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <div key="route-hub" className="relative min-h-screen w-screen bg-pt-ink text-pt-ivory">
      <Suspense
        fallback={
          <div className="fixed inset-0 bg-pt-ink text-pt-brass flex items-center justify-center font-tech text-xs tracking-[0.22em] uppercase">
            PHÁ TRỜI · PHATROI.COM
          </div>
        }
      >
        <LandingHub
          onDaily={() => setDailyOpen(true)}
          onStartDrop1={handleStartDrop1}
          onOpenLiveMode={handleOpenLiveMode}
          googleProfile={googleUser}
          onGoogleLogin={handleHubGoogleLogin}
        />
      </Suspense>
      {dailyOpen && (
        <Suspense fallback={null}>
          <DailyTrial
            name={resolveHubPlayerName(googleUser)}
            latency={latency}
            close={() => setDailyOpen(false)}
            onLatency={(value) => {
              safeStorage.setItem('phatroi_latency', String(value));
              setLatency(value);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
