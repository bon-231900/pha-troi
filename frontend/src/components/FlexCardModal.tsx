import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import {
  FLEX_CARD_FORMATS,
  buildFlexCardModel,
  downloadFlexCardPng,
  renderFlexCardCanvas,
  type FlexCardFormat,
} from '../game/flexCardGenerator.ts';

export interface FlexCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  guildName: string;
  sectId: string;
  totalDamage: number;
  forgeLevel: number;
  rankLabel: string;
  serverRank?: number;
  rankingPending: boolean;
  portraitUrl: string;
  parries: number;
  relicCount: number;
  vaultName: string;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const FlexCardModal: React.FC<FlexCardModalProps> = ({
  isOpen,
  onClose,
  playerName,
  guildName,
  sectId,
  totalDamage,
  forgeLevel,
  rankLabel,
  serverRank, rankingPending, portraitUrl, parries, relicCount,
  vaultName,
}) => {
  const [format, setFormat] = useState<FlexCardFormat>('story');
  const [copied, setCopied] = useState<boolean>(false);
  const [downloadedName, setDownloadedName] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [portrait, setPortrait] = useState<HTMLImageElement | null>();
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setPortrait(undefined);
    const img = new Image();
    img.src = portraitUrl;
    void img.decode().then(() => { if (active) setPortrait(img); }).catch(() => {
      // The engraved seal is the offline fallback.
      if (active) setPortrait(null);
    });
    return () => { active = false; };
  }, [isOpen, portraitUrl]);

  const model = useMemo(
    () =>
      buildFlexCardModel({
        playerName,
        guildName,
        sectId,
        totalDamage,
        forgeLevel,
        rankLabel,
        serverRank, parries, relicCount,
        vaultName,
      }),
    [playerName, guildName, sectId, totalDamage, forgeLevel, rankLabel, serverRank, parries, relicCount, vaultName]
  );

  // Render live Canvas 2D preview whenever modal opens or inputs/format change
  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    try {
      renderFlexCardCanvas(model, format, canvasRef.current, portrait ?? undefined);
      setRenderError(null);
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : 'Không thể dựng ảnh Sử Ký.');
    }
  }, [isOpen, model, format, portrait]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Clear transient status notices on format/open change
  useEffect(() => {
    setCopied(false);
    setDownloadedName(null);
  }, [format, isOpen]);

  if (!isOpen) return null;

  const dims = FLEX_CARD_FORMATS[format];

  const handleDownload = () => {
    try {
      const filename = downloadFlexCardPng(model, format, canvasRef.current ?? undefined);
      setDownloadedName(filename);
      window.setTimeout(() => setDownloadedName(null), 3200);
    } catch {
      setRenderError('Không thể xuất ảnh PNG trên trình duyệt này.');
    }
  };

  const handleCopyCaption = async () => {
    const ok = await copyTextSafe(model.shareCaption);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="flex-card-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050c]/88 p-3 sm:p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-[6px] border border-[#d4a24c]/35 bg-[#060914] text-[#f2ecdc]">
        {/* Editorial Modal Header */}
        <header className="flex items-start justify-between gap-4 border-b border-[#d4a24c]/20 bg-[#090d1b] px-5 py-4">
          <div className="min-w-0 text-left">
            <p className="font-sans-vn text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d4a24c]">
              PHÁ TRỜI · XUẤT THẺ SỬ KÝ THỢ RÈN
            </p>
            <h2
              id="flex-card-modal-title"
              className="mt-0.5 font-display text-[20px] font-bold leading-tight text-[#f2ecdc] sm:text-[22px]"
            >
              {model.playerName}
            </h2>
            <p className="mt-1 font-sans-vn text-[12px] text-[#9ba3b4]">
              {model.guildName} · {model.sectLabel} · Ấn ký {model.sealCode}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ thẻ Sử Ký"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#d4a24c]/30 bg-[#0d1224] text-[#c9bfa9] transition-colors duration-150 hover:border-[#d4a24c] hover:text-[#f2ecdc]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Body: Live Preview (Left) + Controls & Share Caption (Right) */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          {/* Canvas Live Preview Stage */}
          <div className="flex flex-col items-center justify-center rounded-[4px] border border-[#d4a24c]/20 bg-[#04060e] p-4">
            {renderError ? (
              <p className="font-sans-vn text-[13px] text-[#d9534f]">{renderError}</p>
            ) : (
              <div
                className={
                  format === 'story'
                    ? 'flex max-h-[58dvh] w-full items-center justify-center'
                    : 'flex max-h-[54dvh] w-full items-center justify-center'
                }
              >
                <canvas
                  ref={canvasRef}
                  aria-label={`Bản xem trước Thẻ Sử Ký định dạng ${dims.aspectLabel}`}
                  className={
                    format === 'story'
                      ? 'h-auto max-h-[56dvh] w-auto max-w-full rounded-[4px] border border-[#d4a24c]/35'
                      : 'h-auto max-h-[52dvh] w-auto max-w-full rounded-[4px] border border-[#d4a24c]/35'
                  }
                />
              </div>
            )}

            <p className="mt-3 font-tech text-[11px] uppercase tracking-[0.12em] text-[#858e9f]">
              Độ phân giải xuất: {dims.width} × {dims.height} px ({dims.aspectLabel}) · PNG 2D
            </p>
          </div>

          {/* Right Editorial Controls */}
          <div className="flex flex-col justify-between gap-5 text-left">
            <div className="space-y-4">
              {/* Format Toggle */}
              <div>
                <p className="mb-2 font-sans-vn text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9ba3b4]">
                  Chọn khổ ảnh chia sẻ
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormat('story')}
                    aria-pressed={format === 'story'}
                    className={
                      format === 'story'
                        ? 'rounded-[4px] border border-[#d4a24c] bg-[#161c2e] px-3 py-2.5 text-left transition-colors duration-150'
                        : 'rounded-[4px] border border-[#d4a24c]/25 bg-[#0a0f1d] px-3 py-2.5 text-left transition-colors duration-150 hover:border-[#d4a24c]/55'
                    }
                  >
                    <span className="block font-sans-vn text-[13px] font-semibold text-[#f2ecdc]">
                      Story 9:16
                    </span>
                    <span className="mt-0.5 block font-tech text-[11px] text-[#9ba3b4]">
                      1080×1920 · TikTok / IG
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormat('square')}
                    aria-pressed={format === 'square'}
                    className={
                      format === 'square'
                        ? 'rounded-[4px] border border-[#d4a24c] bg-[#161c2e] px-3 py-2.5 text-left transition-colors duration-150'
                        : 'rounded-[4px] border border-[#d4a24c]/25 bg-[#0a0f1d] px-3 py-2.5 text-left transition-colors duration-150 hover:border-[#d4a24c]/55'
                    }
                  >
                    <span className="block font-sans-vn text-[13px] font-semibold text-[#f2ecdc]">
                      Square 1:1
                    </span>
                    <span className="mt-0.5 block font-tech text-[11px] text-[#9ba3b4]">
                      1080×1080 · FB / Threads
                    </span>
                  </button>
                </div>
              </div>

              {/* Editorial Summary Line */}
              <div className="border-y border-[#d4a24c]/20 py-3 font-sans-vn text-[12px] leading-relaxed text-[#c9bfa9]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[#858e9f]">Tổng sát thương</span>
                  <span className="font-tech text-[14px] font-semibold text-[#ead19c]">
                    {model.totalDamageFormatted}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <span className="text-[#858e9f]">Lò Rèn · Thứ Hạng</span>
                  <span className="font-tech text-[12px] text-[#f2ecdc]">
                    {model.forgeLevelLabel} · {model.serverRankLabel}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <span className="text-[#858e9f]">Mặt trận</span>
                  <span className="truncate text-[#f2ecdc]">{model.vaultName}</span>
                </div>
              </div>

              {/* Share Caption Preview */}
              <div>
                <p className="mb-1.5 font-sans-vn text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9ba3b4]">
                  Lời khoe kèm link phatroi.com
                </p>
                <pre className="whitespace-pre-wrap rounded-[4px] border border-[#d4a24c]/20 bg-[#0a0f1d] p-3 font-sans-vn text-[11.5px] leading-[1.5] text-[#d6cebc]">
                  {model.shareCaption}
                </pre>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownload}
                disabled={portrait === undefined || rankingPending || !!renderError}
                className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#d4a24c] px-4 py-3 font-sans-vn text-[13px] font-bold uppercase tracking-[0.08em] text-[#060914] transition-colors duration-150 hover:bg-[#e2b45e]"
              >
                <Download className="h-4 w-4" />
                <span>{portrait === undefined ? 'Đang tải chân dung' : rankingPending ? 'Đang lấy thứ hạng' : downloadedName ? 'Đã tải ảnh PNG' : 'Tải Ảnh PNG'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="flex w-full items-center justify-center gap-2 rounded-[4px] border border-[#d4a24c]/45 bg-[#0b1020] px-4 py-2.5 font-sans-vn text-[13px] font-semibold text-[#f2ecdc] transition-colors duration-150 hover:border-[#d4a24c] hover:bg-[#131a2f]"
              >
                {copied ? <Check className="h-4 w-4 text-[#d4a24c]" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Đã sao chép lời khoe' : 'Sao chép lời khoe'}</span>
              </button>

              {downloadedName ? (
                <p className="font-tech text-[11px] text-[#d4a24c]">
                  Đã lưu: {downloadedName}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlexCardModal;
