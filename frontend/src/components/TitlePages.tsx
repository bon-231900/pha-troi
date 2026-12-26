import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, Play, Radio, X } from 'lucide-react';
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

const API_BASE_URL = 'https://phatroi-api.beanbinh2000.workers.dev/api';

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
    title: 'Tứ Đại Môn Phái & Tủ Đồ Tiên Gia',
    subtitle: 'Mười sáu chiêu thức chân truyền và các bộ y phục rèn búa đã hoàn thiện.',
  },
  features: {
    kicker: 'CƠ CHẾ CHIẾN ĐẤU · DROP #01',
    title: 'Cấu Trúc Gameplay Toàn Dân Phá Trời',
    subtitle: 'Canh nhịp 100 BPM, quản lý nhiệt Hỏa Hẩu, bảo hiểm rơi đồ Pity và co-op toàn máy chủ.',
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      className="fixed inset-0 z-50 bg-[#060914] text-[#ece8df] flex flex-col overflow-hidden"
    >
      {/* 1. Solid Obsidian Editorial Top Header */}
      <header className="w-full border-b border-[#1f2636] bg-[#060914] shrink-0">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-tech tracking-[0.2em] text-[#d4a24c] uppercase">
                {meta.kicker}
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-[#ece8df] mt-0.5 truncate">
                {meta.title}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="px-3.5 py-2 rounded-[4px] bg-[#0c101a] hover:bg-[#141a29] border border-[#2a3245] hover:border-[#d4a24c]/50 text-xs font-tech tracking-[0.14em] text-[#ece8df] uppercase transition-colors duration-150 cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <X className="w-3.5 h-3.5 text-[#d4a24c]" />
              <span>Đóng</span>
            </button>
          </div>

          {/* Editorial Typographic Nav Tabs (No Pills) */}
          <nav
            aria-label="Mục lục cẩm nang Phá Trời"
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto pt-1 -mb-[17px]"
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
                  className={`pb-3 text-xs font-tech tracking-[0.16em] uppercase whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer bg-transparent ${
                    isActive
                      ? 'border-[#d4a24c] text-[#d4a24c] font-bold'
                      : 'border-transparent text-[#8c8a84] hover:text-[#ece8df]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* 2. Scrollable Editorial Body */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
          <p className="text-sm text-[#b5b0a4] max-w-2xl leading-relaxed mb-8 font-sans-vn">
            {meta.subtitle}
          </p>

          {/* ============================================================== */}
          {/* TAB: THIÊN ĐẠO SỬ KÝ (CHRONICLE) */}
          {/* ============================================================== */}
          {activeTab === 'chronicle' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1f2636] text-xs font-tech tracking-[0.14em] uppercase text-[#8c8a84]">
                <span>
                  TỔNG SỐ TẦNG TRỜI ĐÃ VỠ:{' '}
                  <strong className="text-[#d4a24c]">{normalizedChronicles.length}</strong>
                </span>
                <span>NGUỒN DỮ LIỆU: CLOUDFLARE D1 · PHATROI.COM</span>
              </div>

              {isChroniclesLoading ? (
                <div className="py-16 border border-[#1f2636] rounded-[6px] bg-[#0c101a] px-6 text-left">
                  <p className="text-xs font-tech tracking-[0.18em] text-[#d4a24c] uppercase">
                    ĐANG TRA CỨU BIA ĐÁ THIÊN ĐẠO...
                  </p>
                  <p className="text-sm text-[#8c8a84] mt-2">
                    Đồng bộ lịch sử sụp đổ các tầng Mái Vòm từ máy chủ toàn cầu.
                  </p>
                </div>
              ) : normalizedChronicles.length === 0 ? (
                <div className="border border-[#1f2636] rounded-[6px] bg-[#0c101a] p-6 sm:p-8 max-w-3xl">
                  <p className="text-[11px] font-tech tracking-[0.2em] text-[#d4a24c] uppercase">
                    KỶ NGUYÊN MỞ MÀN · TẦNG I CHƯA SỤP ĐỔ
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#ece8df] mt-2">
                    Trang Sử Ký Đầu Tiên Đang Chờ Người Khắc Tên
                  </h3>
                  <p className="text-sm text-[#b5b0a4] leading-relaxed mt-3">
                    Hiện chưa có tầng Mái Vòm nào vỡ hoàn toàn trong mùa giải này. Người chơi tung
                    nhát búa đưa HP Vòm Trời về 0 sẽ được khắc tên vĩnh viễn cùng Tông Môn dẫn đầu
                    vào biên niên sử toàn máy chủ.
                  </p>
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={onStartGame}
                      className="px-5 py-2.5 rounded-[4px] bg-[#d4a24c] hover:bg-[#e6be72] text-[#060914] text-xs font-tech font-bold tracking-[0.15em] uppercase transition-colors duration-150 cursor-pointer inline-flex items-center gap-2"
                    >
                      <span>Vào Drop #01 · Giáng Búa Ngay</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#1f2636] border-t border-b border-[#1f2636]">
                  {normalizedChronicles.map((item, idx) => (
                    <article
                      key={item.id ?? idx}
                      className="py-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
                    >
                      <div className="md:col-span-3 space-y-1">
                        <p className="text-[11px] font-tech tracking-[0.18em] text-[#d4a24c] uppercase">
                          BIÊN NIÊN #{String(item.id).padStart(2, '0')} · TẦNG {item.vaultId}
                        </p>
                        <h3 className="font-display text-lg font-bold text-[#ece8df]">
                          {item.vaultName}
                        </h3>
                        <p className="text-xs font-tech text-[#7e7c76]">
                          {formatChronicleDate(item.shatteredAt)}
                        </p>
                      </div>

                      <div className="md:col-span-6">
                        <p className="font-serif-vn italic text-sm sm:text-base text-[#ece8df]/95 leading-relaxed">
                          “{item.chronicleText}”
                        </p>
                      </div>

                      <div className="md:col-span-3 space-y-1.5 text-xs font-tech md:text-right">
                        <p className="text-[#8c8a84]">
                          KẾT LIỄU:{' '}
                          <span className="text-[#ece8df] font-semibold">{item.lastHitPlayer}</span>
                        </p>
                        <p className="text-[#8c8a84]">
                          TÔNG MÔN DẪN ĐẦU:{' '}
                          <span className="text-[#d4a24c] font-semibold">{item.topGuild}</span>
                        </p>
                        <p className="text-[#7e7c76]">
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
            <div className="space-y-10">
              {/* Quick Launch + URL Copy Ledger */}
              <div className="border border-[#d4a24c]/30 rounded-[6px] bg-[#0c101a] p-6 sm:p-8 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1f2636] pb-5">
                  <div>
                    <p className="text-[11px] font-tech tracking-[0.2em] text-[#c85a2b] uppercase font-bold">
                      SẴN SÀNG PHÁT SÓNG · 1080 × 1920 VERTICAL
                    </p>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-[#ece8df] mt-1">
                      Biến Phiên TikTok LIVE Thành Chiến Trường Phá Trời
                    </h3>
                  </div>

                  {onOpenLiveMode && (
                    <button
                      type="button"
                      onClick={onOpenLiveMode}
                      className="px-5 py-2.5 rounded-[4px] bg-[#d4a24c] hover:bg-[#e6be72] text-[#060914] text-xs font-tech font-bold tracking-[0.15em] uppercase transition-colors duration-150 cursor-pointer inline-flex items-center gap-2 shrink-0 self-start md:self-auto"
                    >
                      <Radio className="w-4 h-4" />
                      <span>Mở Chế Độ Live 9:16</span>
                    </button>
                  )}
                </div>

                {/* Copyable OBS URLs */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="border border-[#1f2636] rounded-[4px] bg-[#060914] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-tech tracking-[0.16em] text-[#d4a24c] uppercase">
                        URL OBS THỰC CHIẾN (QUA TIKTOK-BRIDGE)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(obsLiveUrl, 'obs')}
                        className="text-[11px] font-tech text-[#ece8df] hover:text-[#d4a24c] inline-flex items-center gap-1 cursor-pointer bg-transparent border-none p-0"
                      >
                        {copiedKey === 'obs' ? <Check className="w-3.5 h-3.5 text-[#d4a24c]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'obs' ? 'Đã chép' : 'Sao chép'}</span>
                      </button>
                    </div>
                    <code className="block text-xs font-mono text-[#b5b0a4] break-all select-text">
                      {obsLiveUrl}
                    </code>
                  </div>

                  <div className="border border-[#1f2636] rounded-[4px] bg-[#060914] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-tech tracking-[0.16em] text-[#8c8a84] uppercase">
                        URL CHẠY THỬ DEMO SIMULATOR (KHÔNG CẦN LIVE)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(obsDemoUrl, 'demo')}
                        className="text-[11px] font-tech text-[#ece8df] hover:text-[#d4a24c] inline-flex items-center gap-1 cursor-pointer bg-transparent border-none p-0"
                      >
                        {copiedKey === 'demo' ? <Check className="w-3.5 h-3.5 text-[#d4a24c]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'demo' ? 'Đã chép' : 'Sao chép'}</span>
                      </button>
                    </div>
                    <code className="block text-xs font-mono text-[#b5b0a4] break-all select-text">
                      {obsDemoUrl}
                    </code>
                  </div>
                </div>
              </div>

              {/* 3-Step Setup Flow */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                  <div key={s.step} className="border-t border-[#d4a24c]/35 pt-4 space-y-2">
                    <p className="text-[11px] font-tech tracking-[0.2em] text-[#d4a24c] uppercase">
                      {s.step}
                    </p>
                    <h4 className="font-display text-lg font-bold text-[#ece8df]">{s.title}</h4>
                    <p className="text-xs sm:text-sm text-[#b5b0a4] leading-relaxed">{s.body}</p>
                  </div>
                ))}
              </div>

              {/* Viewer Command Mapping Table */}
              <div className="space-y-3">
                <h4 className="text-xs font-tech font-bold tracking-[0.18em] text-[#d4a24c] uppercase">
                  BẢNG QUY ĐỔI TƯƠNG TÁC KHÁN GIẢ TRÊN PHIÊN LIVE
                </h4>
                <div className="border-t border-b border-[#1f2636] divide-y divide-[#1f2636] text-xs sm:text-sm">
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
                      className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4"
                    >
                      <div className="sm:col-span-4 font-tech font-semibold text-[#ece8df]">
                        {row.input}
                      </div>
                      <div className="sm:col-span-8 text-[#b5b0a4]">{row.action}</div>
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
            <div className="space-y-10">
              <div className="border-l-2 border-[#d4a24c] pl-5 sm:pl-6 max-w-3xl space-y-2">
                <p className="text-[11px] font-tech tracking-[0.2em] text-[#d4a24c] uppercase">
                  BIÊN ĐẠO THÁI CỔ
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#ece8df]">
                  Đại Lò Rèn Vạn Cổ &amp; Mái Vòm Phong Ấn
                </h3>
                <p className="text-sm text-[#b5b0a4] leading-relaxed">
                  Từ thời Thái Cổ, bầu trời không phải là hư vô mà là một Mái Vòm Phong Ấn giam cầm
                  linh khí nhân gian. Trên đỉnh núi Bất Chu, vạn thợ rèn tề tựu quanh Vạn Cổ Đúc
                  Thần Đài — hội tụ hàng ngàn nhát búa trực tuyến cùng lúc để làm nứt vỡ từng tầng
                  trời, viết lại trật tự thiên đạo.
                </p>
              </div>

              {/* 6 Sky States */}
              <div className="space-y-4">
                <h4 className="text-xs font-tech font-bold tracking-[0.18em] text-[#d4a24c] uppercase">
                  LỤC TRỌNG THIÊN ĐẠO · 6 TRẠNG THÁI VÒM TRỜI
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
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
                      className="rounded-[6px] border border-[#1f2636] bg-[#0c101a] p-2.5 flex flex-col gap-2"
                    >
                      <div className="aspect-[4/3] rounded-[4px] overflow-hidden bg-[#060914] relative">
                        <img
                          src={`${cleanBase}assets/art/sky_states/${s.file}`}
                          alt={`Tầng ${s.id}: ${s.name}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-[3px] bg-[#060914]/90 text-[10px] font-tech font-bold text-[#d4a24c]">
                          {s.pct}
                        </span>
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-[#ece8df] font-tech">
                          {String(s.id).padStart(2, '0')} · {s.name}
                        </h5>
                        <p className="text-[11px] text-[#8c8a84] mt-0.5 leading-snug">{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4 Sacred Blacksmith Guilds */}
              <div className="space-y-4">
                <h4 className="text-xs font-tech font-bold tracking-[0.18em] text-[#d4a24c] uppercase">
                  TỨ ĐẠI THÁNH ĐỊA RÈN BÚA NHÂN GIAN
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      code: '01 · LÔI ĐÌNH TÔNG',
                      name: 'Thiên Thai Phường',
                      desc: 'Ngự trên đỉnh mây sấm sét, chuyên rèn Lôi Kiếm và búa sét tốc độ cao, nhát búa dứt khoát như tia chớp.',
                    },
                    {
                      code: '02 · VIÊM DƯƠNG PHÁI',
                      name: 'Phần Thiên Các',
                      desc: 'Tọa lạc giữa biển nham thạch cổ vực, điều khiển Hỏa Hẩu cực hạn, nung đỏ đe thép để thiêu rụi phòng ngự.',
                    },
                    {
                      code: '03 · SƠN NHẠC TÔNG',
                      name: 'Bất Chu Sơn',
                      desc: 'Dưới chân cột chống trời, đúc trọng chùy Huyền Vũ ngàn cân, mỗi cú giáng đè nát giáp trời.',
                    },
                    {
                      code: '04 · HUYỀN ÂM PHÁI',
                      name: 'Thái Ất Tông',
                      desc: 'Ẩn mình giữa rừng trúc bích ngọc, hòa tiếng búa như chuông cổ, gia cố đe thép và cộng hưởng cho toàn đội.',
                    },
                  ].map((g) => (
                    <div
                      key={g.code}
                      className="rounded-[6px] border border-[#1f2636] bg-[#0c101a] p-5 space-y-1.5"
                    >
                      <p className="text-[11px] font-tech tracking-[0.16em] text-[#d4a24c] uppercase">
                        {g.code}
                      </p>
                      <h5 className="font-display text-lg font-bold text-[#ece8df]">{g.name}</h5>
                      <p className="text-xs sm:text-sm text-[#b5b0a4] leading-relaxed">{g.desc}</p>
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
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1f2636] pb-4">
                <div className="inline-flex rounded-[4px] border border-[#1f2636] bg-[#0c101a] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCharacterViewMode('sects')}
                    className={`px-3.5 py-1.5 rounded-[3px] text-xs font-tech font-bold tracking-[0.12em] uppercase transition-colors duration-150 cursor-pointer ${
                      characterViewMode === 'sects'
                        ? 'bg-[#d4a24c] text-[#060914]'
                        : 'text-[#8c8a84] hover:text-[#ece8df]'
                    }`}
                  >
                    Tứ Đại Môn Phái (Q W E R)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharacterViewMode('wardrobe')}
                    className={`px-3.5 py-1.5 rounded-[3px] text-xs font-tech font-bold tracking-[0.12em] uppercase transition-colors duration-150 cursor-pointer ${
                      characterViewMode === 'wardrobe'
                        ? 'bg-[#d4a24c] text-[#060914]'
                        : 'text-[#8c8a84] hover:text-[#ece8df]'
                    }`}
                  >
                    Tủ Đồ Tiên Gia
                  </button>
                </div>

                <span className="text-xs font-tech text-[#8c8a84]">
                  {characterViewMode === 'sects'
                    ? 'Chọn môn phái để tra cứu 4 chiêu thức Q W E R'
                    : 'Trang phục rèn búa đã hoàn thiện trong Drop #01'}
                </span>
              </div>

              {characterViewMode === 'sects' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(Object.keys(PLAYER_CLASSES) as PlayerClassId[]).map((cId) => {
                      const cls = PLAYER_CLASSES[cId];
                      const isSelected = selectedClassId === cId;
                      return (
                        <button
                          key={cId}
                          type="button"
                          onClick={() => setSelectedClassId(cId)}
                          className={`p-3.5 rounded-[6px] border text-left cursor-pointer transition-colors duration-150 ${
                            isSelected
                              ? 'bg-[#121826] border-[#d4a24c] text-[#ece8df]'
                              : 'bg-[#0c101a] border-[#1f2636] text-[#b5b0a4] hover:border-[#364159]'
                          }`}
                        >
                          <p className="text-xs font-tech font-bold tracking-wider uppercase text-[#ece8df] truncate">
                            {cls.name}
                          </p>
                          <p className="text-[11px] text-[#d4a24c] font-tech mt-0.5 truncate">
                            {cls.sectTitle.split('·')[0].trim()}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {(() => {
                    const cls = PLAYER_CLASSES[selectedClassId];
                    return (
                      <div className="rounded-[6px] border border-[#1f2636] bg-[#0c101a] p-5 sm:p-6 space-y-5">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1f2636] pb-4">
                          <div>
                            <h3 className="font-display text-xl font-bold text-[#d4a24c]">
                              {cls.name} · {cls.sectTitle}
                            </h3>
                            <p className="font-serif-vn italic text-sm text-[#b5b0a4] mt-1">
                              “{cls.motto}”
                            </p>
                          </div>
                          <span className="text-xs font-tech tracking-[0.14em] uppercase text-[#ece8df] border border-[#2a3245] bg-[#060914] px-3 py-1.5 rounded-[4px] self-start md:self-auto">
                            Vũ khí: {cls.weaponName}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {(['Q', 'W', 'E', 'R'] as const).map((key) => {
                            const sk = cls.skills[key];
                            return (
                              <div
                                key={key}
                                className="rounded-[4px] border border-[#1f2636] bg-[#060914] p-3.5 flex flex-col justify-between gap-3"
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between text-[11px] font-tech">
                                    <span className="px-2 py-0.5 rounded-[3px] bg-[#d4a24c]/15 border border-[#d4a24c]/40 text-[#d4a24c] font-bold">
                                      PHÍM {key}
                                    </span>
                                    <span className="text-[#7e7c76]">{sk.typeTitle}</span>
                                  </div>
                                  <h5 className="text-sm font-bold text-[#ece8df] font-tech">
                                    {sk.name}
                                  </h5>
                                  <p className="text-xs text-[#b5b0a4] leading-relaxed">
                                    {sk.description}
                                  </p>
                                </div>
                                <div className="text-[11px] font-tech text-[#8c8a84] pt-2 border-t border-[#1f2636] flex justify-between">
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl">
                  {AVAILABLE_CHARACTER_SKINS.map((sk) => (
                    <div
                      key={sk.id}
                      className="rounded-[6px] border border-[#1f2636] bg-[#0c101a] p-4 flex flex-col gap-3"
                    >
                      <div className="w-full aspect-[3/4] rounded-[4px] overflow-hidden bg-[#060914] relative border border-[#1f2636]">
                        <img
                          src={`${cleanBase}${sk.cardPath}`}
                          alt={sk.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-[3px] bg-[#060914]/90 border border-[#d4a24c]/40 text-[10px] font-tech font-bold uppercase tracking-wider text-[#d4a24c]">
                          {sk.rarity.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <h5 className="font-display text-base font-bold text-[#ece8df]">
                          {sk.name}
                        </h5>
                        <p className="text-[11px] font-tech text-[#d4a24c] uppercase tracking-wider">
                          {sk.sectTitle}
                        </p>
                        <p className="text-xs text-[#b5b0a4] leading-relaxed">{sk.description}</p>
                        <p className="text-[11px] font-tech text-[#ece8df] pt-2 border-t border-[#1f2636]">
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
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
                  title: 'Hỏa Hẩu & Overdrive Tầng 3',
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
                  desc: 'Thợ rèn đang online xuất hiện đồng thời trên các tầng đài đá, tích lũy điểm cống hiến RCS và trừ máu nguyên tử trên máy chủ Cloudflare D1.',
                },
                {
                  num: '06',
                  meta: 'ĐA THIẾT BỊ · PHÁ TRỜI ID',
                  title: 'Lưu Trữ Đám Mây & 3 Slot Nhân Vật',
                  desc: 'Đăng nhập Google một chạm để đồng bộ vĩnh viễn túi đồ và tiến độ rèn giữa di động và máy tính với 3 slot môn phái độc lập.',
                },
              ].map((f) => (
                <div key={f.num} className="border-t border-[#1f2636] pt-4 space-y-1.5">
                  <p className="text-[11px] font-tech tracking-[0.18em] text-[#d4a24c] uppercase">
                    {f.num} · {f.meta}
                  </p>
                  <h4 className="font-display text-lg font-bold text-[#ece8df]">{f.title}</h4>
                  <p className="text-xs sm:text-sm text-[#b5b0a4] leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: TIN TỨC (PATCH NOTES) */}
          {/* ============================================================== */}
          {activeTab === 'news' && (
            <div className="divide-y divide-[#1f2636] border-t border-b border-[#1f2636] max-w-4xl">
              {[
                {
                  version: 'v4.0 · PHATROI.COM INTERACTIVE DROPS HUB & TIKTOK LIVE 9:16',
                  date: '26/12/2026',
                  tag: 'MỚI NHẤT',
                  points: [
                    'Ra mắt Trang chủ Interactive Drops Hub theo chuẩn Anti-AI Editorial, hiển thị máu Vòm Trời trực tiếp từ Cloudflare D1.',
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
                    'Ra mắt Tứ Đại Môn Phái: Lôi Đình Tông, Viêm Dương Phái, Sơn Nhạc Tông, Huyền Âm Phái với 16 tuyệt kỹ.',
                    'Đồng bộ tư thế vung búa và đòn đánh giữa các thợ rèn trên cùng chiến trường.',
                  ],
                },
              ].map((n) => (
                <article key={n.version} className="py-6 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                    <div className="space-y-1">
                      <span className="text-[11px] font-tech tracking-[0.18em] text-[#d4a24c] uppercase">
                        {n.tag} · {n.date}
                      </span>
                      <h4 className="font-display text-base sm:text-lg font-bold text-[#ece8df]">
                        {n.version}
                      </h4>
                    </div>
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#b5b0a4] leading-relaxed">
                    {n.points.map((pt, j) => (
                      <li key={j} className="pl-4 relative before:content-['—'] before:absolute before:left-0 before:text-[#d4a24c]">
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

      {/* 3. Solid Bottom Action Bar */}
      <footer className="w-full border-t border-[#1f2636] bg-[#060914] shrink-0">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <span className="text-xs font-tech tracking-[0.12em] text-[#8c8a84] uppercase truncate">
            PHÁ TRỜI · {meta.title}
          </span>

          <button
            type="button"
            onClick={onStartGame}
            className="px-5 py-2 rounded-[4px] bg-[#d4a24c] hover:bg-[#e6be72] text-[#060914] text-xs font-tech font-bold tracking-[0.15em] uppercase transition-colors duration-150 cursor-pointer inline-flex items-center gap-2 shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Vào Drop #01</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
