import React from 'react';
import { formatInteger, type OfflineProgressionResult } from '../game/rules';

interface OfflineMeditationModalProps {
  summary: OfflineProgressionResult;
  onClaim: () => void;
}

function formatMeditationDuration(totalMinutes: number): string {
  if (totalMinutes < 60) {
    return `${totalMinutes} phút`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} giờ ${mins} phút` : `${hours} giờ`;
}

export const OfflineMeditationModal: React.FC<OfflineMeditationModalProps> = ({
  summary,
  onClaim,
}) => {
  if (!summary.eligible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tọa Thiền Luyện Khí Ngoại Tuyến"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md rounded-md bg-[#090D1A]/95 border border-[#d4a24c]/50 p-5 sm:p-6 text-center shadow-[0_12px_48px_rgba(0,0,0,0.92)] overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent" />

        <div className="text-[11px] font-tech tracking-[0.2em] text-[#e8bd76] uppercase mb-1">
          Lò cháy đêm
        </div>
        <h2 className="font-display text-2xl font-extrabold text-[#e8bd76] mb-1.5">
          THU PHÔI RÈN
        </h2>
        <p className="text-xs font-tech text-slate-300 mb-4">
          Lò đã chạy thêm{' '}
          <span className="text-[#e8bd76] font-bold">
            {formatMeditationDuration(summary.cappedMinutes)}
          </span>{' '}
          (tối đa 12 giờ).
        </p>

        <div className="grid grid-cols-2 gap-2.5 my-3 font-tech text-left">
          <div className="p-3 rounded-md bg-[#060810] border border-slate-800">
            <div className="text-[10px] text-slate-400">Tinh Thạch Tích Lũy</div>
            <div className="text-base font-bold text-[#e8bd76] tabular-nums">
              +{summary.linhThachEarned.toLocaleString('en-US')} TT
            </div>
          </div>
          <div className="p-3 rounded-md bg-[#060810] border border-slate-800">
            <div className="text-[10px] text-slate-400">Mạt Sắt Tôi Luyện</div>
            <div className="text-base font-bold text-[#e8bd76] tabular-nums">
              +{summary.ironDustEarned.toLocaleString('en-US')} Bụi
            </div>
          </div>
          {summary.totalDamageDealt > 0 && (
            <div className="p-3 rounded-md bg-[#060810] border border-slate-800">
              <div className="text-[10px] text-slate-400">Khôi Lỗi Công Phá</div>
              <div className="text-sm font-bold text-rose-300 tabular-nums">
                {formatInteger(summary.totalDamageDealt)} DMG
              </div>
            </div>
          )}
          {(summary.shardsBroken > 0 || summary.tinhHoaEarned > 0) && (
            <div className="p-3 rounded-md bg-[#060810] border border-slate-800">
              <div className="text-[10px] text-slate-400">Mảnh Vòm & Hỏa Tủy</div>
              <div className="text-sm font-bold text-emerald-300 tabular-nums">
                {summary.shardsBroken} Mảnh · +{summary.tinhHoaEarned} TH
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClaim}
          className="w-full mt-3 px-5 py-3 rounded-md bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-tech font-extrabold text-sm tracking-wider  cursor-pointer transition-all active:scale-[0.98]"
        >
          THU PHÔI RÈN
        </button>
      </div>
    </div>
  );
};
