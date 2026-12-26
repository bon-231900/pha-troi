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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80  select-none pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-gradient-to-b from-[#0c1222] via-[#090e1c] to-[#060812] border-2 border-[#d4a24c]/60 rounded-md shadow-[0_10px_40px_rgba(0,0,0,0.9),0_0_25px_rgba(245,158,11,0.25)] overflow-hidden flex flex-col max-h-[90vh] text-slate-100 font-tech"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Decorative Amber Line */}
        <div className="h-1.5 bg-gradient-to-r from-amber-500 via-orange-400 to-amber-500 w-full" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#d4a24c]/20 bg-[#0c101a]/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-[#e8bd76] ">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-[#e8bd76] font-bold uppercase tracking-widest flex items-center gap-1.5">
                <span>Cẩm Nang Bí Kíp</span>
                <span className="text-slate-500">•</span>
                <span className="text-[#e8bd76]">{playerClassName}</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#e8bd76]">
                Thiên Cổ Bí Truyền · Hướng Dẫn Quy Tắc Rèn
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800/80 hover:bg-rose-950 border border-slate-700 hover:border-rose-500/50 flex items-center justify-center text-slate-300 hover:text-rose-300 transition cursor-pointer"
            title="Đóng [ESC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 bg-[#080c16] border-b border-slate-800 overflow-x-auto scrollbar-none">
          {[
            { id: 'basics', label: '1. Đập Búa & Combo', icon: Hammer },
            { id: 'furnace', label: '2. Hỏa Lò & Giáp Nung', icon: Flame },
            { id: 'skills', label: '3. Nộ Khí & Chiêu Thức', icon: Zap },
            { id: 'forge', label: '4. Lục Đại Thần Khí', icon: Shield },
            { id: 'raid', label: '5. Độ Bền Đe Server', icon: HeartHandshake },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-amber-500/20 border border-amber-400/70 text-[#e8bd76] '
                    : 'bg-[#0c101a]/40 border border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#e8bd76]' : 'text-slate-500'}`} />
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
              <div className="p-4 rounded-md bg-amber-950/20 border border-[#d4a24c]/30 flex items-start gap-3">
                <Hammer className="w-6 h-6 text-[#e8bd76] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-[#e8bd76] mb-1">Cách Thao Tác Gõ Búa</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Bạn có thể gõ búa bằng cách <strong className="text-[#e8bd76]">nhấp chuột vào Bàn Đe</strong> ở giữa màn hình, bấm <strong className="text-[#e8bd76]">Phím Cách [SPACE]</strong> trên bàn phím, hoặc bấm nút <strong className="text-[#e8bd76]">[GÕ BÚA]</strong> trên điện thoại.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-md bg-[#0c101a]/60 border border-slate-800">
                  <div className="text-xs font-bold text-[#e8bd76] mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#e8bd76]" />
                    <span>Chính nhịp · ×3,5</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Gõ khi vạch trắng qua vùng đồng. Mỗi nhịp chỉ được tính một lần. Khi vỡ giáp, nhịp tăng từ 100 lên 120 BPM và sát thương vượt giáp ×2,5.
                  </p>
                </div>

                <div className="p-3.5 rounded-md bg-[#0c101a]/60 border border-slate-800">
                  <div className="text-xs font-bold text-orange-300 mb-1 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-orange-400" />
                    <span>Phản chấn · ×5</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Gõ khi hai vòng trùng nhau để phá 25% giáp riêng và nạp 4 điểm áp lực. Trượt mất 12% độ bền và nửa chuỗi. Khi độ bền về 0, sát thương giảm 25%.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FURNACE */}
          {activeTab === 'furnace' && (
            <div className="space-y-4">
              <div className="p-4 rounded-md bg-orange-950/25 border border-orange-500/40 flex items-start gap-3">
                <Flame className="w-6 h-6 text-orange-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-orange-300 mb-1">Lò chung và nhiệt cá nhân</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Lò ở phía trên là lò chung. Mọi người cùng góp nhiệt và phá giáp của vòm đang đánh.
                  </p>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-[#e5dfd3]">
                Nhiệt bên cạnh phím Q là nhiệt của bạn. Giữ vạch trắng trong dải màu đồng từ 700 đến 920°C.
                Nếu chạm 1.000°C, dùng W để trở lại 740°C hoặc chờ 3 giây cho đe nguội.
              </p>
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="space-y-4 text-sm leading-relaxed text-[#e5dfd3]">
              <h3 className="text-[#f0c472] font-bold">Tổng cấp lò mở kỹ năng</h3>
              <p>Q · Cấp 1 — Gõ búa. Đòn thường tăng 45°C, chính nhịp tăng 70°C. Đe nguội 35°C mỗi giây.</p>
              <p>W · Cấp 3 — Xả tối đa 260°C thành sát thương xuyên giáp. Xả từ 200°C hồi 4% độ bền cá nhân. Giữ 700–920°C để tăng sát thương ×1,8 và phá giáp thêm 25%. Chạm 1.000°C làm giảm 40% sát thương trong 3 giây hoặc đến khi xả.</p>
              <p>E · Cấp 7 — Dùng 8 điểm áp lực. R · Cấp 12 — Dùng 16 điểm. Tối đa 24 điểm.</p>
              <p>Thiên phạt · Gõ khi hai vòng trùng nhau để gây sát thương ×5, nạp 4 áp lực và phá 25% giáp riêng. Phá hết giáp mở 20 giây ở 120 BPM với sát thương ×2,5. Bỏ lỡ mất 12% độ bền và nửa chuỗi. Cạn độ bền giảm 25% sát thương.</p>
              <h3 className="text-[#f0c472] font-bold">Khắc ấn theo phiên</h3>
              <p>Mỗi 90 nhịp có gõ, chọn một trong ba ấn bằng phím 1–3 hoặc chạm. Tối đa sáu ấn. Đổi nhân vật, chuyển tầng hoặc về trang chủ sẽ xóa các ấn.</p>
            </div>
          )}

          {/* TAB 4: FORGE */}
          {activeTab === 'forge' && (
            <div className="space-y-4">
              <div className="p-4 rounded-md bg-emerald-950/25 border border-emerald-500/40 flex items-start gap-3">
                <Shield className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-300 mb-1">Lục Đại Bản Mệnh Thần Khí</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Mở bảng <strong className="text-[#e8bd76]">[LÒ RÈN]</strong> (phím <strong className="text-[#e8bd76]">[ ] ]</strong>) để xem và Tôi Luyện 6 món trang bị vĩnh cửu.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-[#0c101a]/60 border border-slate-800">
                  <div className="font-bold text-[#e8bd76]">Thần Chùy</div>
                  <div className="text-[11px] text-slate-400">Tăng Sát Thương gõ búa</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0c101a]/60 border border-slate-800">
                  <div className="font-bold text-[#e8bd76]">Thần Đe</div>
                  <div className="text-[11px] text-slate-400">Tăng Tỷ Lệ Bạo Kích</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0c101a]/60 border border-slate-800">
                  <div className="font-bold text-[#e8bd76]">Hỏa Lò</div>
                  <div className="text-[11px] text-slate-400">Tăng Lửa nung mỗi nhát</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0c101a]/60 border border-slate-800">
                  <div className="font-bold text-[#e8bd76]">Bao Tay Rèn</div>
                  <div className="text-[11px] text-slate-400">Tăng Bạo Kích & Tốc độ</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0c101a]/60 border border-slate-800">
                  <div className="font-bold text-[#e8bd76]">Tạp Dề Thiết Hộ</div>
                  <div className="text-[11px] text-slate-400">Tăng Tinh Thạch / phút</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0c101a]/60 border border-slate-800">
                  <div className="font-bold text-[#e8bd76]">Định Thiên Pháp Bảo</div>
                  <div className="text-[11px] text-slate-400">Tăng Tổng Sát Thương</div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: RAID ANVIL */}
          {activeTab === 'raid' && (
            <div className="space-y-4">
              <div className="p-4 rounded-md bg-purple-950/25 border border-purple-500/40 flex items-start gap-3">
                <HeartHandshake className="w-6 h-6 text-[#e8bd76] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-[#e8bd76] mb-1">Bảo Vệ Độ Bền Đe Toàn Dân</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Bàn đe rèn là pháp trận kết nối toàn bộ người chơi trực tuyến. Boss Thiết Vân Vòm theo chu kỳ sẽ giáng sét bão tố làm sụt giảm Độ Bền Đe.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-md bg-[#0c101a]/60 border border-slate-800 text-xs text-slate-300 space-y-2">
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
        <div className="px-5 py-3 border-t border-slate-800 bg-[#0c101a]/60 flex items-center justify-between">
          <div className="text-[11px] text-slate-400">
            Mẹo: Bấm <strong className="text-[#e8bd76]">[?]</strong> trên thanh tiêu đề để mở lại cẩm nang này bất kỳ lúc nào.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shadow-md transition-all active:scale-95"
          >
            Đã Hiểu
          </button>
        </div>
      </div>
    </div>
  );
};
