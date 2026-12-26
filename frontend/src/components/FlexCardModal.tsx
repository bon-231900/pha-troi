import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

  // Render live Canvas 2D preview immediately whenever modal opens or inputs/format change
  useLayoutEffect(() => {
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
      const target = canvasRef.current ?? undefined;
      if (target) {
        renderFlexCardCanvas(model, format, target, portrait ?? undefined);
      }
      const filename = downloadFlexCardPng(model, format, target);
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

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="flex-card-modal-title"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-pt-ink/88 p-3 sm:p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="pt-modal-sheet pt-grain flex max-h-[94dvh] w-full max-w-[940px] flex-col overflow-hidden"
      >
        {/* Editorial Modal Header */}
        <header className="flex items-start justify-between gap-4 border-b border-pt-hairline bg-pt-ink/55 px-6 py-5">
          <div className="min-w-0 text-left">
            <p className="pt-kicker">
              PHÁ TRỜI · XUẤT THẺ SỬ KÝ THỢ RÈN
            </p>
            <h2
              id="flex-card-modal-title"
              className="pt-heading-display mt-1 text-[22px] font-bold leading-tight sm:text-[24px]"
            >
              {model.playerName}
            </h2>
            <p className="mt-1 font-sans-vn text-[12px] text-pt-ash">
              {model.guildName} · {model.sectLabel} · Ấn ký <span className="pt-numeral text-pt-brass">{model.sealCode}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
            aria-label="Đóng cửa sổ thẻ Sử Ký"
            className="pt-btn-ghost flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-pt-hairline hover:border-pt-brass"
          >
            <X className="pointer-events-none h-4 w-4 text-pt-brass-bright" />
          </button>
        </header>

        {/* Body: Live Preview (Left) + Open Editorial Controls (Right) */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          {/* Canvas Live Preview Stage */}
          <div className="flex flex-col items-center justify-center rounded-[5px] border border-pt-hairline-subtle bg-pt-stone-deep p-5">
            {renderError ? (
              <p className="font-sans-vn text-[13px] text-pt-cinnabar-bright">{renderError}</p>
            ) : (
              <div
                className={
                  format === 'story'
                    ? 'flex max-h-[58dvh] w-full items-center justify-center'
                    : 'flex max-h-[54dvh] w-full items-center justify-center'
                }
              >
                <canvas
                  key={format}
                  ref={canvasRef}
                  width={dims.width}
                  height={dims.height}
                  data-format={format}
                  style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
                  aria-label={`Bản xem trước Thẻ Sử Ký định dạng ${dims.aspectLabel}`}
                  className={
                    format === 'story'
                      ? 'h-auto max-h-[56dvh] w-auto max-w-full rounded-[4px] border border-pt-hairline-strong'
                      : 'h-auto max-h-[52dvh] w-auto max-w-full rounded-[4px] border border-pt-hairline-strong'
                  }
                />
              </div>
            )}

            <p className="pt-numeral mt-3.5 text-[11px] uppercase tracking-[0.14em] text-pt-ash-muted">
              Độ phân giải xuất: {dims.width} × {dims.height} px ({dims.aspectLabel}) · PNG 2D
            </p>
          </div>

          {/* Right Editorial Controls */}
          <div className="flex flex-col justify-between gap-6 text-left">
            <div className="space-y-5">
              {/* Format Toggle */}
              <div>
                <p className="mb-2.5 font-sans-vn text-[11px] font-semibold uppercase tracking-[0.15em] text-pt-ash">
                  Chọn khổ ảnh chia sẻ
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setFormat('story');
                    }}
                    aria-pressed={format === 'story'}
                    data-format-option="story"
                    className={
                      format === 'story'
                        ? 'pt-tactile cursor-pointer rounded-[5px] border border-pt-brass bg-pt-stone-hover px-3.5 py-2.5 text-left'
                        : 'pt-tactile cursor-pointer rounded-[5px] border border-pt-hairline bg-pt-stone-deep px-3.5 py-2.5 text-left hover:border-pt-hairline-strong hover:bg-pt-stone'
                    }
                  >
                    <span className="pointer-events-none block font-sans-vn text-[13px] font-semibold text-pt-ivory-bright">
                      Story 9:16
                    </span>
                    <span className="pt-numeral pointer-events-none mt-0.5 block text-[11px] text-pt-ash">
                      1080×1920 · TikTok / IG
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setFormat('square');
                    }}
                    aria-pressed={format === 'square'}
                    data-format-option="square"
                    className={
                      format === 'square'
                        ? 'pt-tactile cursor-pointer rounded-[5px] border border-pt-brass bg-pt-stone-hover px-3.5 py-2.5 text-left'
                        : 'pt-tactile cursor-pointer rounded-[5px] border border-pt-hairline bg-pt-stone-deep px-3.5 py-2.5 text-left hover:border-pt-hairline-strong hover:bg-pt-stone'
                    }
                  >
                    <span className="pointer-events-none block font-sans-vn text-[13px] font-semibold text-pt-ivory-bright">
                      Square 1:1
                    </span>
                    <span className="pt-numeral pointer-events-none mt-0.5 block text-[11px] text-pt-ash">
                      1080×1080 · FB / Threads
                    </span>
                  </button>
                </div>
              </div>

              {/* Open Editorial Summary Ledger (Hairline-only, no boxed container) */}
              <div className="pt-hairline-y py-3.5 font-sans-vn text-[12px] leading-relaxed text-pt-ivory">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-pt-ash-muted">Tổng sát thương</span>
                  <span className="pt-numeral text-[15px] font-semibold text-pt-brass-bright">
                    {model.totalDamageFormatted}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-pt-ash-muted">Lò Rèn · Thứ Hạng</span>
                  <span className="pt-numeral text-[12px] text-pt-ivory">
                    {model.forgeLevelLabel} · {model.serverRankLabel}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-pt-ash-muted">Mặt trận</span>
                  <span className="truncate text-pt-ivory">{model.vaultName}</span>
                </div>
              </div>

              {/* Share Caption Preview */}
              <div>
                <p className="mb-2 font-sans-vn text-[11px] font-semibold uppercase tracking-[0.15em] text-pt-ash">
                  Lời khoe kèm link phatroi.com
                </p>
                <pre className="whitespace-pre-wrap border-l-2 border-pt-brass/60 bg-pt-stone-deep/80 py-3 pl-3.5 pr-3 font-sans-vn text-[11.5px] leading-[1.6] text-pt-ivory/90">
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
                className="pt-btn-brass w-full cursor-pointer px-4 py-3 font-sans-vn text-[13px] uppercase tracking-[0.08em] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>{portrait === undefined ? 'Đang tải chân dung' : rankingPending ? 'Đang lấy thứ hạng' : downloadedName ? 'Đã tải ảnh PNG' : 'Tải Ảnh PNG'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="pt-btn-bronze w-full cursor-pointer px-4 py-2.5 font-sans-vn text-[13px]"
              >
                {copied ? <Check className="h-4 w-4 text-pt-brass-bright" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Đã sao chép lời khoe' : 'Sao chép lời khoe'}</span>
              </button>

              {downloadedName ? (
                <p className="pt-numeral text-[11px] text-pt-brass">
                  Đã lưu: {downloadedName}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export default FlexCardModal;
