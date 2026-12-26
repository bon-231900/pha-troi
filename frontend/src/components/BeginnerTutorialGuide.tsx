import React, { useState } from 'react';

export interface BeginnerTutorialGuideProps {
  currentStep: number; // 1 to 4
  strikesCount: number; // 0 to 3
  heatStrikesCount: number; // 0 to 5
  hasUsedSkill: boolean;
  rightPanelOpen: boolean;
  playerClassName: string;
  onClaimReward: () => void;
  onSkipTutorial: () => void;
  onOpenForgePanel: () => void;
}

export function BeginnerTutorialGuide(p: BeginnerTutorialGuideProps) {
  const [visited, setVisited] = useState(false);
  React.useEffect(() => {
    if (p.currentStep === 4 && p.rightPanelOpen) setVisited(true);
  }, [p.currentStep, p.rightPanelOpen]);
  const hints = [
    'Gõ Q, phím cách hoặc chạm vào đe. Canh vạch trắng vào vùng đồng · ' + p.strikesCount + '/3',
    'Gõ thêm để nâng nhiệt. Giữ 700–920°C để đánh mạnh hơn · ' + p.heatStrikesCount + '/5',
    'Thử W để xả nhiệt. Sau lượt thử, chiêu mở ở tổng cấp lò 3.',
    visited ? 'Lò đã mở. Dùng tinh thạch để nâng cấp.' : 'Mở lò rèn để xem các nâng cấp, sau đó đóng lại.',
  ];
  return (
    <aside
      aria-label="Chỉ dẫn rèn"
      className="pointer-events-auto mt-2.5 mb-2 w-[min(92vw,520px)] rounded-[5px] border-y border-r border-pt-hairline border-l-2 border-l-pt-brass bg-pt-basalt/94 px-4 py-3 text-[13px] leading-[1.5] text-pt-ivory shadow-[var(--pt-shadow-lift)]"
    >
      <div className="flex items-center justify-between gap-3 text-xs font-tech text-pt-brass-bright">
        <strong className="tracking-[0.04em]">Nhát búa đầu · {p.currentStep}/4</strong>
        <div className="flex items-center gap-3">
          {p.currentStep === 4 && !visited && (
            <button
              type="button"
              className="pt-tactile underline decoration-pt-brass/60 underline-offset-4 hover:text-pt-ivory-bright cursor-pointer"
              onClick={p.onOpenForgePanel}
            >
              Mở lò rèn
            </button>
          )}
          <button
            type="button"
            className="pt-tactile cursor-pointer underline decoration-pt-brass/60 underline-offset-4 text-pt-ash hover:text-pt-brass-bright"
            onClick={visited ? p.onClaimReward : p.onSkipTutorial}
          >
            {visited ? 'Nhận 500 tinh thạch và 50 mạt sắt' : 'Bỏ qua và nhận thưởng'}
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-pt-ivory/95 leading-[1.5]">{hints[p.currentStep - 1]}</p>
    </aside>
  );
}
