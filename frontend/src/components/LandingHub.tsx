import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play, Radio, Volume2, VolumeX } from 'lucide-react';
import { getApiBaseUrl } from '../game/apiBase';
import { soundEngine } from '../game/audio';
import { GoogleUserProfile } from '../game/googleAuth';
import { LeaderboardEntry, ServerBossState, serverSyncClient } from '../game/serverSync';
import { BentoTilt } from './BentoTilt';
import { ClickSpark, CountUp, DecryptedText } from './ReactBitsLite';
import { ChronicleRecord, TitleNavTab, TitlePagesOverlay } from './TitlePages';

// ==============================================================================
// PHÁ TRỜI · INTERACTIVE DROPS HUB (WARM INK & BASALT EDITORIAL EDITION)
// Palette: Charcoal Ink (#0d0b09), Basalt (#15120f), Parchment Ivory (#ece5d8),
//          Brushed Brass (#c8a25a), Cinnabar Lacquer (#b84231).
// Zero blue-black tint, zero cyber-neon gradients, zero heavy glassmorphism.
// ==============================================================================

export interface LandingHubProps {
  onDaily: () => void;
  onStartDrop1: () => void;
  onOpenLiveMode: () => void;
  googleProfile?: GoogleUserProfile | null;
  onGoogleLogin?: () => void;
}

const API_BASE_URL = getApiBaseUrl();

const FALLBACK_BOSS: ServerBossState = {
  success: false,
  vaultId: 1,
  name: 'Tầng I · Mái Vòm Thái Cổ',
  currentHp: 1_000_000,
  maxHp: 1_000_000,
  currentArmor: 250_000,
  maxArmor: 250_000,
  serverFurnaceHeat: 42,
  serverAnvilHp: 100,
  shatterUntil: 0,
  isShieldBroken: false,
  totalContributors: 128,
  serverTime: Date.now(),
};

const DROP2_ORACLE_TEASERS = [
  'Nếu trời đổ, ai sẽ gánh phần còn lại?',
  'Ngươi muốn phá phong ấn hay chỉ muốn đổi người giữ chìa khóa?',
  'Ta giữ vòm trời từ trước nhát búa đầu tiên. Ai sẽ giữ nó sau nhát cuối?',
];

function initialTab(): TitleNavTab {
  const tab = new URLSearchParams(window.location.search).get('tab');
  return tab === 'world' || tab === 'character' || tab === 'features' || tab === 'news' || tab === 'streamer' || tab === 'chronicle' ? tab : 'home';
}

const artBase = `${import.meta.env.BASE_URL}assets/art/`;

function DropBackdrop({ file }: { file: string }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 pointer-events-none">
      <img
        src={`${artBase}drops/${file}.webp`}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-y-0 right-0 h-full w-full object-cover object-[65%_center] sm:object-right"
      />
      <div className="absolute inset-0 bg-linear-to-r from-pt-ink via-pt-ink/90 via-72% to-pt-ink/35 sm:via-55% sm:to-pt-ink/10" />
      <div className="absolute inset-0 bg-linear-to-t from-pt-ink/95 via-transparent to-pt-ink/35" />
    </div>
  );
}

function formatCompactDamage(value: number): string {
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return Math.round(value).toLocaleString('vi-VN');
}

export const LandingHub: React.FC<LandingHubProps> = ({
  onDaily, onStartDrop1,
  onOpenLiveMode,
  googleProfile = null,
  onGoogleLogin,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const dropsSectionRef = useRef<HTMLElement | null>(null);
  const lastScrollTopRef = useRef<number>(0);

  // Smart scroll navbar state
  const [isNavVisible, setIsNavVisible] = useState<boolean>(true);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);

  // Web Audio 4-bar visualizer state wired to soundEngine
  const [isAudioActive, setIsAudioActive] = useState<boolean>(false);

  // Active informational/chronicle/streamer drawer tab
  const [activeTab, setActiveTab] = useState<TitleNavTab>(initialTab);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);

  // Live server data
  const [bossState, setBossState] = useState<ServerBossState>(FALLBACK_BOSS);
  const [isLiveServer, setIsLiveServer] = useState<boolean>(false);
  const [topLeaders, setTopLeaders] = useState<LeaderboardEntry[]>([]);
  const [chronicles, setChronicles] = useState<ChronicleRecord[]>([]);
  const [chroniclesLoading, setChroniclesLoading] = useState<boolean>(true);

  // Interactive Drop #02 teaser index
  const [teaserIndex, setTeaserIndex] = useState<number>(0);

  const splashBgSrc = `${artBase}celestial_splash_bg.webp`;
  const logoSrc = `${artBase}pha_troi_calligraphy_logo.webp`;

  // Fetch Live Sky Dome HP, Top 3 Leaderboard, and Chronicles on mount
  useEffect(() => {
    let cancelled = false;

    const loadLiveData = async () => {
      const [boss, leaders] = await Promise.all([
        serverSyncClient.fetchBossState(1),
        serverSyncClient.fetchLeaderboard(3),
      ]);

      if (!cancelled) {
        if (boss) {
          setBossState(boss);
          setIsLiveServer(true);
        }
        if (leaders.length > 0) {
          setTopLeaders(leaders.slice(0, 3));
        }
      }
    };

    const loadChronicles = async () => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(`${API_BASE_URL}/chronicles?limit=10`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { success?: boolean; chronicles?: ChronicleRecord[] };
          if (!cancelled && data && Array.isArray(data.chronicles)) {
            setChronicles(data.chronicles);
          }
        }
      } catch {
        // Safe empty fallback
      } finally {
        window.clearTimeout(timeoutId);
        if (!cancelled) setChroniclesLoading(false);
      }
    };

    loadLiveData();
    loadChronicles();

    return () => {
      cancelled = true;
    };
  }, []);

  // Smart scroll hide/show listener bound to LandingHub scroll container
  useEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;

    const onScroll = () => {
      const currentY = scroller.scrollTop;
      const lastY = lastScrollTopRef.current;

      setIsScrolled(currentY > 24);

      if (currentY <= 24) {
        setIsNavVisible(true);
      } else if (currentY > lastY + 8 && currentY > 80) {
        setIsNavVisible(false);
      } else if (currentY < lastY - 6) {
        setIsNavVisible(true);
      }

      lastScrollTopRef.current = currentY;
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  const handleToggleAudio = () => {
    if (!isAudioActive) {
      soundEngine.setMuted(false);
      soundEngine.unlockAudio();
      soundEngine.playStanceSwitch('R');
      setIsAudioActive(true);
    } else {
      const nowMuted = soundEngine.toggleMute();
      setIsAudioActive(!nowMuted);
    }
  };

  const handleEnterDrop1 = () => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    soundEngine.unlockAudio();
    soundEngine.playAnvilStrike('PERFECT', 'Q', false);
    window.setTimeout(() => {
      onStartDrop1();
    }, 220);
  };

  const handleOpenLive = () => {
    soundEngine.unlockAudio();
    soundEngine.playStanceSwitch('Q');
    onOpenLiveMode();
  };

  const handleOpenTab = useCallback((tab: TitleNavTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      try {
        const url = new URL(window.location.href);
        if (tab === 'home') {
          url.searchParams.delete('tab');
        } else {
          url.searchParams.set('tab', tab);
        }
        window.history.replaceState(
          window.history.state,
          '',
          `${url.pathname}${url.search}${url.hash}`
        );
      } catch {
        // Ignore restricted history API contexts
      }
    }
    if (tab !== 'home') {
      soundEngine.unlockAudio();
      soundEngine.playStanceSwitch('W');
    }
  }, []);

  // Keep tab overlay synchronized with browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setActiveTab(initialTab());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleScrollToDrops = () => {
    dropsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCycleOracleTeaser = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.unlockAudio();
    soundEngine.playStanceSwitch('E');
    setTeaserIndex((prev) => (prev + 1) % DROP2_ORACLE_TEASERS.length);
  };

  const currentHpRounded = Math.max(0, Math.round(bossState.currentHp));
  const hpRatio = bossState.maxHp > 0 ? Math.max(0, Math.min(1, bossState.currentHp / bossState.maxHp)) : 1;
  const hpPercent = hpRatio * 100;
  const armorRatio =
    bossState.maxArmor > 0 ? Math.max(0, Math.min(1, bossState.currentArmor / bossState.maxArmor)) : 0;
  const latestChronicle = chronicles[0];
  const latestChronicleName = latestChronicle?.vaultName ?? latestChronicle?.vault_name;
  const latestChronicleKiller = latestChronicle?.lastHitPlayer ?? latestChronicle?.last_hit_player;

  return (
    <div
      ref={scrollContainerRef}
      className={`fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-pt-ink text-pt-ivory select-none transition-opacity duration-200 ${
        isTransitioning ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Inline scoped keyframes for 4-bar Web Audio Visualizer (honors prefers-reduced-motion) */}
      <style>{`
        @keyframes pt-audio-bar {
          0%, 100% { transform: scaleY(0.28); }
          50% { transform: scaleY(1); }
        }
        .pt-bar-active {
          animation: pt-audio-bar 0.85s ease-in-out infinite;
          transform-origin: bottom;
        }
        @media (prefers-reduced-motion: reduce) {
          .pt-bar-active {
            animation: none !important;
            transform: scaleY(0.75) !important;
          }
        }
      `}</style>

      {/* ================================================================== */}
      {/* 1. SMART SCROLL-AWARE TOP NAVBAR                                   */}
      {/* ================================================================== */}
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-transform duration-200 ease-out motion-reduce:transition-none ${
          isNavVisible ? 'translate-y-0' : '-translate-y-full'
        } ${
          isScrolled
            ? 'border-b border-pt-hairline bg-pt-ink/95'
            : 'border-b border-transparent bg-gradient-to-b from-pt-ink/92 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          {/* Editorial Brand Mark */}
          <button
            type="button"
            onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex shrink-0 cursor-pointer items-center gap-2.5 border-none bg-transparent p-0 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-pt-hairline-strong bg-pt-stone font-display text-sm font-bold text-pt-brass-bright">
              破
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-sm font-bold tracking-[0.14em] text-pt-ivory-bright">
                PHÁ TRỜI
              </span>
              <span className="mt-0.5 font-tech text-[10px] uppercase tracking-[0.2em] text-pt-ash-muted">
                DROPS HUB
              </span>
            </span>
          </button>

          {/* Center Navigation */}
          <nav
            aria-label="Điều hướng chính Phá Trời"
            className="hidden items-center gap-7 font-tech text-xs uppercase tracking-[0.18em] md:flex"
          >
            <button
              type="button"
              onClick={handleScrollToDrops}
              className="pt-tactile cursor-pointer border-none bg-transparent p-0 text-pt-ivory-bright hover:text-pt-brass-bright"
            >
              Drops
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('chronicle')}
              className="pt-tactile cursor-pointer border-none bg-transparent p-0 text-pt-ash hover:text-pt-brass-bright"
            >
              Sử Ký
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('streamer')}
              className="pt-tactile cursor-pointer border-none bg-transparent p-0 text-pt-ash hover:text-pt-brass-bright"
            >
              Streamer Live
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('world')}
              className="pt-tactile cursor-pointer border-none bg-transparent p-0 text-pt-ash hover:text-pt-brass-bright"
            >
              Thế Giới
            </button>
          </nav>

          {/* Right Controls: Google ID + 4-Bar Audio Visualizer */}
          <div className="flex shrink-0 items-center gap-2.5">
            {googleProfile ? (
              <button
                type="button"
                onClick={handleEnterDrop1}
                className="pt-btn-bronze cursor-pointer px-3 py-1.5 font-tech text-xs text-pt-ivory"
                title="Tài khoản Phá Trời ID đã liên kết đám mây"
              >
                {googleProfile.avatar ? (
                  <img
                    src={googleProfile.avatar}
                    alt={googleProfile.name}
                    className="h-5 w-5 rounded-[3px] object-cover"
                  />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded-[3px] bg-pt-brass text-[11px] font-bold text-pt-ink">
                    {googleProfile.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-[120px] truncate tracking-wide sm:inline">
                  {googleProfile.name}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onGoogleLogin?.()}
                className="pt-btn-bronze cursor-pointer px-3 py-1.5 font-tech text-[11px] uppercase tracking-[0.14em]"
                title="Đăng nhập Google để lưu tiến độ đám mây"
              >
                Đăng Nhập ID
              </button>
            )}

            {/* 4-Bar Web Audio Visualizer Toggle */}
            <button
              type="button"
              onClick={handleToggleAudio}
              aria-label={isAudioActive ? 'Tắt âm thanh nền' : 'Bật âm thanh nền'}
              aria-pressed={isAudioActive}
              title={isAudioActive ? 'Âm thanh đang bật — nhấn để tắt' : 'Bật nhạc lò rèn'}
              className="pt-btn-bronze h-8 cursor-pointer px-2.5"
            >
              {isAudioActive ? (
                <Volume2 className="h-3.5 w-3.5 text-pt-brass-bright" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-pt-ash-muted" />
              )}
              <span className="flex h-3.5 items-end gap-[3px]" aria-hidden="true">
                {[0, 1, 2, 3].map((bar) => (
                  <span
                    key={bar}
                    className={`h-full w-[2px] rounded-[1px] transition-colors duration-150 ${
                      isAudioActive ? 'pt-bar-active bg-pt-brass-bright' : 'bg-pt-ash-muted/50'
                    }`}
                    style={
                      isAudioActive
                        ? { animationDelay: `${bar * 0.14}s` }
                        : { transform: 'scaleY(0.32)', transformOrigin: 'bottom' }
                    }
                  />
                ))}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ================================================================== */}
      {/* 2. HERO SECTION + LIVE SKY DOME STATUS BAR                         */}
      {/* ================================================================== */}
      <ClickSpark sparkColor={['#c8a25a', '#e0c184', '#b84231']} sparkCount={7} sparkRadius={24}>
        <section className="relative flex min-h-[86vh] flex-col justify-between overflow-hidden border-b border-pt-hairline pb-10 pt-24">
          {/* Crisp 2K WebP Splash Art — ZERO heavy MP4 videos */}
          <div className="pointer-events-none absolute inset-0 z-0 bg-pt-ink">
            <img
              src={splashBgSrc}
              alt="Toàn Dân Phá Trời - Vạn Cổ Đúc Thần Đài"
              className="h-[510px] w-full object-cover object-[70%_center] sm:h-full sm:object-[68%_center]"
              width={1920}
              height={1080}
              fetchPriority="high"
              loading="eager"
              decoding="async"
            />
            <div className="absolute inset-x-0 top-0 h-[510px] bg-linear-to-b from-transparent from-45% via-pt-ink/75 via-75% to-pt-ink sm:hidden" />
            {/* Warm charcoal ink gradient ensuring high-contrast typography on the left */}
            <div className="absolute inset-0 bg-linear-to-r from-pt-ink/95 via-pt-ink/78 to-pt-ink/10 sm:to-pt-ink/30 lg:from-pt-ink/82 lg:via-pt-ink/68 lg:to-transparent lg:to-80%" />
            <div
              className="absolute inset-0 hidden sm:block"
              style={{
                background:
                  'linear-gradient(180deg, rgba(13,11,9,0.42), transparent 30%, transparent 58%, #0d0b09 96%)',
              }}
            />
          </div>

          {/* Left-aligned Editorial Hero Block */}
          <div className="relative z-10 mx-auto my-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
            <div className="max-w-2xl space-y-5 text-left">
              {/* Typographic Eyebrow Line (No Pill Badge) */}
              <p className="pt-kicker text-balance sm:text-xs">
                PHATROI.COM · INTERACTIVE DROPS HUB · MÙA 2027
              </p>

              {/* Original Calligraphy Logo WebP */}
              <div className="pt-1">
                <img
                  src={logoSrc}
                  alt="Phá Trời"
                  width={800}
                  height={348}
                  className="pointer-events-none w-[240px] max-w-full select-none object-contain sm:w-[340px] md:w-[410px]"
                />
              </div>

              <h1 className="pt-heading-display text-2xl font-bold leading-tight sm:text-3xl md:text-4xl">
                Vạn Cổ Đúc Thần Đài — Một bầu trời chung, hàng ngàn nhát búa cùng giáng xuống.
              </h1>

              <p className="max-w-xl font-sans-vn text-sm leading-relaxed text-pt-ash sm:text-base">
                Xưởng tạo trải nghiệm tương tác cộng đồng trực tiếp trên trình duyệt. Vào ngay
                Drop #01 đập vỡ Mái Vòm Thiên Đạo hoặc mở khung dọc 9:16 kết nối trực tiếp phiên
                TikTok LIVE của bạn.
              </p>

              {/* Primary & Secondary CTAs (Warm brushed brass + smoked bronze) */}
              <div className="flex flex-col items-stretch gap-3 pt-2 sm:flex-row sm:items-center">
                <button
                  type="button"
                  data-start="true"
                  onClick={handleEnterDrop1}
                  disabled={isTransitioning}
                  className="pt-btn-brass cursor-pointer px-6 py-3.5 font-tech text-xs uppercase tracking-[0.16em] sm:text-sm"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>VÀO DROP #01 · PHÁ TRỜI</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenLive}
                  className="pt-btn-bronze cursor-pointer px-6 py-3.5 font-tech text-xs uppercase tracking-[0.16em] text-pt-ivory sm:text-sm"
                >
                  <Radio className="h-4 w-4 text-pt-cinnabar-bright" />
                  <span>CHẾ ĐỘ TIKTOK LIVE 9:16</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onDaily}
                className="pt-tactile inline-flex cursor-pointer items-center gap-3 border-none bg-transparent py-2 text-left font-semibold text-pt-brass-bright hover:text-pt-ivory-bright hover:underline"
              >
                Thiên Phạt mỗi ngày <span className="text-xs font-normal text-pt-ash">90 nhịp · Thi xếp hạng</span>
              </button>

              {/* Mobile Quick Nav Strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 font-tech text-[11px] uppercase tracking-[0.16em] text-pt-ash md:hidden">
                <button
                  type="button"
                  onClick={handleScrollToDrops}
                  className="cursor-pointer border-none bg-transparent p-0 text-pt-brass-bright"
                >
                  Drops
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTab('chronicle')}
                  className="cursor-pointer border-none bg-transparent p-0 text-pt-ash"
                >
                  Sử Ký
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTab('streamer')}
                  className="cursor-pointer border-none bg-transparent p-0 text-pt-ash"
                >
                  Streamer Live
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTab('world')}
                  className="cursor-pointer border-none bg-transparent p-0 text-pt-ash"
                >
                  Thế Giới
                </button>
              </div>
            </div>
          </div>

          {/* LIVE SKY DOME STATUS BAR (Open Editorial Ledger — Hairlines, No Boxed Card) */}
          <div className="relative z-10 mx-auto w-full max-w-7xl px-5 pt-6 sm:px-8">
            <div className="pt-hairline-y bg-pt-basalt/88 px-5 py-5 sm:px-6 sm:py-6">
              <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                {/* Sky Dome Name & Live HP Bar */}
                <div className="space-y-2.5 lg:col-span-7">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`h-2 w-2 rounded-[2px] ${
                          isLiveServer ? 'bg-pt-cinnabar-bright' : 'bg-pt-ash-muted'
                        }`}
                      />
                      <span className="pt-kicker">
                        {isLiveServer ? 'TRỰC TUYẾN TOÀN MÁY CHỦ' : 'DỮ LIỆU DỰ PHÒNG'} ·{' '}
                        {bossState.name}
                      </span>
                    </div>
                    <span className="pt-numeral text-xs text-pt-ash">
                      {hpPercent.toFixed(1)}% CÒN LẠI
                    </span>
                  </div>

                  {/* Live Remaining HP — starts immediately at live value, smoothly animates subsequent deltas */}
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="pt-numeral text-2xl font-bold tracking-tight text-pt-ivory-bright sm:text-3xl">
                      <CountUp
                        key={isLiveServer ? 'live-hp' : 'fallback-hp'}
                        to={currentHpRounded}
                        from={currentHpRounded}
                        duration={0.5}
                      />
                    </span>
                    <span className="pt-numeral text-xs uppercase tracking-wider text-pt-ash-muted">
                      / {bossState.maxHp.toLocaleString('en-US')} HP VÒM TRỜI
                    </span>
                  </div>

                  {/* Crisp 4px Cinnabar-to-Brass HP Progress Line (Zero Neon Glow) */}
                  <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-pt-stone-deep">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.max(0, Math.min(100, hpPercent))}%`,
                        background: 'linear-gradient(90deg, #b84231 0%, #c8a25a 100%)',
                      }}
                    />
                  </div>
                </div>

                {/* Right Editorial Ledger: Contributors + Top 3 Leaderboard */}
                <div className="space-y-2 lg:col-span-5 lg:border-l lg:border-pt-hairline lg:pl-6">
                  <div className="flex items-center justify-between font-tech text-[11px] uppercase tracking-[0.16em] text-pt-ash-muted">
                    <span>TOP THỢ RÈN GÓP LỰC</span>
                    <span>
                      <CountUp
                        key={isLiveServer ? 'live-contrib' : 'fallback-contrib'}
                        to={bossState.totalContributors}
                        from={bossState.totalContributors}
                        duration={0.5}
                        className="font-bold text-pt-brass-bright"
                      />{' '}
                      THỢ RÈN
                    </span>
                  </div>

                  {topLeaders.length > 0 ? (
                    <ol className="space-y-1 font-tech text-xs">
                      {topLeaders.map((entry, idx) => (
                        <li
                          key={entry.player_id || idx}
                          className="flex items-center justify-between gap-2 text-pt-ash"
                        >
                          <span className="truncate">
                            <span className="mr-2 text-pt-brass">0{idx + 1}</span>
                            <span className="text-pt-ivory">{entry.player_name}</span>
                          </span>
                          <span className="pt-numeral shrink-0 text-pt-ash-muted">
                            {formatCompactDamage(entry.total_damage)} DMG
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs leading-relaxed text-pt-ash-muted">
                      Bảng phong thần đang đồng bộ — vào Drop #01 để ghi danh sát thương đầu tiên.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================== */}
        {/* 3. ASYMMETRIC EDITORIAL BENTO DROPS GRID                           */}
        {/* ================================================================== */}
        <section
          ref={dropsSectionRef}
          id="drops-grid"
          className="mx-auto max-w-7xl space-y-9 px-5 py-16 sm:px-8 sm:py-20"
        >
          {/* Left-aligned Editorial Section Header */}
          <div className="max-w-2xl space-y-2">
            <p className="pt-kicker">
              MỤC LỤC DROPS · PHATROI.COM
            </p>
            <h2 className="pt-heading-display text-2xl font-bold sm:text-3xl">
              Các Trải Nghiệm Tương Tác Đang Mở &amp; Sắp Ra Mắt
            </h2>
            <p className="text-sm leading-relaxed text-pt-ash">
              Mỗi Drop là một sân chơi cộng đồng độc lập dùng chung Phá Trời ID và hệ thống Thiên
              Đạo Sử Ký.
            </p>
          </div>

          {/* ROW 1: PRIMARY FEATURED SPREAD — DROP #01 · TOÀN DÂN PHÁ TRỜI */}
          <BentoTilt
            maxTiltDeg={3}
            onClick={handleEnterDrop1}
            role="button"
            tabIndex={0}
            ariaLabel="Vào Drop 01 Toàn Dân Phá Trời"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleEnterDrop1();
              }
            }}
            className="pt-tactile group relative cursor-pointer overflow-hidden rounded-[5px] border border-pt-hairline-strong bg-pt-basalt hover:border-pt-brass"
          >
            <div className="grid min-h-[340px] grid-cols-1 lg:grid-cols-12">
              {/* Left Editorial Content */}
              <div className="relative z-10 flex flex-col justify-between gap-6 p-6 sm:p-9 lg:col-span-7">
                <div className="space-y-3">
                  <p className="font-tech text-[11px] font-bold uppercase tracking-[0.2em] text-pt-cinnabar-bright">
                    DROP #01 · ĐANG MỞ TRỰC TUYẾN · CO-OP BOSS RAID
                  </p>
                  <h3 className="pt-heading-display text-2xl font-bold sm:text-4xl">
                    Toàn Dân Phá Trời
                  </h3>
                  <p className="max-w-xl text-sm leading-relaxed text-pt-ash">
                    Đấu trường rèn búa canh nhịp 100 BPM cùng hàng trăm thợ rèn trực tuyến. Chọn
                    Tứ Đại Môn Phái, thi triển tuyệt kỹ Q W E R, phá vỡ hộ giáp và khắc tên vào
                    Thiên Đạo Sử Ký.
                  </p>
                </div>

                {/* Embedded Live Telemetry Line */}
                <div className="space-y-3 border-t border-pt-hairline pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-tech text-xs">
                    <span className="text-pt-ivory">
                      {bossState.name} ·{' '}
                      <strong className="pt-numeral text-pt-brass-bright">
                        <CountUp
                          key={isLiveServer ? 'live-card-hp' : 'fallback-card-hp'}
                          to={currentHpRounded}
                          from={currentHpRounded}
                          duration={0.5}
                        />
                      </strong>{' '}
                      HP
                    </span>
                    <span className="pt-numeral text-pt-ash-muted">
                      {bossState.isShieldBroken
                        ? 'HỘ GIÁP ĐÃ VỠ'
                        : `GIÁP ${Math.round(armorRatio * 100)}%`}{' '}
                      · {bossState.totalContributors.toLocaleString('vi-VN')} THỢ RÈN
                    </span>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-pt-stone-deep">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, hpPercent))}%`,
                        background: 'linear-gradient(90deg, #b84231 0%, #c8a25a 100%)',
                      }}
                    />
                  </div>

                  <div className="inline-flex items-center gap-2 pt-1 font-tech text-xs font-bold uppercase tracking-[0.16em] text-pt-brass group-hover:text-pt-brass-bright">
                    <span>KHAI TRẬN NGAY</span>
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                </div>
              </div>

              {/* Raid key art with live vault health */}
              <div className="relative aspect-video border-t border-pt-hairline bg-pt-ink lg:col-span-5 lg:aspect-auto lg:border-l lg:border-t-0">
                <img
                  src={`${artBase}drops/drop01_boss_raid.webp`}
                  alt="Các thợ rèn đồng loạt giơ búa phá vòm trời"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-pt-ink to-transparent to-35%" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between font-tech text-[11px] uppercase tracking-[0.15em] text-pt-ivory">
                  <span>TRẠNG THÁI VÒM TRỜI</span>
                  <span className="pt-numeral text-pt-brass-bright">{hpPercent.toFixed(1)}% HP</span>
                </div>
              </div>
            </div>
          </BentoTilt>

          {/* ROW 2: ASYMMETRIC 12-COL BENTO GRID (7 COLS LEFT + 5 COLS RIGHT STACK) */}
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            {/* CARD 2 (7 COLS): STREAMER ENGINE · TIKTOK LIVE 9:16 */}
            <BentoTilt
              maxTiltDeg={3}
              className="pt-tactile relative isolate flex flex-col justify-between gap-6 overflow-hidden rounded-[5px] border border-pt-hairline bg-pt-basalt p-6 hover:border-pt-hairline-strong sm:p-8 lg:col-span-7"
            >
              <DropBackdrop file="drop_streamer_916" />
              <div className="max-w-[88%] space-y-4 sm:max-w-[66%]">
                <p className="pt-kicker">
                  CÔNG CỤ PHÁT SÓNG · OBS 1080×1920 · SAFE ZONE
                </p>
                <h3 className="pt-heading-display text-2xl font-bold sm:text-3xl">
                  Streamer Engine <span className="block">TikTok Live 9:16</span>
                </h3>
                <p className="text-sm leading-relaxed text-pt-ash">
                  Biến phiên livestream thành trận công thành thời gian thực. Gắn trực tiếp làm
                  Browser Source 1080×1920 trên OBS hoặc TikTok LIVE Studio — khán giả gõ{' '}
                  <span className="font-tech text-pt-ivory-bright">1–4</span> chọn môn phái, thả tim
                  tích cộng hưởng, tặng quà triệu hồi Thiên Lôi mang tên chính họ trên bầu trời.
                </p>

                {/* Crisp Editorial Spec Strip */}
                <div className="grid grid-cols-1 gap-3 border-t border-pt-hairline pt-4 text-xs">
                  <div>
                    <p className="font-tech uppercase tracking-wider text-pt-brass">Khung 9:16</p>
                    <p className="mt-1 text-pt-ash">
                      Chừa 35% vùng an toàn tránh che khung chat &amp; nút tim TikTok.
                    </p>
                  </div>
                  <div>
                    <p className="font-tech uppercase tracking-wider text-pt-brass">Chống Lag OBS</p>
                    <p className="mt-1 text-pt-ash">
                      Gộp lượt tim mỗi 250 ms. Quà theo chuỗi chỉ tính phần tăng thêm.
                    </p>
                  </div>
                  <div>
                    <p className="font-tech uppercase tracking-wider text-pt-brass">Chạy Thử Ngay</p>
                    <p className="mt-1 text-pt-ash">
                      Tích hợp Demo Simulator giả lập viewer ngay trên trình duyệt.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleOpenLive}
                  className="pt-btn-brass cursor-pointer px-5 py-2.5 font-tech text-xs uppercase tracking-[0.15em]"
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>Mở Chế Độ Live 9:16</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenTab('streamer')}
                  className="pt-btn-bronze cursor-pointer px-4 py-2.5 font-tech text-xs uppercase tracking-[0.14em]"
                >
                  Hướng Dẫn Cài OBS
                </button>
              </div>
            </BentoTilt>

            {/* RIGHT STACK (5 COLS): CARD 3 + CARD 4 */}
            <div className="flex flex-col gap-5 lg:col-span-5">
              {/* CARD 3: DROP #02 · CÃI NHAU VỚI THIÊN ĐẠO AI */}
              <BentoTilt
                maxTiltDeg={3}
                className="pt-tactile relative isolate flex flex-1 flex-col justify-between gap-4 overflow-hidden rounded-[5px] border border-pt-hairline bg-pt-basalt p-6 hover:border-pt-hairline-strong"
              >
                <DropBackdrop file="drop02_ai_oracle" />
                <div className="max-w-[82%] space-y-2.5 sm:max-w-[70%]">
                  <p className="pt-kicker">
                    DROP #02 · SẮP RA MẮT · ĐẤU TRÍ AI
                  </p>
                  <h3 className="pt-heading-display text-xl font-bold">
                    Đối chất với Thiên Đạo
                  </h3>

                  {/* Interactive DecryptedText Teaser Box */}
                  <div className="border-l-2 border-pt-brass/75 py-1 pl-3.5">
                    <p className="pt-prose-vn min-h-[3.2rem] text-xs italic sm:text-sm">
                      “
                      <DecryptedText
                        key={teaserIndex}
                        text={DROP2_ORACLE_TEASERS[teaserIndex]}
                        animateOn="mount"
                        speed={24}
                        sequential
                      />
                      ”
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-pt-hairline pt-2.5">
                  <span className="text-balance font-tech text-[11px] uppercase tracking-[0.12em] text-pt-ash">
                    KHAI MỞ SAU KHI VỠ TẦNG I
                  </span>
                  <button
                    type="button"
                    onClick={handleCycleOracleTeaser}
                    className="pt-tactile shrink-0 cursor-pointer border-none bg-transparent p-0 font-tech text-xs font-semibold uppercase tracking-[0.12em] text-pt-brass hover:text-pt-brass-bright"
                  >
                    Đổi câu hỏi →
                  </button>
                </div>
              </BentoTilt>

              {/* CARD 4: THIÊN ĐẠO SỬ KÝ (CHRONICLE) */}
              <BentoTilt
                maxTiltDeg={3}
                onClick={() => handleOpenTab('chronicle')}
                role="button"
                tabIndex={0}
                ariaLabel="Mở Thiên Đạo Sử Ký"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenTab('chronicle');
                  }
                }}
                className="pt-tactile group relative isolate flex flex-1 cursor-pointer flex-col justify-between gap-4 overflow-hidden rounded-[5px] border border-pt-hairline bg-pt-basalt p-6 hover:border-pt-hairline-strong"
              >
                <DropBackdrop file="drop_chronicles" />
                <div className="max-w-[82%] space-y-2.5 sm:max-w-[70%]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-tech text-[11px] uppercase tracking-[0.16em]">
                    <span className="text-pt-brass">THIÊN ĐẠO SỬ KÝ</span>
                    <span className="pt-numeral text-pt-ash">
                      {chroniclesLoading ? 'ĐANG TẢI...' : `${chronicles.length} KỶ LỤC`}
                    </span>
                  </div>

                  <h3 className="pt-heading-display text-xl font-bold">
                    Biên Niên Sử Các Tầng Trời Sụp Đổ
                  </h3>

                  {latestChronicle ? (
                    <p className="text-xs leading-relaxed text-pt-ash sm:text-sm">
                      Mới nhất: <strong className="text-pt-ivory-bright">{latestChronicleName}</strong>{' '}
                      đã bị kết liễu bởi{' '}
                      <strong className="text-pt-brass-bright">{latestChronicleKiller}</strong>.
                    </p>
                  ) : (
                    <p className="text-xs leading-relaxed text-pt-ash sm:text-sm">
                      Mái Vòm Tầng I vẫn đang đứng vững. Người tung nhát búa cuối cùng sẽ được lưu
                      danh vĩnh viễn trên bia đá toàn máy chủ.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-pt-hairline pt-2.5 font-tech text-xs font-semibold uppercase tracking-[0.14em] text-pt-brass group-hover:text-pt-brass-bright">
                  <span>Mở Toàn Bộ Sử Ký</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </div>
              </BentoTilt>
            </div>
          </div>
        </section>
      </ClickSpark>

      {/* ================================================================== */}
      {/* 4. EDITORIAL FOOTER                                                */}
      {/* ================================================================== */}
      <footer className="border-t border-pt-hairline bg-pt-ink">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-5 py-8 font-tech text-xs text-pt-ash-muted sm:px-8 md:flex-row md:items-center">
          <div className="space-y-1">
            <p className="uppercase tracking-[0.12em] text-pt-ash">
              PHÁ TRỜI · PHATROI.COM — XƯỞNG TƯƠNG TÁC CỘNG ĐỒNG
            </p>
            <p>Phím Cách / Chạm màn hình: Nện Búa Rèn · Q W E R: 4 Tuyệt Kỹ Môn Phái</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 uppercase tracking-[0.12em]">
            <button
              type="button"
              onClick={() => handleOpenTab('character')}
              className="pt-tactile cursor-pointer border-none bg-transparent p-0 text-inherit hover:text-pt-brass-bright"
            >
              Nhân Vật
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('features')}
              className="pt-tactile cursor-pointer border-none bg-transparent p-0 text-inherit hover:text-pt-brass-bright"
            >
              Tính Năng
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('news')}
              className="pt-tactile cursor-pointer border-none bg-transparent p-0 text-inherit hover:text-pt-brass-bright"
            >
              Tin Tức
            </button>
            <a
              href="./privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="pt-tactile hover:text-pt-brass-bright"
            >
              Bảo Mật
            </a>
            <a
              href="./terms.html"
              target="_blank"
              rel="noopener noreferrer"
              className="pt-tactile hover:text-pt-brass-bright"
            >
              Điều Khoản
            </a>
          </div>
        </div>
      </footer>

      {/* ================================================================== */}
      {/* 5. OVERLAY DRAWER (SỬ KÝ, STREAMER LIVE, THẾ GIỚI, NHÂN VẬT, ...)  */}
      {/* ================================================================== */}
      <TitlePagesOverlay
        activeTab={activeTab}
        onSelectTab={handleOpenTab}
        onStartGame={handleEnterDrop1}
        onOpenLiveMode={handleOpenLive}
        chronicles={chronicles}
        chroniclesLoading={chroniclesLoading}
      />
    </div>
  );
};

export default LandingHub;
