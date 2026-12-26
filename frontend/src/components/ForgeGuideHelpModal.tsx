import React, { useState } from 'react';
import { Hammer, Flame, Zap, Shield, Sparkles, X, BookOpen, Layers, HeartHandshake } from 'lucide-react';

export interface ForgeGuideHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerClassName?: string;
}

export const ForgeGuideHelpModal: React.FC<ForgeGuideHelpModalProps> = ({
  isOpen,
  onClose,
  playerClassName = 'Thần Đúc Giả',
}) => {
  const [activeTab, setActiveTab] = useState<'basics' | 'furnace' | 'skills' | 'forge' | 'raid'>('basics');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cẩm nang bí kíp rèn đúc"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-pt-ink/80  select-none pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-gradient-to-b from-pt-stone via-pt-basalt to-pt-ink border border-pt-brass/60 rounded-[5px] shadow-lg overflow-hidden flex flex-col max-h-[90vh] text-pt-ivory font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Decorative Amber Line */}
        <div className="h-1.5 bg-gradient-to-r from-pt-brass via-pt-cinnabar to-pt-brass w-full" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-pt-brass/20 bg-pt-basalt/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[5px] bg-pt-brass/20 border border-pt-brass-bright/50 flex items-center justify-center text-pt-brass-bright">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] text-pt-brass-bright font-bold uppercase tracking-widest flex items-center gap-1.5">
                <span>Cẩm nang</span>
                <span className="text-pt-ash">•</span>
                <span className="text-pt-brass-bright">{playerClassName}</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-pt-brass-bright">
                Hướng dẫn rèn
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-[5px] bg-pt-stone/80 hover:bg-pt-cinnabar border border-pt-hairline-strong hover:border-pt-cinnabar/50 flex items-center justify-center text-pt-ivory hover:text-pt-ivory transition cursor-pointer"
            title="Đóng [ESC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 bg-pt-ink border-b border-pt-hairline overflow-x-auto scrollbar-none">
          {[
            { id: 'basics', label: '1. Nhịp búa', icon: Hammer },
            { id: 'furnace', label: '2. Nhiệt và giáp', icon: Flame },
            { id: 'skills', label: '3. Kỹ pháp', icon: Zap },
            { id: 'forge', label: '4. Trang bị', icon: Shield },
            { id: 'raid', label: '5. Độ bền đe chung', icon: HeartHandshake },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-pt-brass/20 border border-pt-brass-bright/70 text-pt-brass-bright '
                    : 'bg-pt-basalt/40 border border-transparent text-pt-ash hover:text-pt-ivory hover:bg-pt-stone/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-pt-brass-bright' : 'text-pt-ash'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* TAB 1: BASICS */}
          {activeTab === 'basics' && (
            <div className="space-y-4">
              <div className="p-4 rounded-[5px] bg-pt-stone/20 border border-pt-brass/30 flex items-start gap-3">
                <Hammer className="w-6 h-6 text-pt-brass-bright shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-pt-brass-bright mb-1">Nện búa theo nhịp</h4>
                  <p className="text-xs text-pt-ivory leading-relaxed">
                    Chạm vào đe hoặc nhấn <strong className="text-pt-brass-bright">phím cách</strong> để nện búa. Canh vạch trắng đi qua vùng đồng trên thanh nhịp.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline">
                  <div className="text-xs font-bold text-pt-brass-bright mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-pt-brass-bright" />
                    <span>Chính nhịp · ×3,5</span>
                  </div>
                  <p className="text-xs text-pt-ash leading-relaxed">
                    Gõ khi vạch trắng qua vùng đồng. Mỗi nhịp chỉ được tính một lần. Khi vỡ giáp, nhịp tăng từ 100 lên 120 BPM và sát thương vượt giáp ×2,5.
                  </p>
                </div>

                <div className="p-3.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline">
                  <div className="text-xs font-bold text-pt-cinnabar-bright mb-1 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-pt-cinnabar-bright" />
                    <span>Phản chấn · ×5</span>
                  </div>
                  <p className="text-xs text-pt-ash leading-relaxed">
                    Gõ khi hai vòng trùng nhau để phá 25% giáp riêng và nạp 4 điểm áp lực. Trượt mất 12% độ bền và nửa chuỗi. Khi độ bền về 0, sát thương giảm 25%.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FURNACE */}
          {activeTab === 'furnace' && (
            <div className="space-y-4">
              <div className="p-4 rounded-[5px] bg-pt-cinnabar/25 border border-pt-cinnabar/40 flex items-start gap-3">
                <Flame className="w-6 h-6 text-pt-cinnabar-bright shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-pt-cinnabar-bright mb-1">Lò chung và nhiệt cá nhân</h4>
                  <p className="text-xs text-pt-ivory leading-relaxed">
                    Lò ở phía trên là lò chung. Mọi người cùng góp nhiệt và phá giáp của vòm đang đánh.
                  </p>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-pt-ivory">
                Nhiệt bên cạnh phím Q là nhiệt của bạn. Giữ vạch trắng trong dải màu đồng từ 700 đến 920°C.
                Nếu chạm 1.000°C, dùng W để trở lại 740°C hoặc chờ 3 giây cho đe nguội.
              </p>
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="space-y-4 text-sm leading-relaxed text-pt-ivory">
              <h3 className="text-pt-brass-bright font-bold">Tổng cấp lò mở kỹ năng</h3>
              <p>Q · Cấp 1 — Gõ búa. Đòn thường tăng 45°C, chính nhịp tăng 70°C. Đe nguội 35°C mỗi giây.</p>
              <p>W · Cấp 3 — Xả tối đa 260°C thành sát thương xuyên giáp. Xả từ 200°C hồi 4% độ bền cá nhân. Giữ 700–920°C để tăng sát thương ×1,8 và phá giáp thêm 25%. Chạm 1.000°C làm giảm 40% sát thương trong 3 giây hoặc đến khi xả.</p>
              <p>E · Cấp 7 — Dùng 8 điểm áp lực. R · Cấp 12 — Dùng 16 điểm. Tối đa 24 điểm.</p>
              <p>Thiên phạt · Gõ khi hai vòng trùng nhau để gây sát thương ×5, nạp 4 áp lực và phá 25% giáp riêng. Phá hết giáp mở 20 giây ở 120 BPM với sát thương ×2,5. Bỏ lỡ mất 12% độ bền và nửa chuỗi. Cạn độ bền giảm 25% sát thương.</p>
              <h3 className="text-pt-brass-bright font-bold">Khắc ấn theo phiên</h3>
              <p>Mỗi 90 nhịp có gõ, chọn một trong ba ấn bằng phím 1–3 hoặc chạm. Tối đa sáu ấn. Đổi nhân vật, chuyển tầng hoặc về trang chủ sẽ xóa các ấn.</p>
            </div>
          )}

          {/* TAB 4: FORGE */}
          {activeTab === 'forge' && (
            <div className="space-y-4">
              <div className="p-4 rounded-[5px] bg-pt-stone border border-pt-brass/40 flex items-start gap-3">
                <Shield className="w-6 h-6 text-pt-brass-bright shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-pt-brass-bright mb-1">Bản Mệnh Thần Khí</h4>
                  <p className="text-xs text-pt-ivory leading-relaxed">
                    Vào <strong className="text-pt-brass-bright">Lò Rèn → Kho Khí</strong> để tôi luyện trang bị. Khi đạt cấp 20, đột phá để tăng phẩm bậc. Chọn đá trong túi để khảm vào ô trống.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline">
                  <div className="font-bold text-pt-brass-bright">Thần Chùy</div>
                  <div className="text-[11px] text-pt-ash">Tăng Sát Thương gõ búa</div>
                </div>
                <div className="p-2.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline">
                  <div className="font-bold text-pt-brass-bright">Thần Đe</div>
                  <div className="text-[11px] text-pt-ash">Tăng Tỷ Lệ Bạo Kích</div>
                </div>
                <div className="p-2.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline">
                  <div className="font-bold text-pt-brass-bright">Hỏa Lò</div>
                  <div className="text-[11px] text-pt-ash">Tăng Lửa nung mỗi nhát</div>
                </div>
                <div className="p-2.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline">
                  <div className="font-bold text-pt-brass-bright">Bao Tay Rèn</div>
                  <div className="text-[11px] text-pt-ash">Tăng Bạo Kích & Tốc độ</div>
                </div>
                <div className="p-2.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline">
                  <div className="font-bold text-pt-brass-bright">Tạp Dề Thiết Hộ</div>
                  <div className="text-[11px] text-pt-ash">Tăng Tinh Thạch / phút</div>
                </div>
                <div className="p-2.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline">
                  <div className="font-bold text-pt-brass-bright">Định Thiên Pháp Bảo</div>
                  <div className="text-[11px] text-pt-ash">Tăng Tổng Sát Thương</div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: RAID ANVIL */}
          {activeTab === 'raid' && (
            <div className="space-y-4">
              <div className="p-4 rounded-[5px] bg-pt-stone/25 border border-pt-brass/40 flex items-start gap-3">
                <HeartHandshake className="w-6 h-6 text-pt-brass-bright shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-pt-brass-bright mb-1">Bảo vệ đe chung</h4>
                  <p className="text-xs text-pt-ivory leading-relaxed">
                    Bàn đe rèn là pháp trận kết nối toàn bộ người chơi trực tuyến. Boss Thiết Vân Vòm theo chu kỳ sẽ giáng sét bão tố làm sụt giảm Độ Bền Đe.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-[5px] bg-pt-basalt/60 border border-pt-hairline text-xs text-pt-ivory space-y-2">
                <p>
                  Khi Độ Bền Đe xuống thấp (&lt; 20%), toàn bộ xưởng rèn sẽ rơi vào trạng thái báo động đỏ.
                </p>
                <p>
                  Các thợ rèn gõ đòn Perfect hoặc dùng chiêu thức hộ thể sẽ tự động bơm máu sửa chữa lại Đe Thần.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-pt-hairline bg-pt-basalt/60 flex items-center justify-between">
          <div className="text-[11px] text-pt-ash">
            Chọn <strong className="text-pt-brass-bright">Chỉ dẫn</strong> để mở lại cẩm nang.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-3 shrink-0 px-4 py-2 rounded-[5px] bg-pt-brass hover:bg-pt-brass-bright text-pt-ink font-bold text-xs cursor-pointer shadow-md transition-all active:scale-95"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};
