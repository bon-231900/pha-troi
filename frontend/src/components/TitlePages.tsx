import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Copy, Play, Radio, X } from 'lucide-react';
import { getApiBaseUrl } from '../game/apiBase';
import { PLAYER_CLASSES, PlayerClassId, AVAILABLE_CHARACTER_SKINS } from '../game/rules';

export type TitleNavTab =
  | 'home'
  | 'world'
  | 'character'
  | 'features'
  | 'news'
  | 'chronicle'
  | 'streamer';

export interface ChronicleRecord {
  id: number;
  vault_id?: number;
  vaultId?: number;
  vault_name?: string;
  vaultName?: string;
  last_hit_player?: string;
  lastHitPlayer?: string;
  top_guild?: string;
  topGuild?: string;
  total_contributors?: number;
  totalContributors?: number;
  chronicle_text?: string;
  chronicleText?: string;
  shattered_at?: number;
  shatteredAt?: number;
}

export interface TitlePageProps {
  activeTab: TitleNavTab;
  onSelectTab: (tab: TitleNavTab) => void;
  onStartGame: () => void;
  onOpenLiveMode?: () => void;
  chronicles?: ChronicleRecord[];
  chroniclesLoading?: boolean;
}

const API_BASE_URL = getApiBaseUrl();

function normalizeChronicle(entry: ChronicleRecord) {
  return {
    id: entry.id,
    vaultId: entry.vaultId ?? entry.vault_id ?? 1,
    vaultName: entry.vaultName ?? entry.vault_name ?? 'Mái Vòm Thiên Đạo',
    lastHitPlayer: entry.lastHitPlayer ?? entry.last_hit_player ?? 'Vô Danh Thợ Rèn',
    topGuild: entry.topGuild ?? entry.top_guild ?? 'Vạn Dân Đồng Lòng',
    totalContributors: entry.totalContributors ?? entry.total_contributors ?? 0,
    chronicleText:
      entry.chronicleText ??
      entry.chronicle_text ??
      'Vạn búa quy nhất, phong ấn thiên cổ đã rạn vỡ dưới tay nhân gian.',
    shatteredAt: entry.shatteredAt ?? entry.shattered_at ?? Date.now(),
  };
}

function formatChronicleDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '--/--/----';
  }
}

const TAB_META: Record<Exclude<TitleNavTab, 'home'>, { kicker: string; title: string; subtitle: string }> = {
  chronicle: {
    kicker: 'BIÊN NIÊN SỬ · LƯU TRỮ VĨNH VIỄN',
    title: 'Thiên Đạo Sử Ký',
    subtitle: 'Khắc ghi danh tính người tung nhát búa kết liễu và tông môn dẫn đầu mỗi tầng trời sụp đổ.',
  },
  streamer: {
    kicker: 'CỔNG PHÁT SÓNG · OBS 1080×1920',
    title: 'Streamer Engine · TikTok Live 9:16',
    subtitle: 'Kết nối luồng chat, thả tim và quà tặng TikTok LIVE trực tiếp vào Đúc Thần Đài không độ trễ.',
  },
  world: {
    kicker: 'CỔ THẦN BỐI CẢNH · PHATROI.COM',
    title: 'Lục Trọng Thiên & Đại Lò Rèn Vạn Cổ',
    subtitle: 'Sáu tầng biến chuyển của Mái Vòm Phong Ấn và bốn thánh địa rèn búa nhân gian.',
  },
  character: {
    kicker: 'HỆ PHÁI & Y PHỤC · Q W E R',
    title: 'Tứ Đại Môn Phái & Chiến Giáp',
    subtitle: 'Mười sáu chiêu thức chân truyền và các bộ y phục rèn búa đã hoàn thiện.',
  },
  features: {
    kicker: 'CƠ CHẾ CHIẾN ĐẤU · DROP #01',
    title: 'Cấu Trúc Gameplay Toàn Dân Phá Trời',
    subtitle: 'Canh nhịp 100 BPM, quản lý nhiệt lò, bảo hiểm rơi đồ Pity và co-op toàn máy chủ.',
  },
  news: {
    kicker: 'NHẬT KÝ PHIÊN BẢN · PHATROI.COM',
    title: 'Bản Cập Nhật Máy Chủ',
    subtitle: 'Lịch sử nâng cấp hệ thống rèn búa, môn phái và nền tảng Drops.',
  },
};

export const TitlePagesOverlay: React.FC<TitlePageProps> = ({
  activeTab,
  onSelectTab,
  onStartGame,
  onOpenLiveMode,
  chronicles: externalChronicles,
  chroniclesLoading: externalLoading,
}) => {
  const [selectedClassId, setSelectedClassId] = useState<PlayerClassId>('thunder');
  const [characterViewMode, setCharacterViewMode] = useState<'sects' | 'wardrobe'>('sects');
  const [localChronicles, setLocalChronicles] = useState<ChronicleRecord[]>([]);
  const [localLoading, setLocalLoading] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<'obs' | 'demo' | null>(null);

  const base = import.meta.env.BASE_URL || './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;

  // Close on Escape for clean keyboard ergonomics
  useEffect(() => {
    if (activeTab === 'home') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSelectTab('home');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onSelectTab]);

  // Fallback self-fetch if Chronicle tab is opened without parent-provided data
  useEffect(() => {
    if (activeTab !== 'chronicle' || externalChronicles !== undefined) return;

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4000);
    setLocalLoading(true);

    fetch(`${API_BASE_URL}/chronicles?limit=20`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { success?: boolean; chronicles?: ChronicleRecord[] } | null) => {
        if (!cancelled && data && Array.isArray(data.chronicles)) {
          setLocalChronicles(data.chronicles);
        }
      })
      .catch(() => {
        // Graceful offline fallback handled by empty state
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!cancelled) setLocalLoading(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [activeTab, externalChronicles]);

  if (activeTab === 'home') return null;

  const meta = TAB_META[activeTab];
  const rawChronicles = externalChronicles ?? localChronicles;
  const isChroniclesLoading = externalLoading ?? localLoading;
  const normalizedChronicles = rawChronicles.map(normalizeChronicle);

  const obsLiveUrl = 'https://phatroi.com/?mode=live&bridge=ws://localhost:8788';
  const obsDemoUrl = 'https://phatroi.com/?mode=live&demo=1';

  const handleCopyUrl = async (url: string, key: 'obs' | 'demo') => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const overlayContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      className="pt-grain fixed inset-0 z-[80] flex flex-col overflow-hidden bg-pt-ink text-pt-ivory"
    >
      {/* 1. Warm Basalt Editorial Top Header */}
      <header className="w-full shrink-0 border-b border-pt-hairline bg-pt-basalt/95">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 pt-5 sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="pt-kicker">
                {meta.kicker}
              </p>
              <h2 className="pt-heading-display mt-0.5 truncate text-lg font-bold sm:text-2xl">
                {meta.title}
              </h2>
            </div>

            <button
              type="button"
              aria-label="Đóng"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelectTab('home');
              }}
              className="pt-btn-bronze relative z-10 shrink-0 cursor-pointer px-3.5 py-2 font-tech text-xs uppercase tracking-[0.14em]"
            >
              <X className="pointer-events-none h-3.5 w-3.5 text-pt-brass-bright" />
              <span className="pointer-events-none">Đóng</span>
            </button>
          </div>

          {/* Editorial Typographic Nav Tabs (No Pills) */}
          <nav
            aria-label="Mục lục cẩm nang Phá Trời"
            className="flex items-center gap-5 overflow-x-auto pt-1 sm:gap-7"
          >
            {(
              [
                { tab: 'chronicle', label: 'Sử Ký' },
                { tab: 'streamer', label: 'Streamer Live' },
                { tab: 'world', label: 'Thế Giới' },
                { tab: 'character', label: 'Nhân Vật' },
                { tab: 'features', label: 'Tính Năng' },
                { tab: 'news', label: 'Tin Tức' },
              ] as Array<{ tab: Exclude<TitleNavTab, 'home'>; label: string }>
            ).map((item) => {
              const isActive = activeTab === item.tab;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => onSelectTab(item.tab)}
                  className={`pt-tactile cursor-pointer whitespace-nowrap border-b-2 bg-transparent pb-3 font-tech text-xs uppercase tracking-[0.16em] ${
                    isActive
                      ? 'border-pt-brass font-bold text-pt-brass-bright'
                      : 'border-transparent text-pt-ash-muted hover:text-pt-ivory'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* 2. Scrollable Open Editorial Body */}
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-11">
          <p className="mb-9 max-w-2xl font-sans-vn text-sm leading-relaxed text-pt-ash">
            {meta.subtitle}
          </p>

          {/* ============================================================== */}
          {/* TAB: THIÊN ĐẠO SỬ KÝ (CHRONICLE) */}
          {/* ============================================================== */}
          {activeTab === 'chronicle' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-pt-hairline pb-4 font-tech text-xs uppercase tracking-[0.14em] text-pt-ash-muted">
                <span>
                  TỔNG SỐ TẦNG TRỜI ĐÃ VỠ:{' '}
                  <strong className="pt-numeral text-pt-brass-bright">{normalizedChronicles.length}</strong>
                </span>
                <span>BIÊN NIÊN SỬ TRỰC TIẾP · PHATROI.COM</span>
              </div>

              {isChroniclesLoading ? (
                <div className="pt-hairline-y px-2 py-16 text-left">
                  <p className="pt-kicker">
                    ĐANG TRA CỨU BIA ĐÁ THIÊN ĐẠO...
                  </p>
                  <p className="mt-2 text-sm text-pt-ash">
                    Đồng bộ lịch sử sụp đổ các tầng Mái Vòm từ máy chủ toàn cầu.
                  </p>
                </div>
              ) : normalizedChronicles.length === 0 ? (
                <div className="pt-hairline-y grid grid-cols-1 items-start gap-8 py-9 sm:py-11 lg:grid-cols-12 lg:gap-12">
                  <div className="space-y-4 lg:col-span-7">
                    <p className="pt-kicker">
                      KỶ NGUYÊN MỞ MÀN · TẦNG I CHƯA SỤP ĐỔ
                    </p>
                    <h3 className="pt-heading-display text-2xl font-bold leading-snug sm:text-3xl">
                      Trang Sử Ký Đầu Tiên Đang Chờ Người Khắc Tên
                    </h3>
                    <p className="max-w-xl text-sm leading-relaxed text-pt-ash">
                      Hiện chưa có tầng Mái Vòm nào vỡ hoàn toàn trong mùa giải này. Người chơi tung
                      nhát búa đưa HP Vòm Trời về 0 sẽ được khắc tên vĩnh viễn cùng Tông Môn dẫn đầu
                      vào biên niên sử toàn máy chủ.
                    </p>
                    <div className="pt-3">
                      <button
                        type="button"
                        onClick={onStartGame}
                        className="pt-btn-brass cursor-pointer px-5 py-2.5 font-tech text-xs uppercase tracking-[0.15em]"
                      >
                        <span>Vào Drop #01 · Giáng Búa Ngay</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <aside className="space-y-4 lg:col-span-5 lg:border-l lg:border-pt-hairline lg:pl-9">
                    <p className="pt-kicker">
                      QUY ƯỚC KHẮC BIA SỬ KÝ
                    </p>
                    <ol className="divide-y divide-pt-hairline-subtle border-t border-pt-hairline text-xs sm:text-sm">
                      <li className="flex gap-3.5 py-3.5">
                        <span className="pt-numeral shrink-0 text-pt-brass">01</span>
                        <span className="leading-relaxed text-pt-ash">
                          <strong className="font-medium text-pt-ivory-bright">Nhát búa kết liễu:</strong>{' '}
                          Lưu danh thợ rèn đánh sập điểm HP cuối cùng của từng tầng Mái Vòm.
                        </span>
                      </li>
                      <li className="flex gap-3.5 py-3.5">
                        <span className="pt-numeral shrink-0 text-pt-brass">02</span>
                        <span className="leading-relaxed text-pt-ash">
                          <strong className="font-medium text-pt-ivory-bright">Tông môn dẫn đầu:</strong>{' '}
                          Ghi nhận đại phường có tổng sát thương cống hiến cao nhất toàn chiến dịch.
                        </span>
                      </li>
                      <li className="flex gap-3.5 py-3.5">
                        <span className="pt-numeral shrink-0 text-pt-brass">03</span>
                        <span className="leading-relaxed text-pt-ash">
                          <strong className="font-medium text-pt-ivory-bright">Bia đá vĩnh viễn:</strong>{' '}
                          Mỗi tầng trời sụp đổ tự động mở ra một chương biên niên mới không thể xóa bỏ.
                        </span>
                      </li>
                    </ol>
                  </aside>
                </div>
              ) : (
                <div className="pt-hairline-y divide-y divide-pt-hairline-subtle">
                  {normalizedChronicles.map((item, idx) => (
                    <article
                      key={item.id ?? idx}
                      className="grid grid-cols-1 items-start gap-5 py-7 md:grid-cols-12"
                    >
                      <div className="space-y-1 md:col-span-3">
                        <p className="pt-kicker">
                          BIÊN NIÊN #{String(item.id).padStart(2, '0')} · TẦNG {item.vaultId}
                        </p>
                        <h3 className="pt-heading-display text-lg font-bold">
                          {item.vaultName}
                        </h3>
                        <p className="pt-numeral text-xs text-pt-ash-muted">
                          {formatChronicleDate(item.shatteredAt)}
                        </p>
                      </div>

                      <div className="md:col-span-6">
                        <p className="pt-prose-vn text-sm italic sm:text-base">
                          “{item.chronicleText}”
                        </p>
                      </div>

                      <div className="space-y-1.5 font-tech text-xs md:col-span-3 md:text-right">
                        <p className="text-pt-ash-muted">
                          KẾT LIỄU:{' '}
                          <span className="font-semibold text-pt-ivory-bright">{item.lastHitPlayer}</span>
                        </p>
                        <p className="text-pt-ash-muted">
                          TÔNG MÔN DẪN ĐẦU:{' '}
                          <span className="font-semibold text-pt-brass-bright">{item.topGuild}</span>
                        </p>
                        <p className="pt-numeral text-pt-ash-muted">
                          {item.totalContributors.toLocaleString('vi-VN')} thợ rèn góp lực
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: STREAMER LIVE GUIDE (TIKTOK LIVE 9:16) */}
          {/* ============================================================== */}
          {activeTab === 'streamer' && (
            <div className="space-y-11">
              {/* Open Editorial Launch + URL Copy Ledger */}
              <div className="pt-hairline-y space-y-6 py-7">
                <div className="flex flex-col justify-between gap-4 border-b border-pt-hairline-subtle pb-5 md:flex-row md:items-center">
                  <div>
                    <p className="font-tech text-[11px] font-bold uppercase tracking-[0.2em] text-pt-cinnabar-bright">
                      SẴN SÀNG PHÁT SÓNG · 1080 × 1920 VERTICAL
                    </p>
                    <h3 className="pt-heading-display mt-1 text-xl font-bold sm:text-2xl">
                      Biến Phiên TikTok LIVE Thành Chiến Trường Phá Trời
                    </h3>
                  </div>

                  {onOpenLiveMode && (
                    <button
                      type="button"
                      onClick={onOpenLiveMode}
                      className="pt-btn-brass shrink-0 cursor-pointer self-start px-5 py-2.5 font-tech text-xs uppercase tracking-[0.15em] md:self-auto"
                    >
                      <Radio className="h-4 w-4" />
                      <span>Mở Chế Độ Live 9:16</span>
                    </button>
                  )}
                </div>

                {/* Copyable OBS URLs */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className="space-y-2 border-l-2 border-pt-brass bg-pt-basalt/80 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-tech text-[11px] uppercase tracking-[0.16em] text-pt-brass">
                        URL OBS THỰC CHIẾN (QUA TIKTOK-BRIDGE)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(obsLiveUrl, 'obs')}
                        className="inline-flex cursor-pointer items-center gap-1 border-none bg-transparent p-0 font-tech text-[11px] text-pt-ivory hover:text-pt-brass-bright"
                      >
                        {copiedKey === 'obs' ? <Check className="h-3.5 w-3.5 text-pt-brass-bright" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedKey === 'obs' ? 'Đã chép' : 'Sao chép'}</span>
                      </button>
                    </div>
                    <code className="block select-text break-all font-mono text-xs text-pt-ash">
                      {obsLiveUrl}
                    </code>
                  </div>

                  <div className="space-y-2 border-l-2 border-pt-hairline-strong bg-pt-basalt/80 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-tech text-[11px] uppercase tracking-[0.16em] text-pt-ash">
                        URL CHẠY THỬ DEMO SIMULATOR (KHÔNG CẦN LIVE)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(obsDemoUrl, 'demo')}
                        className="inline-flex cursor-pointer items-center gap-1 border-none bg-transparent p-0 font-tech text-[11px] text-pt-ivory hover:text-pt-brass-bright"
                      >
                        {copiedKey === 'demo' ? <Check className="h-3.5 w-3.5 text-pt-brass-bright" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedKey === 'demo' ? 'Đã chép' : 'Sao chép'}</span>
                      </button>
                    </div>
                    <code className="block select-text break-all font-mono text-xs text-pt-ash">
                      {obsDemoUrl}
                    </code>
                  </div>
                </div>
              </div>

              {/* 3-Step Setup Flow */}
              <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
                {[
                  {
                    step: 'BƯỚC 01',
                    title: 'Khởi chạy Bridge cục bộ',
                    body: 'Mở thư mục tiktok-bridge/ trên máy tính Windows, chạy start-live.bat và nhập TikTok @username đang phát sóng (hoặc chạy start-simulator.bat để giả lập 100+ viewer).',
                  },
                  {
                    step: 'BƯỚC 02',
                    title: 'Gắn Browser Source 9:16',
                    body: 'Trong OBS Studio hoặc TikTok LIVE Studio, thêm Browser Source kích thước 1080×1920, dán URL thực chiến ở trên và bật kiểm soát âm thanh qua OBS.',
                  },
                  {
                    step: 'BƯỚC 03',
                    title: 'Vùng An Toàn & Nhịp 3 Phút',
                    body: 'Giao diện giữ trống 35% phía dưới để không bị khung chat TikTok che khuất. Cứ 180 giây tự kích hoạt 30s Thiên Kiếp Phá Giáp x3 giữ chân người xem.',
                  },
                ].map((s) => (
                  <div key={s.step} className="space-y-2 border-t border-pt-hairline-strong pt-4">
                    <p className="pt-kicker">
                      {s.step}
                    </p>
                    <h4 className="pt-heading-display text-lg font-bold">{s.title}</h4>
                    <p className="text-xs leading-relaxed text-pt-ash sm:text-sm">{s.body}</p>
                  </div>
                ))}
              </div>

              {/* Viewer Command Mapping Table */}
              <div className="space-y-3">
                <h4 className="pt-kicker">
                  BẢNG QUY ĐỔI TƯƠNG TÁC KHÁN GIẢ TRÊN PHIÊN LIVE
                </h4>
                <div className="pt-hairline-y divide-y divide-pt-hairline-subtle text-xs sm:text-sm">
                  {[
                    {
                      input: 'Gõ 1 / 2 / 3 / 4',
                      action: 'Chọn Tứ Đại Tông Môn (Lôi · Hỏa · Trọng · Huyền) & xuất hiện tên trên Đúc Thần Đài',
                    },
                    {
                      input: 'Gõ !pha · dap · bua',
                      action: 'Giáng búa trực tiếp vào Mái Vòm Thiên Đạo kèm hiệu ứng cột sét tại vị trí thợ rèn',
                    },
                    {
                      input: 'Thả tim liên tục',
                      action: 'Gom cụm mỗi 250ms thành đợt Cộng Hưởng Vạn Dân (chống nghẽn FPS trong OBS)',
                    },
                    {
                      input: 'Tặng quà (Hoa hồng, Tim, Sư tử...)',
                      action: 'Triệu hồi Thiên Lôi Phá Giáp kèm tên & ảnh đại diện TikToker phóng lớn trên bầu trời (khử trùng lặp streak)',
                    },
                  ].map((row) => (
                    <div
                      key={row.input}
                      className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-12 sm:gap-4"
                    >
                      <div className="font-tech font-semibold text-pt-ivory-bright sm:col-span-4">
                        {row.input}
                      </div>
                      <div className="text-pt-ash sm:col-span-8">{row.action}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: THẾ GIỚI (WORLD & LORE) */}
          {/* ============================================================== */}
          {activeTab === 'world' && (
            <div className="space-y-11">
              <div className="max-w-3xl space-y-2 border-l-2 border-pt-brass pl-5 sm:pl-6">
                <p className="pt-kicker">
                  BIÊN ĐẠO THÁI CỔ
                </p>
                <h3 className="pt-heading-display text-xl font-bold sm:text-2xl">
                  Đại Lò Rèn Vạn Cổ &amp; Mái Vòm Phong Ấn
                </h3>
                <p className="text-sm leading-relaxed text-pt-ash">
                  Từ thời Thái Cổ, bầu trời không phải là hư vô mà là một Mái Vòm Phong Ấn giam cầm
                  nhiệt lực nhân gian. Trên đỉnh núi Bất Chu, vạn thợ rèn tề tựu quanh Vạn Cổ Đúc
                  Thần Đài — hội tụ hàng ngàn nhát búa trực tuyến cùng lúc để làm nứt vỡ từng tầng
                  trời, viết lại trật tự thiên đạo.
                </p>
              </div>

              {/* 6 Sky States */}
              <div className="space-y-4">
                <h4 className="pt-kicker">
                  LỤC TRỌNG THIÊN ĐẠO · 6 TRẠNG THÁI VÒM TRỜI
                </h4>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
                  {[
                    { id: 1, name: 'Sơ Khởi', desc: 'Phong ấn nguyên vẹn', pct: '100% HP', file: 'sky_state_1_pristine.webp' },
                    { id: 2, name: 'Rạn Nứt', desc: 'Tia lôi quang đầu tiên', pct: '80% HP', file: 'sky_state_2_incipient.webp' },
                    { id: 3, name: 'Lan Rộng', desc: 'Vết nứt chằng chịt', pct: '60% HP', file: 'sky_state_3_spreading.webp' },
                    { id: 4, name: 'Tai Ương', desc: 'Bão từ & thiên thạch', pct: '40% HP', file: 'sky_state_4_severe.webp' },
                    { id: 5, name: 'Hỗn Mang', desc: 'Hư không rách toạc', pct: '20% HP', file: 'sky_state_5_cataclysm.webp' },
                    { id: 6, name: 'Phá Trời', desc: 'Mái vòm sụp đổ hoàn toàn', pct: '0% HP', file: 'sky_state_6_shattered.webp' },
                  ].map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col gap-2.5 border-t border-pt-hairline pt-3"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden rounded-[4px] bg-pt-stone-deep">
                        <img
                          src={`${cleanBase}assets/art/sky_states/${s.file}`}
                          alt={`Tầng ${s.id}: ${s.name}`}
                          loading="lazy"
                          className="h-full w-full scale-125 object-cover"
                        />
                        <span className="pt-numeral absolute bottom-1 right-1 rounded-[3px] bg-pt-ink/90 px-1.5 py-0.5 text-[10px] font-bold text-pt-brass-bright">
                          {s.pct}
                        </span>
                      </div>
                      <div>
                        <h5 className="font-tech text-xs font-bold text-pt-ivory-bright">
                          {String(s.id).padStart(2, '0')} · {s.name}
                        </h5>
                        <p className="mt-0.5 text-[11px] leading-snug text-pt-ash-muted">{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4 Sacred Blacksmith Guilds */}
              <div className="space-y-4">
                <h4 className="pt-kicker">
                  TỨ ĐẠI THÁNH ĐỊA RÈN BÚA NHÂN GIAN
                </h4>
                <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2">
                  {[
                    {
                      code: '01 · LÔI ĐÌNH TÔNG',
                      name: 'Thiên Thai Phường',
                      desc: 'Ngự trên đỉnh mây sấm sét, chuyên rèn Lôi Kiếm và búa sét tốc độ cao, nhát búa dứt khoát như tia chớp.',
                    },
                    {
                      code: '02 · XÍCH LÔ PHÁI',
                      name: 'Phần Thiên Các',
                      desc: 'Tọa lạc giữa biển nham thạch cổ vực, điều khiển Nhiệt lò cực hạn, nung đỏ đe thép để thiêu rụi phòng ngự.',
                    },
                    {
                      code: '03 · SƠN NHẠC TÔNG',
                      name: 'Bất Chu Sơn',
                      desc: 'Dưới chân cột chống trời, đúc trọng chùy Huyền Vũ ngàn cân, mỗi cú giáng đè nát giáp trời.',
                    },
                    {
                      code: '04 · HUYỀN CHUNG PHÁI',
                      name: 'Thái Ất Tông',
                      desc: 'Ẩn mình giữa rừng trúc bích ngọc, hòa tiếng búa như chuông cổ, gia cố đe thép và cộng hưởng cho toàn đội.',
                    },
                  ].map((g) => (
                    <div
                      key={g.code}
                      className="space-y-1.5 border-t border-pt-hairline pt-4"
                    >
                      <p className="pt-kicker">
                        {g.code}
                      </p>
                      <h5 className="pt-heading-display text-lg font-bold">{g.name}</h5>
                      <p className="text-xs leading-relaxed text-pt-ash sm:text-sm">{g.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: NHÂN VẬT (CHARACTERS & WARDROBE) */}
          {/* ============================================================== */}
          {activeTab === 'character' && (
            <div className="space-y-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pt-hairline pb-4">
                <div className="inline-flex rounded-[5px] border border-pt-hairline bg-pt-basalt p-0.5">
                  <button
                    type="button"
                    onClick={() => setCharacterViewMode('sects')}
                    className={`pt-tactile cursor-pointer rounded-[4px] px-3.5 py-1.5 font-tech text-xs font-bold uppercase tracking-[0.12em] ${
                      characterViewMode === 'sects'
                        ? 'bg-pt-brass text-pt-ink'
                        : 'text-pt-ash hover:text-pt-ivory'
                    }`}
                  >
                    Tứ Đại Môn Phái (Q W E R)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharacterViewMode('wardrobe')}
                    className={`pt-tactile cursor-pointer rounded-[4px] px-3.5 py-1.5 font-tech text-xs font-bold uppercase tracking-[0.12em] ${
                      characterViewMode === 'wardrobe'
                        ? 'bg-pt-brass text-pt-ink'
                        : 'text-pt-ash hover:text-pt-ivory'
                    }`}
                  >
                    Chiến Giáp
                  </button>
                </div>

                <span className="font-tech text-xs text-pt-ash-muted">
                  {characterViewMode === 'sects'
                    ? 'Chọn môn phái để tra cứu 4 chiêu thức Q W E R'
                    : 'Trang phục rèn búa đã hoàn thiện trong Drop #01'}
                </span>
              </div>

              {characterViewMode === 'sects' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(Object.keys(PLAYER_CLASSES) as PlayerClassId[]).map((cId) => {
                      const cls = PLAYER_CLASSES[cId];
                      const isSelected = selectedClassId === cId;
                      return (
                        <button
                          key={cId}
                          type="button"
                          onClick={() => setSelectedClassId(cId)}
                          className={`pt-tactile cursor-pointer rounded-[5px] border p-3.5 text-left ${
                            isSelected
                              ? 'border-pt-brass bg-pt-stone-hover text-pt-ivory-bright'
                              : 'border-pt-hairline bg-pt-basalt text-pt-ash hover:border-pt-hairline-strong hover:bg-pt-stone'
                          }`}
                        >
                          <p className="truncate font-tech text-xs font-bold uppercase tracking-wider text-pt-ivory-bright">
                            {cls.name}
                          </p>
                          <p className="mt-0.5 truncate font-tech text-[11px] text-pt-brass">
                            {cls.sectTitle.split('·')[0].trim()}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {(() => {
                    const cls = PLAYER_CLASSES[selectedClassId];
                    return (
                      <div className="pt-hairline-y space-y-6 py-6">
                        <div className="flex flex-col justify-between gap-3 border-b border-pt-hairline-subtle pb-4 md:flex-row md:items-center">
                          <div>
                            <h3 className="pt-heading-display text-xl font-bold text-pt-brass-bright">
                              {cls.name} · {cls.sectTitle}
                            </h3>
                            <p className="pt-prose-vn mt-1 text-sm italic text-pt-ash">
                              “{cls.motto}”
                            </p>
                          </div>
                          <span className="self-start border-l-2 border-pt-brass pl-3 font-tech text-xs uppercase tracking-[0.14em] text-pt-ivory md:self-auto">
                            Vũ khí: {cls.weaponName}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                          {(['Q', 'W', 'E', 'R'] as const).map((key) => {
                            const sk = cls.skills[key];
                            return (
                              <div
                                key={key}
                                className="flex flex-col justify-between gap-3 border-t border-pt-hairline pt-3.5"
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between font-tech text-[11px]">
                                    <span className="rounded-[3px] border border-pt-hairline-strong bg-pt-stone px-2 py-0.5 font-bold text-pt-brass-bright">
                                      PHÍM {key}
                                    </span>
                                    <span className="text-pt-ash-muted">{sk.typeTitle}</span>
                                  </div>
                                  <h5 className="font-tech text-sm font-bold text-pt-ivory-bright">
                                    {sk.name}
                                  </h5>
                                  <p className="text-xs leading-relaxed text-pt-ash">
                                    {sk.description}
                                  </p>
                                </div>
                                <div className="pt-numeral flex justify-between border-t border-pt-hairline-subtle pt-2 text-[11px] text-pt-ash-muted">
                                  <span>Hồi: {sk.cooldownSec}s</span>
                                  <span>Overdrive: {sk.overdriveCost}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {characterViewMode === 'wardrobe' && (
                <div className="grid max-w-4xl grid-cols-1 gap-6 sm:grid-cols-3">
                  {AVAILABLE_CHARACTER_SKINS.map((sk) => (
                    <div
                      key={sk.id}
                      className="flex flex-col gap-3 border-t border-pt-hairline pt-4"
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[5px] border border-pt-hairline bg-pt-stone-deep">
                        <img
                          src={`${cleanBase}${sk.cardPath}`}
                          alt={sk.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-2 top-2 rounded-[3px] border border-pt-hairline-strong bg-pt-ink/90 px-2 py-0.5 font-tech text-[10px] font-bold uppercase tracking-wider text-pt-brass-bright">
                          {sk.rarity.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <h5 className="pt-heading-display text-base font-bold">
                          {sk.name}
                        </h5>
                        <p className="font-tech text-[11px] uppercase tracking-wider text-pt-brass">
                          {sk.sectTitle}
                        </p>
                        <p className="text-xs leading-relaxed text-pt-ash">{sk.description}</p>
                        <p className="border-t border-pt-hairline-subtle pt-2 font-tech text-[11px] text-pt-ivory">
                          {sk.bonusStatText}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: TÍNH NĂNG (GAMEPLAY MECHANICS) */}
          {/* ============================================================== */}
          {activeTab === 'features' && (
            <div className="grid grid-cols-1 gap-x-10 gap-y-7 md:grid-cols-2">
              {[
                {
                  num: '01',
                  meta: 'HÀNH ĐỘNG CANH NHỊP · 100 BPM',
                  title: 'Búa Rèn Canh Nhịp',
                  desc: 'Vòng hào quang thu hẹp chuẩn nhịp trên đe thép. Gõ phím Cách hoặc chạm đúng tâm vàng kích hoạt PERFECT: sát thương x3.5, bung hạt tia lửa và rung chấn phản hồi.',
                },
                {
                  num: '02',
                  meta: 'QUẢN LÝ NHIỆT LƯỢNG',
                  title: 'Nhiệt lò & Overdrive Tầng 3',
                  desc: 'Mỗi cú gõ hoàn hảo tích nhiệt cho Đại Lò Rèn. Đạt ngưỡng 8/8 ngọc Overdrive mở khóa chiêu E/R và tăng mạnh tỷ lệ rơi thần khí.',
                },
                {
                  num: '03',
                  meta: 'TRANG BỊ & CHẾ TÁC · TIER E → S',
                  title: 'Hệ Thống Rơi Đồ 6 Bậc',
                  desc: 'Săn lùng trang bị từ Phàm Thiết đến Thiên Đạo Thần Khí, kích hoạt bộ Set Perks môn phái, bể Tôi Luyện Quench và khảm Ngọc Bát Quái.',
                },
                {
                  num: '04',
                  meta: 'CÔNG BẰNG & MINH BẠCH',
                  title: 'Bảo Hiểm Rơi Đồ Pity 200 Nhát',
                  desc: 'Hệ thống tự ghi nhận độ kiên trì. Sau 200 nhát búa chưa nhận Bậc A+, nhát tiếp theo chắc chắn rơi Thần Khí tối thượng.',
                },
                {
                  num: '05',
                  meta: 'ĐỒNG BỘ THỜI GIAN THỰC',
                  title: 'Đấu Trường Đa Người Toàn Cầu',
                  desc: 'Thợ rèn đang online xuất hiện đồng thời trên các tầng đài đá, tích lũy điểm cống hiến RCS và trừ máu nguyên tử trên máy chủ toàn cầu thời gian thực.',
                },
                {
                  num: '06',
                  meta: 'ĐA THIẾT BỊ · PHÁ TRỜI ID',
                  title: 'Lưu Trữ Đám Mây & 3 Slot Nhân Vật',
                  desc: 'Đăng nhập Google một chạm để đồng bộ vĩnh viễn túi đồ và tiến độ rèn giữa di động và máy tính với 3 slot môn phái độc lập.',
                },
              ].map((f) => (
                <div key={f.num} className="space-y-1.5 border-t border-pt-hairline pt-4">
                  <p className="pt-kicker">
                    {f.num} · {f.meta}
                  </p>
                  <h4 className="pt-heading-display text-lg font-bold">{f.title}</h4>
                  <p className="text-xs leading-relaxed text-pt-ash sm:text-sm">{f.desc}</p>
                </div>
              ))}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: TIN TỨC (PATCH NOTES) */}
          {/* ============================================================== */}
          {activeTab === 'news' && (
            <div className="pt-hairline-y max-w-4xl divide-y divide-pt-hairline-subtle">
              {[
                {
                  version: 'v4.0 · PHATROI.COM INTERACTIVE DROPS HUB & TIKTOK LIVE 9:16',
                  date: '26/12/2026',
                  tag: 'MỚI NHẤT',
                  points: [
                    'Ra mắt Trang chủ Interactive Drops Hub hiển thị máu Vòm Trời trực tiếp theo thời gian thực.',
                    'Mở Cổng Streamer TikTok Live 9:16 hỗ trợ OBS Browser Source 1080×1920, Vùng an toàn cho khung chat TikTok và giả lập tương tác.',
                    'Khai trương Thiên Đạo Sử Ký lưu trữ vĩnh viễn lịch sử các tầng trời đã sụp đổ.',
                  ],
                },
                {
                  version: 'v3.4 · LÔI MA GIÁNG THẾ — Y PHỤC THẦN THOẠI & BẢO HIỂM PITY',
                  date: '06/11/2026',
                  tag: 'NỘI DUNG',
                  points: [
                    'Khai mở 2 bộ Y Phục Thần Thoại: Thái Cổ Lôi Thần Giáp (+25% Crit) và Phần Thiên Ma Tổ (+30% Burn).',
                    'Chuẩn hóa cơ chế Bảo Hiểm Pity 200 nhát đảm bảo rơi Thần Khí Bậc S.',
                    'Phân loại Túi Phù Thạch Bát Quái theo 5 hệ năng lượng ngũ hành.',
                  ],
                },
                {
                  version: 'v3.3 · TỨ ĐẠI TÔNG MÔN — TUYỆT KỸ Q W E R',
                  date: '05/11/2026',
                  tag: 'MÔN PHÁI',
                  points: [
                    'Ra mắt Tứ Đại Môn Phái: Lôi Đình Tông, Xích Lô Phái, Sơn Nhạc Tông, Huyền Chung Phái với 16 tuyệt kỹ.',
                    'Đồng bộ tư thế vung búa và đòn đánh giữa các thợ rèn trên cùng chiến trường.',
                  ],
                },
              ].map((n) => (
                <article key={n.version} className="space-y-3 py-6">
                  <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-baseline">
                    <div className="space-y-1">
                      <span className="pt-kicker">
                        {n.tag} · {n.date}
                      </span>
                      <h4 className="pt-heading-display text-base font-bold sm:text-lg">
                        {n.version}
                      </h4>
                    </div>
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-pt-ash sm:text-sm">
                    {n.points.map((pt, j) => (
                      <li key={j} className="relative pl-4 before:absolute before:left-0 before:text-pt-brass before:content-['—']">
                        {pt}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* 3. Warm Basalt Bottom Action Bar */}
      <footer className="w-full shrink-0 border-t border-pt-hairline bg-pt-basalt">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <span className="truncate font-tech text-xs uppercase tracking-[0.12em] text-pt-ash-muted">
            PHÁ TRỜI · {meta.title}
          </span>

          <button
            type="button"
            onClick={onStartGame}
            className="pt-btn-brass shrink-0 cursor-pointer px-5 py-2 font-tech text-xs uppercase tracking-[0.15em]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Vào Drop #01</span>
          </button>
        </div>
      </footer>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(overlayContent, document.body);
  }
  return overlayContent;
};
