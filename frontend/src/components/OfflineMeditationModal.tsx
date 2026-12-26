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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-pt-ink/80  animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md rounded-[5px] bg-pt-basalt/95 border border-pt-brass/50 p-5 sm:p-6 text-center shadow-lg overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-pt-brass-bright to-transparent" />

        <div className="text-[11px] font-sans tracking-[0.2em] text-pt-brass-bright uppercase mb-1">
          Lò cháy đêm
        </div>
        <h2 className="font-display text-2xl font-extrabold text-pt-brass-bright mb-1.5">
          THU PHÔI RÈN
        </h2>
        <p className="text-xs font-sans text-pt-ivory mb-4">
          Lò đã chạy thêm{' '}
          <span className="text-pt-brass-bright font-bold">
            {formatMeditationDuration(summary.cappedMinutes)}
          </span>{' '}
          (tối đa 12 giờ).
        </p>

        <div className="grid grid-cols-2 gap-2.5 my-3 font-sans text-left">
          <div className="p-3 rounded-[5px] bg-pt-ink border border-pt-hairline">
            <div className="text-[11px] text-pt-ash">Tinh Thạch Tích Lũy</div>
            <div className="text-base font-bold text-pt-brass-bright tabular-nums">
              +{summary.linhThachEarned.toLocaleString('en-US')} TT
            </div>
          </div>
          <div className="p-3 rounded-[5px] bg-pt-ink border border-pt-hairline">
            <div className="text-[11px] text-pt-ash">Mạt Sắt Tôi Luyện</div>
            <div className="text-base font-bold text-pt-brass-bright tabular-nums">
              +{summary.ironDustEarned.toLocaleString('en-US')} Bụi
            </div>
          </div>
          {summary.totalDamageDealt > 0 && (
            <div className="p-3 rounded-[5px] bg-pt-ink border border-pt-hairline">
              <div className="text-[11px] text-pt-ash">Khôi Lỗi Công Phá</div>
              <div className="text-sm font-bold text-pt-cinnabar-bright tabular-nums">
                {formatInteger(summary.totalDamageDealt)} DMG
              </div>
            </div>
          )}
          {(summary.shardsBroken > 0 || summary.tinhHoaEarned > 0) && (
            <div className="p-3 rounded-[5px] bg-pt-ink border border-pt-hairline">
              <div className="text-[11px] text-pt-ash">Mảnh Vòm & Hỏa Tủy</div>
              <div className="text-sm font-bold text-pt-jade tabular-nums">
                {summary.shardsBroken} Mảnh · +{summary.tinhHoaEarned} TH
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClaim}
          className="w-full mt-3 px-5 py-3 rounded-[5px] bg-gradient-to-r from-pt-brass via-pt-brass-bright to-pt-brass hover:from-pt-brass-bright hover:to-pt-brass-bright text-pt-ink font-sans font-extrabold text-sm tracking-wider  cursor-pointer transition-all active:scale-[0.98]"
        >
          THU PHÔI RÈN
        </button>
      </div>
    </div>
  );
};
