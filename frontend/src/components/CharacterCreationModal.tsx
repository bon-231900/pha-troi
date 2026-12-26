import React, { useState, useRef } from 'react';
import {
  PlayerClassId,
  PLAYER_CLASSES,
  CHARACTER_SKINS,
  AVAILABLE_CHARACTER_SKINS,
  getSkinOrDefault,
} from '../game/rules';
import { soundEngine } from '../game/audio';
import { Sparkles, Dices, Zap, Flame, Mountain, Music, ArrowRight, Check } from 'lucide-react';
import { InteractiveAltarPreview, InteractiveAltarPreviewRef } from './InteractiveAltarPreview';

interface CharacterCreationModalProps {
  currentClassId?: PlayerClassId | null;
  currentName?: string;
  currentSkinId?: string | null;
  isInitialCreation?: boolean;
  slotId?: 1 | 2 | 3;
  onConfirm: (classId: PlayerClassId, characterName: string, skinId?: string) => void;
  onCancel?: () => void;
}

const RANDOM_NAMES = [
  'Hàn Thiết', 'Mặc Lôi', 'Đoạn Giáp', 'Trầm Chung', 'Xích Đỉnh', 'Thạch Chùy',
  'Vô Tự', 'Thương Hỏa', 'Ám Lô', 'Bắc Thợ Cả', 'Thiết Nha', 'Lãnh Kiếm',
];

export const CharacterCreationModal: React.FC<CharacterCreationModalProps> = ({
  currentClassId = null,
  currentName = '',
  currentSkinId = null,
  isInitialCreation: _isInitialCreation = false,
  slotId,
  onConfirm,
  onCancel,
}) => {
  const [selectedClassId, setSelectedClassId] = useState<PlayerClassId>(currentClassId || 'thunder');
  const [selectedSkinId, setSelectedSkinId] = useState<string>(() => {
    return getSkinOrDefault(currentSkinId, currentClassId || 'thunder').id;
  });
  const [characterName, setCharacterName] = useState<string>(() => {
    if (currentName && currentName.trim().length > 0) return currentName;
    return `Thợ Rèn #${Math.floor(Math.random() * 8999 + 1000)}`;
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const altarPreviewRef = useRef<InteractiveAltarPreviewRef>(null);

  const selectedClass = PLAYER_CLASSES[selectedClassId];

  const handleRandomizeName = () => {
    const random = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
    setCharacterName(random);
    soundEngine.playAnvilStrike('GREAT', 'Q', false);
  };

  const handleSelectClass = (cId: PlayerClassId) => {
    setSelectedClassId(cId);
    setSelectedSkinId(getSkinOrDefault(undefined, cId).id);
    const cls = PLAYER_CLASSES[cId];
    soundEngine.playStanceSwitch(cls.stanceKey);
  };

  const handleSelectSkin = (sId: string) => {
    setSelectedSkinId(sId);
    soundEngine.playAnvilStrike('GREAT', 'Q', false);
  };

  const handleCommit = () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    soundEngine.unlockAudio();
    soundEngine.playGlobalBurstFanfare();
    setTimeout(() => {
      onConfirm(selectedClassId, characterName.trim() || 'Thợ Rèn Vô Danh', selectedSkinId);
    }, 400);
  };

  const getClassIcon = (cId: PlayerClassId) => {
    switch (cId) {
      case 'thunder':
        return <Zap className="w-4 h-4 text-[#9bc4d1]" />;
      case 'fire':
        return <Flame className="w-4 h-4 text-[#de8b5b]" />;
      case 'gravity':
        return <Mountain className="w-4 h-4 text-[#d9b168]" />;
      case 'mystic':
        return <Music className="w-4 h-4 text-[#8ec0a3]" />;
    }
  };

  const getEditorialClassTone = (cId: PlayerClassId) => {
    switch (cId) {
      case 'thunder':
        return { text: 'text-[#a8cedb]', badge: 'bg-[#1a2226] text-[#a8cedb] border-[#88b3c2]/40' };
      case 'fire':
        return { text: 'text-[#e59b6d]', badge: 'bg-[#261a14] text-[#e59b6d] border-[#d97b48]/40' };
      case 'gravity':
        return { text: 'text-[#e6c388]', badge: 'bg-[#241d13] text-[#e6c388] border-[#c89a4b]/45' };
      case 'mystic':
        return { text: 'text-[#9ac8ac]', badge: 'bg-[#17231c] text-[#9ac8ac] border-[#7eb394]/40' };
    }
  };

  const selectedTone = getEditorialClassTone(selectedClassId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-pt-ink/90 select-none overflow-y-auto">
      <div className="pt-modal-sheet pt-grain relative w-full max-w-6xl p-3 sm:p-4 lg:px-5 lg:py-3.5 flex flex-col gap-2.5 max-h-[95vh] overflow-y-auto">
        {/* Modal Header (Open Warm Editorial Strip) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-hairline-b pb-2 gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-[2px] bg-pt-brass" />
              <h2 className="text-sm sm:text-base font-bold font-display tracking-[0.06em] text-pt-brass-bright">
                {slotId ? `SLOT #${slotId} · KHỞI NGUYÊN CĂN CƠ` : 'KHỞI NGUYÊN CĂN CƠ · BÁI SƯ NHẬP PHÁI'}
              </h2>
            </div>
            <p className="text-[11px] text-pt-ash font-tech mt-0.5 leading-snug">
              Quy tắc Độc Nhất Căn Cơ: Mỗi thợ rèn chọn 1 Hệ Phái duy nhất · Có thể gõ thử cảm nhận phách lực môn phái trước khi nhập môn.
            </p>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="pt-btn-ghost text-xs px-3 py-1 cursor-pointer self-start sm:self-auto"
            >
              ✕ Quay Lại
            </button>
          )}
        </div>

        {/* 2.5D SPLIT SCREEN: LEFT PREVIEW + RIGHT CONFIGURATION */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT COLUMN: 2.5D INTERACTIVE ALTAR & OUTFIT SELECTOR */}
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            <InteractiveAltarPreview
              ref={altarPreviewRef}
              selectedClassId={selectedClassId}
              characterName={characterName}
              skinId={selectedSkinId}
            />

            {/* Sect Outfits & Robe Selector (Compact height so cards NEVER clip at 1280x800) */}
            <div className="pt-2 pt-hairline-t flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-tech">
                <span className="text-pt-brass-bright font-bold uppercase tracking-[0.08em] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-pt-brass shrink-0" />
                  <span>TRANG PHỤC THẦN KHÍ</span>
                </span>
                <span className="text-[10.5px] text-pt-ash whitespace-nowrap">
                  Đang chọn: <b className="text-pt-brass-bright">{CHARACTER_SKINS[selectedSkinId]?.name || 'Phục Trang'}</b>
                </span>
              </div>

              {/* Verified Outfit Cards Row */}
              <div className="grid grid-cols-3 gap-2 w-full">
                {AVAILABLE_CHARACTER_SKINS.map((sk) => {
                  const isSelected = selectedSkinId === sk.id;
                  const isSectMatch = sk.sectId === selectedClassId;
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => handleSelectSkin(sk.id)}
                      className={`pt-tactile relative rounded-[5px] border p-1.5 text-center cursor-pointer flex flex-col items-center gap-1 group ${
                        isSelected
                          ? 'bg-pt-stone-hover border-pt-brass ring-1 ring-pt-brass/40 z-10'
                          : 'bg-pt-stone-deep border-pt-hairline hover:border-pt-hairline-strong hover:bg-pt-stone'
                      }`}
                      title={`${sk.name} · ${sk.sectTitle}\n${sk.description}`}
                    >
                      {/* Sect Recommended Tag */}
                      {isSectMatch ? (
                        <div className="absolute -top-1.5 right-1 px-1.5 py-0.5 rounded-[3px] bg-pt-brass text-pt-ink text-[8px] font-bold tracking-wider z-20">
                          CHUẨN HỆ
                        </div>
                      ) : sk.sectId === 'neutral' ? (
                        <div className="absolute -top-1.5 right-1 px-1.5 py-0.5 rounded-[3px] bg-pt-stone-hover border border-pt-hairline-strong text-pt-ivory text-[8px] font-bold tracking-wider z-20">
                          TOÀN HỆ
                        </div>
                      ) : null}

                      {/* Outfit Card Image (tuned height so bottom never clips at 1280x800) */}
                      <div className="w-full h-[108px] sm:h-[114px] rounded-[3px] overflow-hidden bg-pt-ink relative border border-pt-hairline">
                        <img
                          src={`${import.meta.env.BASE_URL || './'}${sk.cardPath}`}
                          alt={sk.name}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-pt-ink/80 via-transparent to-transparent pointer-events-none" />
                        <span className="absolute bottom-1 right-1.5 text-[11px]">{sk.icon}</span>
                      </div>

                      {/* Outfit Name & Details */}
                      <span className={`text-[10.5px] font-tech font-bold leading-tight w-full ${
                        isSelected ? 'text-pt-brass-bright' : 'text-pt-ivory'
                      }`}>
                        {sk.name}
                      </span>
                      <span className="text-[9px] text-pt-ash font-tech leading-tight w-full">
                        {sk.sectTitle.split('·')[0].trim()}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Lore / Description Line (no truncation) */}
              <div className="text-[10px] font-tech text-pt-ash italic leading-snug pt-0.5">
                {CHARACTER_SKINS[selectedSkinId]?.description || ''}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: SECT SELECTION, SKILLS, AND COMMIT */}
          <div className="lg:col-span-7 flex flex-col gap-2.5 lg:border-l lg:border-pt-hairline lg:pl-4">
            {/* Character Name Input Row */}
            <div className="pb-2.5 pt-hairline-b flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
              <div className="pt-kicker whitespace-nowrap">
                ĐẠO HIỆU THỢ RÈN
              </div>
              <div className="flex items-center gap-2 flex-1">
                <input
                  type="text"
                  maxLength={24}
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  placeholder="Nhập tên nhân vật..."
                  className="flex-1 bg-pt-ink border border-pt-hairline-strong focus:border-pt-brass px-3 py-1.5 rounded-[5px] text-sm font-tech text-pt-ivory-bright outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={handleRandomizeName}
                  className="pt-btn-bronze px-3 py-1.5 text-xs font-tech cursor-pointer shrink-0"
                  title="Ngẫu nhiên tên thợ rèn hào hiệp"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>Ngẫu Nhiên</span>
                </button>
              </div>
            </div>

            {/* 4 Class Cards Grid (Full non-truncated DEX / SPI subtitles) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(PLAYER_CLASSES) as PlayerClassId[]).map((cId) => {
                const cls = PLAYER_CLASSES[cId];
                const tone = getEditorialClassTone(cId);
                const isSelected = selectedClassId === cId;
                return (
                  <button
                    key={cId}
                    type="button"
                    onClick={() => handleSelectClass(cId)}
                    className={`pt-tactile p-2.5 rounded-[5px] border text-left cursor-pointer flex flex-col justify-between gap-1.5 relative ${
                      isSelected
                        ? 'bg-pt-stone-hover border-pt-brass ring-1 ring-pt-brass/35'
                        : 'bg-pt-stone-deep border-pt-hairline hover:border-pt-hairline-strong hover:bg-pt-stone'
                    }`}
                  >
                    {/* Selected check badge */}
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-4 h-4 rounded-[3px] bg-pt-brass text-pt-ink flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-1.5 mb-1 pr-4">
                        <div className="w-5 h-5 rounded-[3px] flex items-center justify-center bg-pt-ink border border-pt-hairline shrink-0">
                          {getClassIcon(cId)}
                        </div>
                        <h3 className={`text-xs font-bold font-tech leading-tight ${tone.text}`}>
                          {cls.name}
                        </h3>
                      </div>
                      <div className="text-[10px] text-pt-ivory/90 font-tech font-medium leading-tight">
                        {cls.sectTitle.split('·')[0].trim()}
                      </div>
                    </div>

                    {/* Non-truncated primary stat lines */}
                    <div className="flex flex-col gap-0.5 text-[9.5px] text-pt-ash font-tech pt-1 pt-hairline-t leading-tight">
                      {cls.primaryStats.map((stat) => (
                        <span key={stat}>{stat}</span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Class Deep-Dive Showcase (Open editorial hairlines instead of nested card walls) */}
            <div className="pt-2.5 pt-hairline-t flex flex-col gap-2">
              {/* Header of Class */}
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 pt-hairline-b pb-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10.5px] px-2 py-0.5 rounded-[3px] border font-tech font-bold ${selectedTone.badge}`}>
                      {selectedClass.sectTitle}
                    </span>
                    <span className="text-[11px] text-pt-ash font-tech">Vũ khí: {selectedClass.weaponName}</span>
                  </div>
                  <p className="text-[11px] text-pt-brass-bright/90 italic font-serif-vn mt-1">
                    “{selectedClass.motto}”
                  </p>
                </div>

                <div className="text-left sm:text-right font-tech text-[11px]">
                  <span className="text-pt-ash">Đặc tính: </span>
                  <span className="text-pt-brass-bright font-semibold">{selectedClass.roleSummary}</span>
                </div>
              </div>

              {/* 4 Skills [Q] [W] [E] [R] Evolution Grid (ZERO line-clamp truncation!) */}
              <div>
                <div className="text-[10px] font-tech font-bold text-pt-brass-bright uppercase tracking-[0.08em] mb-1.5 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-pt-brass" />
                  <span>BỘ 4 KỸ NĂNG TIẾN HÓA CỦA {selectedClass.name.toUpperCase()} (Q · W · E · R)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-tech">
                  {(['Q', 'W', 'E', 'R'] as const).map((slotKey) => {
                    const sk = selectedClass.skills[slotKey];
                    return (
                      <div
                        key={slotKey}
                        className="p-2.5 rounded-[5px] bg-pt-stone-deep border border-pt-hairline flex items-start gap-2"
                      >
                        <div className="w-7 h-7 rounded-[3px] bg-pt-ink border border-pt-hairline-strong flex flex-col items-center justify-center shrink-0">
                          <span className="text-[11px] font-bold text-pt-brass-bright leading-none">[{slotKey}]</span>
                          <span className="text-[7.5px] text-pt-ash mt-0.5 leading-none">{sk.unlockLevel === 1 ? 'Lv.1' : `Lv.${sk.unlockLevel}`}</span>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1.5 mb-0.5">
                            <span className="font-bold text-pt-ivory-bright text-xs leading-tight">
                              {sk.name}
                            </span>
                            <span className="text-[9.5px] text-pt-brass-bright shrink-0 whitespace-nowrap">
                              {sk.cooldownSec > 0 ? `CD ${sk.cooldownSec}s` : sk.overdriveCost > 0 ? `Tốn ${sk.overdriveCost} OD` : 'Nội tại'}
                            </span>
                          </div>
                          <div className="text-[9.5px] text-pt-brass font-medium mb-0.5 leading-tight">
                            {sk.typeTitle}
                          </div>
                          <p className="text-[10.5px] text-pt-ivory/80 leading-[1.38]">
                            {sk.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sub-Classes Future Specialization */}
              <div className="pt-1.5 pt-hairline-t text-[11px] font-tech text-pt-ash leading-snug">
                <span className="text-pt-ivory font-semibold">2 Nhánh Chuyển Chức (Lv.120): </span>
                <span className="text-pt-brass-bright">① {selectedClass.subClasses.a.name} ({selectedClass.subClasses.a.focus})</span>
                <span> · </span>
                <span className="text-pt-jade">② {selectedClass.subClasses.b.name} ({selectedClass.subClasses.b.focus})</span>
              </div>
            </div>

            {/* CTA Confirmation Row */}
            <div className="pt-2.5 pt-hairline-t flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="text-[11px] text-pt-ash font-tech leading-snug">
                Sau khi bái sư, 4 phím Q W E R mở khóa bộ chiêu thức tiến hóa của {selectedClass.name}.
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCommit}
                className="pt-btn-brass group px-5 py-2.5 font-tech text-xs tracking-[0.11em] uppercase cursor-pointer shrink-0"
              >
                <span>BÁI SƯ NHẬP PHÁI — BƯỚC VÀO THIÊN TRẬN</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
