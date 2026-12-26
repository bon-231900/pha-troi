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
    <aside aria-label="Chỉ dẫn rèn" className="pointer-events-auto w-[min(92vw,520px)] rounded border border-[#d4a24c]/40 bg-[#0c101a] p-3 text-sm">
      <div className="flex items-center justify-between gap-3 text-xs text-[#f0c472]">
        <strong>Nhát búa đầu · {p.currentStep}/4</strong>
        {p.currentStep === 4 && !visited && <button className="underline cursor-pointer" onClick={p.onOpenForgePanel}>Mở lò rèn</button>}
        <button className="cursor-pointer underline" onClick={visited ? p.onClaimReward : p.onSkipTutorial}>
          {visited ? 'Nhận 500 tinh thạch và 50 mạt sắt' : 'Bỏ qua và nhận thưởng'}
        </button>
      </div>
      <p className="mt-1">{hints[p.currentStep - 1]}</p>
    </aside>
  );
}
