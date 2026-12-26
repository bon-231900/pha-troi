import { beatMs, perfectWindow, whiteHot, SEAL_BEATS, MAX_RELICS, type ForgeRun } from '../game/forgeRun';
import React from 'react';
import {
  PlayerClassMeta,
  getOverdriveTier,
  OVERDRIVE_TOTAL_CAP,
} from '../game/rules';
import { getSkillArt } from '../game/skillArtAssets';

interface ClassSkillBarProps {
  playerClass: PlayerClassMeta;
  overdriveCharge: number;
  overdriveActive: boolean;
  overdriveTimeLeft: number;
  totalForgeLevel: number;
  cooldowns: {
    W: number; // seconds left
    E: number;
    R: number;
  };
  onCastSkill: (slotKey: 'W' | 'E' | 'R') => void;
  onHeroStrike?: () => void;
  hudVisible?: boolean;
  run: ForgeRun;
  timingBonusMs: number;
  needle: React.Ref<HTMLSpanElement>;
  fever: boolean;
}

export function ClassSkillBar({ playerClass, overdriveCharge, totalForgeLevel, cooldowns,
  onCastSkill, onHeroStrike, hudVisible, run, needle, timingBonusMs, fever }: ClassSkillBarProps) {
  if (!hudVisible) return null;
  const tolerancePct = 100 * perfectWindow(run, timingBonusMs) / beatMs(fever);
  const tier = getOverdriveTier(overdriveCharge);
  const thermal = run.overheat ? 'Quá nhiệt ' + Math.ceil(run.overheat / 1000) + 's' :
    whiteHot(run.heat) ? 'Bạch nhiệt' : 'Nhiệt';
  return (
    <section aria-label="Kỹ năng rèn" className="fixed z-20 inset-x-2 bottom-2 sm:left-5 sm:right-auto sm:w-[368px] rounded-md border border-[#d4a24c]/40 bg-[#080c15]/95 p-2 font-tech text-[11px] text-[#ece8df] tabular-nums">
      <div className="flex justify-between gap-2 text-[#f0c472]">
        <strong>{playerClass.name} · {fever ? '120 BPM ×2,5' : '100 BPM'}</strong>
        <span className={run.overheat ? 'text-[#ff946e]' : ''}>{thermal} {Math.round(run.heat)}°C</span>
        <span title="Độ bền cá nhân. Cạn độ bền giảm 25% sát thương.">Bền {run.durability}%</span>
      </div>
      <div className="relative my-1 h-1 bg-[#292832]">
        <div className="absolute inset-y-0 left-[70%] w-[22%] bg-[#8c6930]" />
        <div className="absolute inset-y-0 w-1 bg-[#fff3db]" style={{left: (run.heat / 10) + '%'}} />
      </div>
      <div className="grid grid-cols-4 gap-1">
        {(['Q', 'W', 'E', 'R'] as const).map(key => {
          const skill = playerClass.skills[key];
          const cd = key === 'Q' ? 0 : cooldowns[key];
          const locked = totalForgeLevel < skill.unlockLevel;
          const cost = skill.overdriveCost;
          const label = locked ? 'Cấp ' + skill.unlockLevel : cd > 0 ? Math.ceil(cd) + 's' :
            overdriveCharge < cost ? cost + ' áp lực' : skill.name;
          return (
            <button type="button" key={key} aria-label={key + ' · ' + skill.name + ' · ' + label}
              title={skill.name + ' — ' + skill.description}
              disabled={locked || cd > 0 || overdriveCharge < cost}
              onClick={() => key === 'Q' ? onHeroStrike?.() : onCastSkill(key)}
              className="relative min-w-0 cursor-pointer rounded border border-[#d4a24c]/40 bg-[#10131a] p-1 enabled:hover:border-[#f0c472] disabled:text-[#b0ada7]">
              <img src={getSkillArt(playerClass.id, key).icon} alt="" className={'mx-auto size-8 object-cover rounded-sm ' + (locked ? 'opacity-55' : '')} />
              {cd > 0 && <span className="absolute inset-0" style={{background: 'conic-gradient(#060914bb ' + cd * 100 / skill.cooldownSec + '%,transparent 0)'}} />}
              <strong className="absolute left-1 top-0.5 text-[#f0c472]">{key}</strong>
              <span className="relative block truncate">{label}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between gap-1">
        <span>{tier.label} · {Math.floor(overdriveCharge)}/{OVERDRIVE_TOTAL_CAP}</span>
        <span>{run.fever ? 'Vỡ ' + Math.ceil(run.fever / 1000) + 's' : 'Giáp riêng ' + run.guard + '%'}</span>
        <span>Ấn {run.relics.length}{run.relics.length < MAX_RELICS && ' · ' + run.progress + '/' + SEAL_BEATS}</span>
      </div>
      <div className="flex gap-1 mt-1">{[0, 8, 16].map(start => (
        <div key={start} className="h-1 flex-1 bg-[#343039]"><div className="h-full bg-[#d4a24c]" style={{width: Math.max(0, Math.min(100, (overdriveCharge - start) * 12.5)) + '%'}} /></div>
      ))}</div>
      <div className="relative h-1 mt-1 bg-[#242735]" aria-label="Gõ khi vạch trắng vào vùng vàng">
        <span className="absolute inset-y-0 bg-[#996238]" style={{left: 50 - tolerancePct + '%', width: tolerancePct * 2 + '%'}} />
        <span ref={needle} className="absolute left-1/2 -inset-y-0.5 w-1 bg-white" />
      </div>
    </section>
  );
}
