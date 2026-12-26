import React, { useEffect, useRef } from 'react';
import { RELICS, type Relic } from '../game/forgeRun';

export function RunRelicModal({ choices, pick }: { choices: Relic[]; pick: (index: number) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="relic-title" onCancel={e => e.preventDefault()}
      onKeyDown={e => {
        if (!e.repeat && /^[123]$/.test(e.key)) { e.preventDefault(); pick(Number(e.key) - 1); }
      }}
      className="m-auto w-[min(92vw,720px)] rounded-md bg-[#0c101a] text-[#eee8dc] border border-[#d4a24c]/50 p-5 backdrop:bg-black/75">
      <h2 id="relic-title" className="font-display text-2xl text-[#f0c472]">Chọn một khắc ấn</h2>
      <p className="my-3 text-sm">Hiệu lực đến khi rời phiên. Thiên phạt đang tạm dừng.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {choices.map((id, i) => (
          <button key={id} onClick={() => pick(i)}
            className="p-4 cursor-pointer rounded text-left border border-[#d4a24c]/30 bg-[#060914] hover:border-[#d4a24c] focus-visible:outline-[#f0c472]">
            <strong className="block mb-2 text-[#f0c472]">{i + 1} · {RELICS[id][0]}</strong>
            <span className="text-sm">{RELICS[id][1]}</span>
          </button>
        ))}
      </div>
    </dialog>
  );
}
