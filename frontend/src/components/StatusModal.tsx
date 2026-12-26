import React from 'react';
import { PlayerClassMeta, CHARACTER_SKINS, AVAILABLE_CHARACTER_SKINS } from '../game/rules';
import { Sparkles, Monitor } from 'lucide-react';
import { HEADER_ICON_ASSETS } from '../game/headerArtAssets';
import {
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
  qualityTier?: QualityTier;
  webglSupported?: boolean;
  onChangeQualityTier?: (tier: QualityTier) => void;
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
  qualityTier = 'medium',
  webglSupported = true,
  onChangeQualityTier,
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-pt-ink/85  animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-[5px] bg-pt-basalt/95 border border-pt-brass/50 p-6 sm:p-7 text-center shadow-lg">
        {/* Ornate Top Border Flare */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-pt-brass-bright to-transparent" />
        
        {/* Header Badge */}
        <div className="flex items-center justify-center gap-1.5 text-xs font-sans tracking-[0.2em] text-pt-brass-bright uppercase mb-1">
          <img
            src={HEADER_ICON_ASSETS.pauseTalisman}
            alt="Talisman"
            className="w-4 h-4 object-contain filter"
          />
          <span>{mode === 'paused' ? 'Định Thân Phù · Trận Pháp Tạm Ngưng' : 'Thiên Ma Bại Trận · Cửu Trọng Khai Mở'}</span>
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-pt-brass-bright mb-2 drop-shadow-lg">
          {mode === 'paused' ? 'LÒ RÈN TẠM DỪNG' : 'ĐẠI THẮNG PHÁ TRỜI'}
        </h2>

        {/* Current Active Character Capsule (If paused) */}
        {mode === 'paused' && (playerClass || activeCharacterName) && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[5px] bg-pt-basalt/90 border border-pt-brass/30 text-xs font-sans text-pt-ivory mb-3 shadow-inner">
            <span className="text-pt-brass-bright">Thợ Rèn Hiện Tại:</span>
            {playerClass && <span className="text-base">{playerClass.icon}</span>}
            <span className="font-bold text-pt-brass-bright">
              {activeCharacterName || 'Đệ Tử'}
            </span>
            {playerClass && (
              <span className="text-[11px] text-pt-brass-bright bg-pt-stone/70 border border-pt-brass/30 px-1.5 py-0.2 rounded">
                {playerClass.name}
              </span>
            )}
          </div>
        )}

        {/* 3 Tabular Combat Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5 my-4 font-sans">
          <div className="p-3 rounded-[5px] bg-pt-ink/90 border border-pt-hairline/90 shadow-md">
            <div className="text-[11px] text-pt-ash">Tổng Công Phá</div>
            <div className="text-sm sm:text-base font-bold text-pt-brass-bright tabular-nums">
              {currentDamage.toLocaleString('en-US')}
            </div>
          </div>
          <div className="p-3 rounded-[5px] bg-pt-ink/90 border border-pt-hairline/90 shadow-md">
            <div className="text-[11px] text-pt-ash">Đỉnh Combo</div>
            <div className="text-sm sm:text-base font-bold text-pt-brass-bright tabular-nums">{maxCombo}</div>
          </div>
          <div className="p-3 rounded-[5px] bg-pt-ink/90 border border-pt-hairline/90 shadow-md">
            <div className="text-[11px] text-pt-ash">Nhịp Hoàng Kim</div>
            <div className="text-sm sm:text-base font-bold text-pt-cinnabar-bright tabular-nums">{perfectCount}</div>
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
                className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-[5px] bg-gradient-to-r from-pt-brass via-pt-brass-bright to-pt-brass hover:from-pt-brass-bright hover:to-pt-brass-bright text-pt-ink font-sans font-extrabold text-sm tracking-wider  cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.98]"
              >
                <img
                  src={HEADER_ICON_ASSETS.forgeHammer}
                  alt="Resume"
                  className="w-4 h-4 object-contain filter drop-shadow"
                />
                <span>TIẾP TỤC RÈN ĐÚC</span>
                <span className="text-[11px] bg-pt-ink/30 text-pt-ink px-1.5 py-0.5 rounded font-mono font-bold ml-1">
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
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[5px] bg-pt-stone hover:bg-pt-stone-hover text-pt-brass-bright border border-pt-brass/40 hover:border-pt-brass-bright font-sans font-bold text-xs shadow-md cursor-pointer transition-all active:scale-[0.98] group"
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
                    className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-[5px] border font-sans font-bold text-xs shadow-md cursor-pointer transition-all active:scale-[0.98] ${
                      muted
                        ? 'bg-pt-cinnabar/40 border-pt-cinnabar/50 text-pt-cinnabar-bright hover:bg-pt-cinnabar/50'
                        : 'bg-pt-jade/40 border-pt-jade/50 text-pt-jade hover:bg-pt-jade/50'
                    }`}
                    title="Bật/Tắt hiệu ứng âm thanh và nhạc nền [Phím M]"
                  >
                    <img
                      src={muted ? HEADER_ICON_ASSETS.soundOff : HEADER_ICON_ASSETS.soundOn}
                      alt={muted ? 'Muted' : 'Sound On'}
                      className="w-4 h-4 object-contain filter drop-shadow"
                    />
                    <span>{muted ? 'ÂM THANH: ĐÃ TẮT' : 'ÂM THANH: ĐANG BẬT'}</span>
                    <span className="text-[11px] opacity-75 font-mono font-normal">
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
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-[5px] bg-pt-stone/40 hover:bg-pt-stone/50 text-pt-brass-bright border border-pt-brass/50 hover:border-pt-brass-bright font-sans font-bold text-xs shadow-md cursor-pointer transition-all active:scale-[0.98]"
                  title="Mở cẩm nang hướng dẫn luật chơi, lò rèn, đe và các chiêu thức"
                >
                  <span className="text-base"></span>
                  <span>XEM CẨM NANG BÍ KÍP RÈN ĐÚC [?]</span>
                </button>
              )}

              {/* 2A. Chất Lượng Đồ Họa 2.5D */}
              {onChangeQualityTier && (
                <div className="p-2.5 rounded-[5px] bg-pt-basalt/90 border border-pt-hairline flex flex-col gap-2 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-sans">
                    <span className="text-pt-brass-bright font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Monitor className="w-3.5 h-3.5 text-pt-brass" />
                      <span>Chất Lượng Đồ Họa 2.5D</span>
                    </span>
                    <span
                      className="px-2 py-0.5 rounded bg-pt-ink border border-pt-hairline-strong text-[11px] text-pt-ash font-semibold"
                      title={`Mức chất lượng đang dùng: ${qualityMeta.labelVi}`}
                    >
                      {qualityMeta.labelVi}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 font-sans">
                    {(
                      [
                        { id: 'high', label: 'Cao' },
                        { id: 'medium', label: 'Trung Bình' },
                        { id: 'lite', label: 'Nhẹ' },
                      ] as const
                    ).map((opt) => {
                      const isSelected = qualityTier === opt.id;
                      const isDisabled = !webglSupported;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => onChangeQualityTier(opt.id)}
                          aria-pressed={isSelected}
                          className={`px-2 py-2 rounded-[5px] border text-[11px] font-bold transition-all ${
                            isDisabled
                              ? 'bg-pt-ink/50 border-pt-hairline text-pt-ash cursor-not-allowed'
                              : isSelected
                              ? 'bg-pt-brass/20 border-pt-brass text-pt-brass-bright cursor-pointer'
                              : 'bg-pt-ink/80 border-pt-hairline text-pt-ash hover:border-pt-hairline-strong hover:text-pt-ivory cursor-pointer'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {!webglSupported && (
                    <div className="px-2.5 py-1.5 rounded bg-pt-cinnabar/15 border border-pt-cinnabar/40 text-[11px] font-sans text-pt-ash">
                      Trình duyệt hiện chưa bật WebGL hoặc ngữ cảnh GPU bị gián đoạn. Hãy bật Tăng tốc phần cứng (Hardware Acceleration) để mở sân khấu 2.5D.
                    </div>
                  )}
                </div>
              )}

              {/* 2B. Chiến Giáp: 5 Bộ Y Phục Môn Phái */}
              {onEquipSkin && (
                <div className="p-3 rounded-[5px] bg-pt-basalt/70 border border-pt-hairline flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-sans">
                    <span className="text-pt-brass-bright font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-pt-brass-bright" />
                      <span>CHIẾN GIÁP (CHỌN TRANG PHỤC):</span>
                    </span>
                    <span className="text-[11px] text-pt-ash">
                      Đang mặc: <b className="text-pt-brass-bright">{CHARACTER_SKINS[equippedSkinId || 'skin_default']?.name}</b>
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
                          className={`relative rounded-[5px] border p-2 text-center cursor-pointer transition-all flex flex-col items-center gap-1.5 group ${
                            isEquipped
                              ? 'bg-pt-stone/95 border-pt-brass-bright ring-2 ring-pt-brass-bright/50 shadow-lg scale-[1.02] z-10'
                              : 'bg-pt-ink/70 border-pt-hairline hover:border-pt-hairline-strong hover:bg-pt-basalt/60'
                          }`}
                          title={`${sk.name} · ${sk.sectTitle}\n${sk.description}`}
                        >
                          {isEquipped && (
                            <div className="absolute -top-1.5 -right-1 px-1.5 py-0.5 rounded-[5px] bg-pt-jade text-pt-ink text-[11px] font-bold z-20 shadow">
                              ĐANG MẶC
                            </div>
                          )}
                          <div className="w-full aspect-[3/4] rounded-[5px] overflow-hidden bg-pt-basalt/90 relative border border-pt-hairline-strong/50">
                            <img
                              src={`${import.meta.env.BASE_URL || './'}${sk.cardPath}`}
                              alt={sk.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                            <span className="absolute bottom-1 right-1.5 text-xs">{sk.icon}</span>
                          </div>
                          <span className={`text-[11px] font-sans font-bold leading-tight truncate w-full ${
                            isEquipped ? 'text-pt-brass-bright' : 'text-pt-ivory'
                          }`}>
                            {sk.name}
                          </span>
                          <span className="text-[11px] text-pt-ash font-sans truncate w-full">
                            {sk.sectTitle.split('·')[0].trim()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Restart and Title Actions */}
              <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-pt-hairline/80">
                <button
                  type="button"
                  onClick={onRestart}
                  className="px-4 py-2 rounded-[5px] bg-pt-basalt hover:bg-pt-stone text-pt-ivory hover:text-white border border-pt-hairline hover:border-pt-hairline-strong font-sans font-semibold text-xs cursor-pointer transition-colors"
                >
                  RÈN LẠI TỪ ĐẦU
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="px-4 py-2 rounded-[5px] bg-pt-basalt hover:bg-pt-stone text-pt-ash hover:text-pt-cinnabar-bright border border-pt-hairline hover:border-pt-cinnabar/40 font-sans font-semibold text-xs cursor-pointer transition-colors"
                >
                  VỀ TRANG CHỦ
                </button>
              </div>

              {/* 4. Version Badge & Force Clear Cache / Reload Helper */}
              <div className="pt-1 flex items-center justify-between text-[11px] font-sans text-pt-ash px-1">
                <span>Bản game: <b className="text-pt-brass-bright">v4.2 (Vạn Cổ Đúc Thần Đài)</b></span>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('pha_troi_cache_buster');
                    window.location.reload();
                  }}
                  className="text-pt-brass-bright hover:text-pt-brass-bright underline cursor-pointer flex items-center gap-1 font-bold"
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
                className="w-full px-5 py-3 rounded-[5px] bg-pt-brass-bright hover:bg-pt-brass-bright text-pt-ink font-sans font-bold text-sm shadow-md cursor-pointer transition-colors"
              >
                TIẾN VÀO TẦNG TIẾP THEO
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full px-4 py-2.5 rounded-[5px] bg-pt-stone hover:bg-pt-stone-hover text-pt-ivory font-sans font-semibold text-sm cursor-pointer transition-colors"
              >
                VỀ TRANG CHỦ
              </button>
            </>
          )}
        </div>

        {/* Footer Hotkey Guidance Note */}
        <div className="mt-4 pt-3 border-t border-pt-hairline/60 text-[11px] font-sans text-pt-ash flex items-center justify-center gap-2">
          <span><kbd className="px-1 py-0.5 rounded bg-pt-stone border border-pt-hairline-strong text-pt-brass-bright">ESC</kbd> Đóng / Mở</span>
          <span>•</span>
          <span><kbd className="px-1 py-0.5 rounded bg-pt-stone border border-pt-hairline-strong text-pt-brass-bright">M</kbd> Bật/Tắt Âm</span>
          <span>•</span>
          <span><kbd className="px-1 py-0.5 rounded bg-pt-stone border border-pt-hairline-strong text-pt-ivory">SPACE</kbd> Nện Búa</span>
        </div>
      </div>
    </div>
  );
};
