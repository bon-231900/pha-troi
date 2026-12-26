import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play, Radio, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { GoogleUserProfile } from '../game/googleAuth';
import { LeaderboardEntry, ServerBossState, serverSyncClient } from '../game/serverSync';
import { BentoTilt } from './BentoTilt';
import { ClickSpark, CountUp, DecryptedText } from './ReactBitsLite';
import { ChronicleRecord, TitleNavTab, TitlePagesOverlay } from './TitlePages';

// ==============================================================================
// PHÁ TRỜI · INTERACTIVE DROPS HUB (PHASE 1 — ANTI-AI EDITORIAL EDITION)
// Palette: Deep Obsidian (#060914 / #0c101a), Antique Brass (#d4a24c), Ember (#c85a2b)
// Zero cyber-neon gradients, zero heavy glassmorphism blur, zero MP4 videos.
// ==============================================================================

export interface LandingHubProps {
  onDaily: () => void;
  onStartDrop1: () => void;
  onOpenLiveMode: () => void;
  googleProfile?: GoogleUserProfile | null;
  onGoogleLogin?: () => void;
}

const API_BASE_URL = 'https://phatroi-api.beanbinh2000.workers.dev/api';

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
      <div className="absolute inset-0 bg-linear-to-r from-[#080c15] via-[#080c15]/90 via-72% to-[#080c15]/35 sm:via-55% sm:to-[#080c15]/5" />
      <div className="absolute inset-0 bg-linear-to-t from-[#080c15]/95 via-transparent to-[#080c15]/30" />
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

  const handleOpenTab = (tab: TitleNavTab) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    if (tab === 'home') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    window.history.replaceState(null, '', url);
    if (tab !== 'home') {
      soundEngine.unlockAudio();
      soundEngine.playStanceSwitch('W');
    }
  };

  const handleScrollToDrops = () => {
    dropsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCycleOracleTeaser = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.unlockAudio();
    soundEngine.playStanceSwitch('E');
    setTeaserIndex((prev) => (prev + 1) % DROP2_ORACLE_TEASERS.length);
  };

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
      className={`fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-[#060914] text-[#ece8df] select-none transition-opacity duration-200 ${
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
            ? 'bg-[#060914]/96 border-b border-[#1f2636]'
            : 'bg-gradient-to-b from-[#060914]/90 to-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          {/* Editorial Brand Mark */}
          <button
            type="button"
            onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 bg-transparent border-none p-0 cursor-pointer text-left shrink-0"
          >
            <span className="w-8 h-8 rounded-[4px] border border-[#d4a24c]/60 bg-[#0c101a] flex items-center justify-center font-display font-bold text-sm text-[#d4a24c]">
              破
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display font-bold text-sm tracking-[0.14em] text-[#ece8df]">
                PHÁ TRỜI
              </span>
              <span className="text-[10px] font-tech tracking-[0.2em] text-[#8c8a84] uppercase mt-0.5">
                DROPS HUB
              </span>
            </span>
          </button>

          {/* Center Navigation */}
          <nav
            aria-label="Điều hướng chính Phá Trời"
            className="hidden md:flex items-center gap-7 text-xs font-tech tracking-[0.18em] uppercase"
          >
            <button
              type="button"
              onClick={handleScrollToDrops}
              className="text-[#ece8df] hover:text-[#d4a24c] transition-colors duration-150 cursor-pointer bg-transparent border-none p-0"
            >
              Drops
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('chronicle')}
              className="text-[#b5b0a4] hover:text-[#d4a24c] transition-colors duration-150 cursor-pointer bg-transparent border-none p-0"
            >
              Sử Ký
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('streamer')}
              className="text-[#b5b0a4] hover:text-[#d4a24c] transition-colors duration-150 cursor-pointer bg-transparent border-none p-0"
            >
              Streamer Live
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('world')}
              className="text-[#b5b0a4] hover:text-[#d4a24c] transition-colors duration-150 cursor-pointer bg-transparent border-none p-0"
            >
              Thế Giới
            </button>
          </nav>

          {/* Right Controls: Google ID + 4-Bar Audio Visualizer */}
          <div className="flex items-center gap-3 shrink-0">
            {googleProfile ? (
              <button
                type="button"
                onClick={handleEnterDrop1}
                className="flex items-center gap-2 px-3 py-1.5 rounded-[4px] bg-[#0c101a] border border-[#d4a24c]/45 hover:border-[#d4a24c] text-xs font-tech text-[#ece8df] transition-colors duration-150 cursor-pointer"
                title="Tài khoản Phá Trời ID đã liên kết đám mây"
              >
                {googleProfile.avatar ? (
                  <img
                    src={googleProfile.avatar}
                    alt={googleProfile.name}
                    className="w-5 h-5 rounded-[3px] object-cover"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-[3px] bg-[#d4a24c] text-[#060914] font-bold flex items-center justify-center text-[11px]">
                    {googleProfile.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[120px] truncate tracking-wide">
                  {googleProfile.name}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onGoogleLogin?.()}
                className="px-3 py-1.5 rounded-[4px] bg-[#0c101a] hover:bg-[#141a29] border border-[#2a3245] hover:border-[#d4a24c]/55 text-[11px] font-tech font-semibold tracking-[0.14em] uppercase text-[#ece8df] transition-colors duration-150 cursor-pointer"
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
              className="h-8 px-2.5 rounded-[4px] bg-[#0c101a] hover:bg-[#141a29] border border-[#2a3245] hover:border-[#d4a24c]/55 flex items-center gap-2 cursor-pointer transition-colors duration-150"
            >
              {isAudioActive ? (
                <Volume2 className="w-3.5 h-3.5 text-[#d4a24c]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#7e7c76]" />
              )}
              <span className="flex items-end gap-[3px] h-3.5" aria-hidden="true">
                {[0, 1, 2, 3].map((bar) => (
                  <span
                    key={bar}
                    className={`w-[2px] h-full rounded-[1px] transition-colors duration-150 ${
                      isAudioActive ? 'bg-[#d4a24c] pt-bar-active' : 'bg-[#4b5162]'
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
      <ClickSpark sparkColor={['#d4a24c', '#e6be72', '#c85a2b']} sparkCount={7} sparkRadius={24}>
        <section className="relative min-h-[86vh] flex flex-col justify-between pt-24 pb-10 overflow-hidden border-b border-[#1f2636]">
          {/* Crisp 2K WebP Splash Art — ZERO heavy MP4 videos */}
          <div className="absolute inset-0 z-0 pointer-events-none bg-[#060914]">
            <img
              src={splashBgSrc}
              alt="Toàn Dân Phá Trời - Vạn Cổ Đúc Thần Đài"
              className="w-full h-[510px] sm:h-full object-cover object-[70%_center] sm:object-[68%_center]"
              width={1920}
              height={1080}
              fetchPriority="high"
              loading="eager"
              decoding="async"
            />
            <div className="absolute inset-x-0 top-0 h-[510px] bg-linear-to-b from-transparent from-45% via-[#060914]/75 via-75% to-[#060914] sm:hidden" />
            {/* Editorial obsidian ink gradient ensuring high-contrast typography on the left */}
            <div className="absolute inset-0 bg-linear-to-r from-[#060914]/95 via-[#060914]/75 to-[#060914]/10 sm:to-[#060914]/30 lg:from-[#060914]/75 lg:via-[#060914]/70 lg:to-transparent lg:to-80%" />
            <div
              className="absolute inset-0 hidden sm:block"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6,9,20,0.4), transparent 30%, transparent 58%, #060914 96%)',
              }}
            />
          </div>

          {/* Left-aligned Editorial Hero Block */}
          <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-8 my-auto py-8 sm:py-12">
            <div className="max-w-2xl space-y-5 text-left">
              {/* Typographic Eyebrow Line (No Pill Badge) */}
              <p className="text-balance text-[11px] sm:text-xs font-tech tracking-[0.22em] text-[#d4a24c] uppercase">
                PHATROI.COM · INTERACTIVE DROPS HUB · MÙA 2027
              </p>

              {/* Original Calligraphy Logo WebP */}
              <div className="pt-1">
                <img
                  src={logoSrc}
                  alt="Phá Trời"
                  width={800}
                  height={348}
                  className="w-[240px] sm:w-[340px] md:w-[410px] max-w-full object-contain select-none pointer-events-none"
                />
              </div>

              <h1 className="text-balance font-display text-2xl sm:text-3xl md:text-4xl font-bold text-[#ece8df] leading-tight">
                Vạn Cổ Đúc Thần Đài — Một bầu trời chung, hàng ngàn nhát búa cùng giáng xuống.
              </h1>

              <p className="text-sm sm:text-base text-[#b5b0a4] leading-relaxed max-w-xl font-sans-vn">
                Xưởng tạo trải nghiệm tương tác cộng đồng trực tiếp trên trình duyệt. Vào ngay
                Drop #01 đập vỡ Mái Vòm Thiên Đạo hoặc mở khung dọc 9:16 kết nối trực tiếp phiên
                TikTok LIVE của bạn.
              </p>

              {/* Primary & Secondary CTAs (Crisp 4px radius, solid obsidian + antique brass) */}
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={handleEnterDrop1}
                  disabled={isTransitioning}
                  className="px-6 py-3.5 rounded-[4px] bg-[#d4a24c] hover:bg-[#e6be72] text-[#060914] text-xs sm:text-sm font-tech font-bold tracking-[0.16em] uppercase transition-colors duration-150 cursor-pointer inline-flex items-center justify-center gap-2.5"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>VÀO DROP #01 · PHÁ TRỜI</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenLive}
                  className="px-6 py-3.5 rounded-[4px] bg-[#0c101a] hover:bg-[#141a29] border border-[#d4a24c]/50 hover:border-[#d4a24c] text-[#ece8df] text-xs sm:text-sm font-tech font-semibold tracking-[0.16em] uppercase transition-colors duration-150 cursor-pointer inline-flex items-center justify-center gap-2.5"
                >
                  <Radio className="w-4 h-4 text-[#c85a2b]" />
                  <span>CHẾ ĐỘ TIKTOK LIVE 9:16</span>
                </button>
              </div>

              <button type="button" onClick={onDaily} className="text-left inline-flex gap-3 items-center text-[#f2c376] py-2 font-semibold cursor-pointer hover:underline">
                Thiên Phạt mỗi ngày <span className="text-xs text-[#c9c5bd]">90 nhịp · Thi xếp hạng</span>
              </button>

              {/* Mobile Quick Nav Strip */}
              <div className="flex md:hidden flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[11px] font-tech tracking-[0.16em] uppercase text-[#b5b0a4]">
                <button
                  type="button"
                  onClick={handleScrollToDrops}
                  className="bg-transparent border-none p-0 text-[#d4a24c] cursor-pointer"
                >
                  Drops
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTab('chronicle')}
                  className="bg-transparent border-none p-0 text-[#b5b0a4] cursor-pointer"
                >
                  Sử Ký
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTab('streamer')}
                  className="bg-transparent border-none p-0 text-[#b5b0a4] cursor-pointer"
                >
                  Streamer Live
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTab('world')}
                  className="bg-transparent border-none p-0 text-[#b5b0a4] cursor-pointer"
                >
                  Thế Giới
                </button>
              </div>
            </div>
          </div>

          {/* LIVE SKY DOME STATUS BAR (Editorial Ledger — No Stat-Card Spam) */}
          <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-8 pt-6">
            <div className="border-t border-[#d4a24c]/35 bg-[#0c101a]/95 rounded-[6px] border-x border-b border-x-[#1f2636] border-b-[#1f2636] p-5 sm:p-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                {/* Sky Dome Name & Live HP Bar */}
                <div className="lg:col-span-7 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-2 h-2 rounded-[2px] ${
                          isLiveServer ? 'bg-[#c85a2b]' : 'bg-[#7e7c76]'
                        }`}
                      />
                      <span className="text-[11px] font-tech tracking-[0.18em] text-[#d4a24c] uppercase">
                        {isLiveServer ? 'TRỰC TUYẾN TOÀN MÁY CHỦ' : 'DỮ LIỆU DỰ PHÒNG'} ·{' '}
                        {bossState.name}
                      </span>
                    </div>
                    <span className="text-xs font-tech text-[#8c8a84]">
                      {hpPercent.toFixed(1)}% CÒN LẠI
                    </span>
                  </div>

                  {/* Live Remaining HP with CountUp */}
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-tech text-2xl sm:text-3xl font-bold text-[#ece8df] tracking-tight">
                      <CountUp to={Math.max(0, Math.round(bossState.currentHp))} duration={1.1} />
                    </span>
                    <span className="text-xs font-tech text-[#7e7c76] uppercase tracking-wider">
                      / {bossState.maxHp.toLocaleString('en-US')} HP VÒM TRỜI
                    </span>
                  </div>

                  {/* Crisp 4px Ember-to-Brass HP Progress Line (Zero Neon Glow) */}
                  <div className="w-full h-1.5 bg-[#1a2030] rounded-[2px] overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.max(0, Math.min(100, hpPercent))}%`,
                        background: 'linear-gradient(90deg, #c85a2b 0%, #d4a24c 100%)',
                      }}
                    />
                  </div>
                </div>

                {/* Right Editorial Ledger: Contributors + Top 3 Leaderboard */}
                <div className="lg:col-span-5 lg:border-l lg:border-[#1f2636] lg:pl-6 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-tech tracking-[0.16em] uppercase text-[#8c8a84]">
                    <span>TOP THỢ RÈN GÓP LỰC</span>
                    <span>
                      <CountUp
                        to={bossState.totalContributors}
                        duration={0.9}
                        className="text-[#d4a24c] font-bold"
                      />{' '}
                      THỢ RÈN
                    </span>
                  </div>

                  {topLeaders.length > 0 ? (
                    <ol className="space-y-1 text-xs font-tech">
                      {topLeaders.map((entry, idx) => (
                        <li
                          key={entry.player_id || idx}
                          className="flex items-center justify-between gap-2 text-[#b5b0a4]"
                        >
                          <span className="truncate">
                            <span className="text-[#d4a24c] mr-2">0{idx + 1}</span>
                            <span className="text-[#ece8df]">{entry.player_name}</span>
                          </span>
                          <span className="text-[#8c8a84] shrink-0">
                            {formatCompactDamage(entry.total_damage)} DMG
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-[#8c8a84] leading-relaxed">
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
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-8"
        >
          {/* Left-aligned Editorial Section Header */}
          <div className="max-w-2xl space-y-2">
            <p className="text-[11px] font-tech tracking-[0.22em] text-[#d4a24c] uppercase">
              MỤC LỤC DROPS · PHATROI.COM
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#ece8df]">
              Các Trải Nghiệm Tương Tác Đang Mở &amp; Sắp Ra Mắt
            </h2>
            <p className="text-sm text-[#8c8a84] leading-relaxed">
              Mỗi Drop là một sân chơi cộng đồng độc lập dùng chung Phá Trời ID và hệ thống Thiên
              Đạo Sử Ký.
            </p>
          </div>

          {/* ROW 1: PRIMARY LARGE CARD — DROP #01 · TOÀN DÂN PHÁ TRỜI */}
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
            className="group relative rounded-[6px] border border-[#d4a24c]/35 hover:border-[#d4a24c]/75 bg-[#0c101a] overflow-hidden cursor-pointer transition-colors duration-200"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
              {/* Left Editorial Content */}
              <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-between gap-6 relative z-10">
                <div className="space-y-3">
                  <p className="text-[11px] font-tech tracking-[0.2em] uppercase text-[#c85a2b] font-bold">
                    DROP #01 · ĐANG MỞ TRỰC TUYẾN · CO-OP BOSS RAID
                  </p>
                  <h3 className="text-balance font-display text-2xl sm:text-4xl font-bold text-[#ece8df]">
                    Toàn Dân Phá Trời
                  </h3>
                  <p className="text-sm text-[#b5b0a4] leading-relaxed max-w-xl">
                    Đấu trường rèn búa canh nhịp 100 BPM cùng hàng trăm thợ rèn trực tuyến. Chọn
                    Tứ Đại Môn Phái, thi triển tuyệt kỹ Q W E R, phá vỡ hộ giáp và khắc tên vào
                    Thiên Đạo Sử Ký.
                  </p>
                </div>

                {/* Embedded Live Telemetry Line */}
                <div className="space-y-3 pt-4 border-t border-[#1f2636]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-tech">
                    <span className="text-[#ece8df]">
                      {bossState.name} ·{' '}
                      <strong className="text-[#d4a24c]">
                        <CountUp to={Math.max(0, Math.round(bossState.currentHp))} duration={1.1} />
                      </strong>{' '}
                      HP
                    </span>
                    <span className="text-[#8c8a84]">
                      {bossState.isShieldBroken
                        ? 'HỘ GIÁP ĐÃ VỠ'
                        : `GIÁP ${Math.round(armorRatio * 100)}%`}{' '}
                      · {bossState.totalContributors.toLocaleString('vi-VN')} THỢ RÈN
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-[#1a2030] rounded-[2px] overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, hpPercent))}%`,
                        background: 'linear-gradient(90deg, #c85a2b 0%, #d4a24c 100%)',
                      }}
                    />
                  </div>

                  <div className="pt-1 inline-flex items-center gap-2 text-xs font-tech font-bold tracking-[0.16em] uppercase text-[#d4a24c] group-hover:text-[#e6be72]">
                    <span>KHAI TRẬN NGAY</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </div>

              {/* Raid key art with live vault health */}
              <div className="lg:col-span-5 relative aspect-video lg:aspect-auto bg-[#060914] border-t lg:border-t-0 lg:border-l border-[#1f2636]">
                <img
                  src={`${artBase}drops/drop01_boss_raid.webp`}
                  alt="Các thợ rèn đồng loạt giơ búa phá vòm trời"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-linear-to-t from-[#060914] to-transparent to-35% pointer-events-none" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-[11px] font-tech tracking-[0.15em] uppercase text-[#ece8df]">
                  <span>TRẠNG THÁI VÒM TRỜI</span>
                  <span className="text-[#d4a24c]">{hpPercent.toFixed(1)}% HP</span>
                </div>
              </div>
            </div>
          </BentoTilt>

          {/* ROW 2: ASYMMETRIC 12-COL BENTO GRID (7 COLS LEFT + 5 COLS RIGHT STACK) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* CARD 2 (7 COLS): STREAMER ENGINE · TIKTOK LIVE 9:16 */}
            <BentoTilt
              maxTiltDeg={3}
              className="relative isolate overflow-hidden lg:col-span-7 rounded-[6px] border border-[#1f2636] hover:border-[#d4a24c]/55 bg-[#0c101a] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors duration-200"
            >
              <DropBackdrop file="drop_streamer_916" />
              <div className="space-y-4 max-w-[88%] sm:max-w-[66%]">
                <p className="text-[11px] font-tech tracking-[0.2em] uppercase text-[#d4a24c]">
                  CÔNG CỤ PHÁT SÓNG · OBS 1080×1920 · SAFE ZONE
                </p>
                <h3 className="text-balance font-display text-2xl sm:text-3xl font-bold text-[#ece8df]">
                  Streamer Engine <span className="block">TikTok Live 9:16</span>
                </h3>
                <p className="text-sm text-[#b5b0a4] leading-relaxed">
                  Biến phiên livestream thành trận công thành thời gian thực. Gắn trực tiếp làm
                  Browser Source 1080×1920 trên OBS hoặc TikTok LIVE Studio — khán giả gõ{' '}
                  <span className="text-[#ece8df] font-tech">1–4</span> chọn môn phái, thả tim
                  tích cộng hưởng, tặng quà triệu hồi Thiên Lôi mang tên chính họ trên bầu trời.
                </p>

                {/* Crisp Editorial Spec Strip */}
                <div className="grid grid-cols-1 gap-3 pt-4 border-t border-[#d4a24c]/25 text-xs">
                  <div>
                    <p className="font-tech text-[#d4a24c] uppercase tracking-wider">Khung 9:16</p>
                    <p className="text-[#b5b0a4] mt-1">
                      Chừa 35% vùng an toàn tránh che khung chat &amp; nút tim TikTok.
                    </p>
                  </div>
                  <div>
                    <p className="font-tech text-[#d4a24c] uppercase tracking-wider">Chống Lag OBS</p>
                    <p className="text-[#b5b0a4] mt-1">
                      Gộp lượt tim mỗi 250 ms. Quà theo chuỗi chỉ tính phần tăng thêm.
                    </p>
                  </div>
                  <div>
                    <p className="font-tech text-[#d4a24c] uppercase tracking-wider">Chạy Thử Ngay</p>
                    <p className="text-[#b5b0a4] mt-1">
                      Tích hợp Demo Simulator giả lập viewer ngay trên trình duyệt.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleOpenLive}
                  className="px-5 py-2.5 rounded-[4px] bg-[#d4a24c] hover:bg-[#e6be72] text-[#060914] text-xs font-tech font-bold tracking-[0.15em] uppercase transition-colors duration-150 cursor-pointer inline-flex items-center gap-2"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>Mở Chế Độ Live 9:16</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenTab('streamer')}
                  className="px-4 py-2.5 rounded-[4px] bg-[#060914] hover:bg-[#141a29] border border-[#2a3245] hover:border-[#d4a24c]/50 text-xs font-tech tracking-[0.14em] uppercase text-[#ece8df] transition-colors duration-150 cursor-pointer"
                >
                  Hướng Dẫn Cài OBS
                </button>
              </div>
            </BentoTilt>

            {/* RIGHT STACK (5 COLS): CARD 3 + CARD 4 */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              {/* CARD 3: DROP #02 · CÃI NHAU VỚI THIÊN ĐẠO AI */}
              <BentoTilt
                maxTiltDeg={3}
                className="relative isolate overflow-hidden flex-1 rounded-[6px] border border-[#1f2636] hover:border-[#d4a24c]/45 bg-[#0c101a] p-6 flex flex-col justify-between gap-4 transition-colors duration-200"
              >
                <DropBackdrop file="drop02_ai_oracle" />
                <div className="space-y-2.5 max-w-[82%] sm:max-w-[70%]">
                  <p className="text-[11px] font-tech tracking-[0.2em] uppercase text-[#d4a24c]">
                    DROP #02 · SẮP RA MẮT · ĐẤU TRÍ AI
                  </p>
                  <h3 className="text-balance font-display text-xl font-bold text-[#ece8df]">
                    Đối chất với Thiên Đạo
                  </h3>

                  {/* Interactive DecryptedText Teaser Box */}
                  <div className="border-l-2 border-[#d4a24c]/70 pl-3.5 py-1">
                    <p className="font-serif-vn italic text-xs sm:text-sm text-[#ece8df]/95 leading-relaxed min-h-[3.2rem]">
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

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1f2636]">
                  <span className="text-balance text-[11px] font-tech tracking-[0.12em] uppercase text-[#b5b0a4]">
                    KHAI MỞ SAU KHI VỠ TẦNG I
                  </span>
                  <button
                    type="button"
                    onClick={handleCycleOracleTeaser}
                    className="shrink-0 text-xs font-tech font-semibold tracking-[0.12em] uppercase text-[#d4a24c] hover:text-[#e6be72] bg-transparent border-none p-0 cursor-pointer"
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
                className="group relative isolate overflow-hidden flex-1 rounded-[6px] border border-[#1f2636] hover:border-[#d4a24c]/55 bg-[#0c101a] p-6 flex flex-col justify-between gap-4 cursor-pointer transition-colors duration-200"
              >
                <DropBackdrop file="drop_chronicles" />
                <div className="space-y-2.5 max-w-[82%] sm:max-w-[70%]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-tech tracking-[0.16em] uppercase">
                    <span className="text-[#d4a24c]">THIÊN ĐẠO SỬ KÝ</span>
                    <span className="text-[#b5b0a4]">
                      {chroniclesLoading ? 'ĐANG TẢI...' : `${chronicles.length} KỶ LỤC`}
                    </span>
                  </div>

                  <h3 className="text-balance font-display text-xl font-bold text-[#ece8df]">
                    Biên Niên Sử Các Tầng Trời Sụp Đổ
                  </h3>

                  {latestChronicle ? (
                    <p className="text-xs sm:text-sm text-[#b5b0a4] leading-relaxed">
                      Mới nhất: <strong className="text-[#ece8df]">{latestChronicleName}</strong>{' '}
                      đã bị kết liễu bởi{' '}
                      <strong className="text-[#d4a24c]">{latestChronicleKiller}</strong>.
                    </p>
                  ) : (
                    <p className="text-xs sm:text-sm text-[#b5b0a4] leading-relaxed">
                      Mái Vòm Tầng I vẫn đang đứng vững. Người tung nhát búa cuối cùng sẽ được lưu
                      danh vĩnh viễn trên bia đá toàn máy chủ.
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-[#1f2636] flex items-center justify-between text-xs font-tech font-semibold tracking-[0.14em] uppercase text-[#d4a24c] group-hover:text-[#e6be72]">
                  <span>Mở Toàn Bộ Sử Ký</span>
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </BentoTilt>
            </div>
          </div>
        </section>
      </ClickSpark>

      {/* ================================================================== */}
      {/* 4. EDITORIAL FOOTER                                                */}
      {/* ================================================================== */}
      <footer className="border-t border-[#1f2636] bg-[#060914]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs font-tech text-[#7e7c76]">
          <div className="space-y-1">
            <p className="text-[#b5b0a4] tracking-[0.12em] uppercase">
              PHÁ TRỜI · PHATROI.COM — XƯỞNG TƯƠNG TÁC CỘNG ĐỒNG
            </p>
            <p>Phím Cách / Chạm màn hình: Nện Búa Rèn · Q W E R: 4 Tuyệt Kỹ Môn Phái</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 uppercase tracking-[0.12em]">
            <button
              type="button"
              onClick={() => handleOpenTab('character')}
              className="hover:text-[#d4a24c] transition-colors bg-transparent border-none p-0 text-inherit cursor-pointer"
            >
              Nhân Vật
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('features')}
              className="hover:text-[#d4a24c] transition-colors bg-transparent border-none p-0 text-inherit cursor-pointer"
            >
              Tính Năng
            </button>
            <button
              type="button"
              onClick={() => handleOpenTab('news')}
              className="hover:text-[#d4a24c] transition-colors bg-transparent border-none p-0 text-inherit cursor-pointer"
            >
              Tin Tức
            </button>
            <a
              href="./privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#d4a24c] transition-colors"
            >
              Bảo Mật
            </a>
            <a
              href="./terms.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#d4a24c] transition-colors"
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
