import React from 'react';
import { PlayerClassMeta, CHARACTER_SKINS, AVAILABLE_CHARACTER_SKINS } from '../game/rules';
import { Sparkles, Monitor } from 'lucide-react';
import { HEADER_ICON_ASSETS } from '../game/headerArtAssets';
import {
  RenderModePreference,
  EffectiveRenderMode,
  QualityTier,
  QUALITY_TIER_SETTINGS,
} from '../game/stage25dConfig';

export interface StatusModalProps {
  mode: 'paused' | 'gameover';
  playerTotalDamage?: number;
  playerTotalDamageBillions?: number; // legacy fallback
  maxCombo: number;
  perfectCount: number;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onSwitchCharacter?: () => void;
  muted?: boolean;
  onToggleMute?: () => void;
  playerClass?: PlayerClassMeta;
  activeCharacterName?: string;
  equippedSkinId?: string;
  onEquipSkin?: (skinId: string) => void;
  onOpenGuide?: () => void;
  renderModePref?: RenderModePreference;
  effectiveRenderMode?: EffectiveRenderMode;
  qualityTier?: QualityTier;
  webglSupported?: boolean;
  onChangeRenderMode?: (mode: RenderModePreference) => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  mode,
  playerTotalDamage,
  playerTotalDamageBillions,
  maxCombo,
  perfectCount,
  onResume,
  onRestart,
  onReturnTitle,
  onSwitchCharacter,
  muted = false,
  onToggleMute,
  playerClass,
  activeCharacterName,
  equippedSkinId = 'skin_default',
  onEquipSkin,
  onOpenGuide,
  renderModePref = 'auto',
  effectiveRenderMode = '2d',
  qualityTier = 'medium',
  webglSupported = true,
  onChangeRenderMode,
}) => {
  const currentDamage = Math.round(
    typeof playerTotalDamage === 'number'
      ? playerTotalDamage
      : (playerTotalDamageBillions || 0) * 1e9
  );
  const qualityMeta = QUALITY_TIER_SETTINGS[qualityTier];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'paused' ? 'Tạm Dừng Lò Rèn' : 'Đại Thắng Phá Trời'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85  animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-md bg-[#090D1A]/95 border border-[#d4a24c]/50 p-6 sm:p-7 text-center shadow-[0_10px_50px_rgba(0,0,0,0.9)]">
        {/* Ornate Top Border Flare */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent " />
        
        {/* Header Badge */}
        <div className="flex items-center justify-center gap-1.5 text-xs font-tech tracking-[0.2em] text-[#e8bd76] uppercase mb-1">
          <img
            src={HEADER_ICON_ASSETS.pauseTalisman}
            alt="Talisman"
            className="w-4 h-4 object-contain filter "
          />
          <span>{mode === 'paused' ? 'Định Thân Phù · Trận Pháp Tạm Ngưng' : 'Thiên Ma Bại Trận · Cửu Trọng Khai Mở'}</span>
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#e8bd76] mb-2 drop-shadow-[0_2px_10px_rgba(245,158,11,0.3)]">
          {mode === 'paused' ? 'LÒ RÈN TẠM DỪNG' : 'ĐẠI THẮNG PHÁ TRỜI'}
        </h2>

        {/* Current Active Character Capsule (If paused) */}
        {mode === 'paused' && (playerClass || activeCharacterName) && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0c101a]/90 border border-[#d4a24c]/30 text-xs font-tech text-slate-300 mb-3 shadow-inner">
            <span className="text-[#e8bd76]">Thợ Rèn Hiện Tại:</span>
            {playerClass && <span className="text-base">{playerClass.icon}</span>}
            <span className="font-bold text-[#e8bd76]">
              {activeCharacterName || 'Đệ Tử'}
            </span>
            {playerClass && (
              <span className="text-[11px] text-[#e8bd76] bg-cyan-950/70 border border-cyan-500/30 px-1.5 py-0.2 rounded">
                {playerClass.name}
              </span>
            )}
          </div>
        )}

        {/* 3 Tabular Combat Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5 my-4 font-tech">
          <div className="p-3 rounded-md bg-[#060810]/90 border border-slate-800/90 shadow-md">
            <div className="text-[11px] text-slate-400">Tổng Công Phá</div>
            <div className="text-sm sm:text-base font-bold text-[#e8bd76] tabular-nums">
              {currentDamage.toLocaleString('en-US')}
            </div>
          </div>
          <div className="p-3 rounded-md bg-[#060810]/90 border border-slate-800/90 shadow-md">
            <div className="text-[11px] text-slate-400">Đỉnh Combo</div>
            <div className="text-sm sm:text-base font-bold text-[#e8bd76] tabular-nums">{maxCombo}</div>
          </div>
          <div className="p-3 rounded-md bg-[#060810]/90 border border-slate-800/90 shadow-md">
            <div className="text-[11px] text-slate-400">Nhịp Hoàng Kim</div>
            <div className="text-sm sm:text-base font-bold text-red-400 tabular-nums">{perfectCount}</div>
          </div>
        </div>

        {/* Action Controls Section */}
        <div className="flex flex-col gap-2.5 mt-5">
          {mode === 'paused' ? (
            <>
              {/* 1. Primary Action: Tiếp Tục Rèn Đúc */}
              <button
                type="button"
                onClick={onResume}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-tech font-extrabold text-sm tracking-wider  cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.98]"
              >
                <img
                  src={HEADER_ICON_ASSETS.forgeHammer}
                  alt="Resume"
                  className="w-4 h-4 object-contain filter drop-shadow"
                />
                <span>TIẾP TỤC RÈN ĐÚC</span>
                <span className="text-[10px] bg-[#060914]/30 text-slate-950 px-1.5 py-0.5 rounded font-mono font-bold ml-1">
                  ESC / SPACE
                </span>
              </button>

              {/* 2. Secondary Row: Đổi Hồ Sơ & Bật/Tắt Âm Thanh */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Đổi Nhân Vật (Đổi Hồ Sơ) */}
                {onSwitchCharacter && (
                  <button
                    type="button"
                    onClick={onSwitchCharacter}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#0F1424] hover:bg-[#161F38] text-[#e8bd76] border border-[#d4a24c]/40 hover:border-amber-400 font-tech font-bold text-xs shadow-md cursor-pointer transition-all active:scale-[0.98] group"
                    title="Mở bảng Tam Đại Đạo Cơ để chọn hoặc tạo đệ tử khác"
                  >
                    <span className="text-sm group-hover:scale-110 transition-transform">
                      {playerClass?.icon || '◈'}
                    </span>
                    <span>ĐỔI HỒ SƠ (3 SLOTS)</span>
                  </button>
                )}

                {/* Bật / Tắt Âm Thanh */}
                {onToggleMute && (
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border font-tech font-bold text-xs shadow-md cursor-pointer transition-all active:scale-[0.98] ${
                      muted
                        ? 'bg-rose-950/40 border-rose-500/50 text-rose-300 hover:bg-rose-900/50'
                        : 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/50'
                    }`}
                    title="Bật/Tắt hiệu ứng âm thanh và nhạc nền [Phím M]"
                  >
                    <img
                      src={muted ? HEADER_ICON_ASSETS.soundOff : HEADER_ICON_ASSETS.soundOn}
                      alt={muted ? 'Muted' : 'Sound On'}
                      className="w-4 h-4 object-contain filter drop-shadow"
                    />
                    <span>{muted ? 'ÂM THANH: ĐÃ TẮT' : 'ÂM THANH: ĐANG BẬT'}</span>
                    <span className="text-[10px] opacity-75 font-mono font-normal">
                      [M]
                    </span>
                  </button>
                )}
              </div>

              {/* Hướng Dẫn & Cẩm Nang Bí Kíp Button */}
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-cyan-950/40 hover:bg-cyan-900/50 text-[#e8bd76] border border-cyan-500/50 hover:border-cyan-400 font-tech font-bold text-xs shadow-md cursor-pointer transition-all active:scale-[0.98]"
                  title="Mở cẩm nang hướng dẫn luật chơi, lò rèn, đe và các chiêu thức"
                >
                  <span className="text-base"></span>
                  <span>XEM CẨM NANG BÍ KÍP RÈN ĐÚC [?]</span>
                </button>
              )}

              {/* 2A. Chế Độ Đồ Họa (2.5D / 2D) */}
              {onChangeRenderMode && (
                <div className="p-2.5 rounded-md bg-[#0c101a]/70 border border-slate-800 flex flex-col gap-2 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-tech">
                    <span className="text-[#e8bd76] font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Monitor className="w-3.5 h-3.5 text-[#e8bd76]" />
                      <span>Chế Độ Đồ Họa (2.5D / 2D)</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded-full bg-[#060914]/90 border border-cyan-500/35 text-[10px] text-[#e8bd76] font-semibold"
                        title={`Mức chất lượng tự phát hiện: ${qualityMeta.labelVi}`}
                      >
                        {qualityMeta.labelVi}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          effectiveRenderMode === '25d'
                            ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                            : 'bg-amber-950/70 border-[#d4a24c]/40 text-[#e8bd76]'
                        }`}
                      >
                        {effectiveRenderMode === '25d' ? '2.5D' : '2D'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 font-tech">
                    {(
                      [
                        { id: 'auto', label: 'Tự động' },
                        { id: '25d', label: 'Three.js 2.5D' },
                        { id: '2d', label: '2D Tiết Kiệm Pin' },
                      ] as const
                    ).map((opt) => {
                      const isSelected = renderModePref === opt.id;
                      const isDisabled = opt.id === '25d' && !webglSupported;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => onChangeRenderMode(opt.id)}
                          aria-pressed={isSelected}
                          className={`px-2 py-2 rounded-md border text-[11px] font-bold transition-all ${
                            isDisabled
                              ? 'bg-[#060914]/40 border-slate-800/60 text-slate-600 cursor-not-allowed'
                              : isSelected
                              ? 'bg-cyan-500/20 border-cyan-400 text-[#e8bd76]  cursor-pointer'
                              : 'bg-[#060914]/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white cursor-pointer'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {!webglSupported && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-amber-950/50 border border-[#d4a24c]/40 text-[10px] font-tech text-[#e8bd76]">
                      Trình duyệt không hỗ trợ WebGL hoặc ngữ cảnh 3D bị gián đoạn — đã tự động chuyển về 2D Canvas.
                    </div>
                  )}
                </div>
              )}

              {/* 2B. Chiến Giáp: 5 Bộ Y Phục Môn Phái */}
              {onEquipSkin && (
                <div className="p-3 rounded-md bg-[#0c101a]/70 border border-slate-800 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-tech">
                    <span className="text-[#e8bd76] font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#e8bd76]" />
                      <span>CHIẾN GIÁP (CHỌN TRANG PHỤC):</span>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Đang mặc: <b className="text-[#e8bd76]">{CHARACTER_SKINS[equippedSkinId || 'skin_default']?.name}</b>
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 max-w-lg mx-auto w-full">
                    {AVAILABLE_CHARACTER_SKINS.map((sk) => {
                      const isEquipped = (equippedSkinId || 'skin_default') === sk.id;
                      return (
                        <button
                          key={sk.id}
                          type="button"
                          onClick={() => onEquipSkin(sk.id)}
                          className={`relative rounded-md border p-2 text-center cursor-pointer transition-all flex flex-col items-center gap-1.5 group ${
                            isEquipped
                              ? 'bg-slate-800/95 border-amber-400 ring-2 ring-amber-400/50 shadow-lg scale-[1.02] z-10'
                              : 'bg-[#060914]/70 border-slate-800 hover:border-slate-700 hover:bg-[#0c101a]/60'
                          }`}
                          title={`${sk.name} · ${sk.sectTitle}\n${sk.description}`}
                        >
                          {isEquipped && (
                            <div className="absolute -top-1.5 -right-1 px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[8px] font-bold z-20 shadow">
                              ĐANG MẶC
                            </div>
                          )}
                          <div className="w-full aspect-[3/4] rounded-lg overflow-hidden bg-[#0c101a]/90 relative border border-slate-700/50">
                            <img
                              src={`${import.meta.env.BASE_URL || './'}${sk.cardPath}`}
                              alt={sk.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                            <span className="absolute bottom-1 right-1.5 text-xs">{sk.icon}</span>
                          </div>
                          <span className={`text-[11px] font-tech font-bold leading-tight truncate w-full ${
                            isEquipped ? 'text-[#e8bd76]' : 'text-slate-200'
                          }`}>
                            {sk.name}
                          </span>
                          <span className="text-[9px] text-slate-400 font-tech truncate w-full">
                            {sk.sectTitle.split('·')[0].trim()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Restart and Title Actions */}
              <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={onRestart}
                  className="px-4 py-2 rounded-md bg-[#0c101a] hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 font-tech font-semibold text-xs cursor-pointer transition-colors"
                >
                  RÈN LẠI TỪ ĐẦU
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="px-4 py-2 rounded-md bg-[#0c101a] hover:bg-slate-800 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-900/40 font-tech font-semibold text-xs cursor-pointer transition-colors"
                >
                  VỀ TRANG CHỦ
                </button>
              </div>

              {/* 4. Version Badge & Force Clear Cache / Reload Helper */}
              <div className="pt-1 flex items-center justify-between text-[10px] font-tech text-slate-400 px-1">
                <span>Bản game: <b className="text-[#e8bd76]">v4.2 (Vạn Cổ Đúc Thần Đài)</b></span>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('pha_troi_cache_buster');
                    window.location.reload();
                  }}
                  className="text-[#e8bd76] hover:text-[#e8bd76] underline cursor-pointer flex items-center gap-1 font-bold"
                  title="Xóa cache trình duyệt và tải ngay phiên bản mới nhất"
                >
                  <span>Làm mới & Xóa Cache ⟳</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onRestart}
                className="w-full px-5 py-3 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-tech font-bold text-sm shadow-md cursor-pointer transition-colors"
              >
                TIẾN VÀO TẦNG TIẾP THEO
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full px-4 py-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 font-tech font-semibold text-sm cursor-pointer transition-colors"
              >
                VỀ TRANG CHỦ
              </button>
            </>
          )}
        </div>

        {/* Footer Hotkey Guidance Note */}
        <div className="mt-4 pt-3 border-t border-slate-800/60 text-[10px] font-tech text-slate-500 flex items-center justify-center gap-2">
          <span><kbd className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 text-[#e8bd76]">ESC</kbd> Đóng / Mở</span>
          <span>•</span>
          <span><kbd className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 text-[#e8bd76]">M</kbd> Bật/Tắt Âm</span>
          <span>•</span>
          <span><kbd className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">SPACE</kbd> Nện Búa</span>
        </div>
      </div>
    </div>
  );
};
