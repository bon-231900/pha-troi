import { EventNormalizer } from './eventNormalizer.js';
import type { TikTokBridgeEvent } from './types.js';

interface SimViewer {
  userId: string;
  uniqueId: string;
  nickname: string;
}

const SIM_VIEWERS: SimViewer[] = [
  { userId: 'sim_101', uniqueId: 'minh.khang99', nickname: 'Minh Khang' },
  { userId: 'sim_102', uniqueId: 'linh_chi_2k4', nickname: 'Linh Chi' },
  { userId: 'sim_103', uniqueId: 'hoang_long_vn', nickname: 'Hoàng Long' },
  { userId: 'sim_104', uniqueId: 'tuan_anh_gaming', nickname: 'Tuấn Anh' },
  { userId: 'sim_105', uniqueId: 'ngoc.han.sg', nickname: 'Ngọc Hân' },
  { userId: 'sim_106', uniqueId: 'quoc_bao_98', nickname: 'Quốc Bảo' },
  { userId: 'sim_107', uniqueId: 'thao_vy_cute', nickname: 'Thảo Vy' },
  { userId: 'sim_108', uniqueId: 'duc_thinh_pro', nickname: 'Đức Thịnh' },
  { userId: 'sim_109', uniqueId: 'gia_huy_hn', nickname: 'Gia Huy' },
  { userId: 'sim_110', uniqueId: 'phuong_anh_tt', nickname: 'Phương Anh' },
  { userId: 'sim_111', uniqueId: 'nam_phong_07', nickname: 'Nam Phong' },
  { userId: 'sim_112', uniqueId: 'khanh_linh_dn', nickname: 'Khánh Linh' },
  { userId: 'sim_113', uniqueId: 'thanh_tung_ct', nickname: 'Thanh Tùng' },
  { userId: 'sim_114', uniqueId: 'bao_tram_k3', nickname: 'Bảo Trâm' },
  { userId: 'sim_115', uniqueId: 'hai_dang_vip', nickname: 'Hải Đăng' },
  { userId: 'sim_116', uniqueId: 'kim_ngan_live', nickname: 'Kim Ngân' },
];

const SIM_COMMENTS: string[] = [
  '1',
  '2',
  '3',
  '4',
  '1 lôi đỉnh đập mạnh!',
  '2 hỏa thiêu vòm trời!',
  '3 trọng lực phá giáp!',
  '4 huyền âm buff toàn đài!',
  '!pha',
  'đập mạnh lên anh em ơi!',
  'búa Hoàng Kim đâu rồi!!',
  'phá vòm trời luôn tối nay',
  'vào phatroi.com chơi chung đi mn',
  'sắp vỡ giáp rồi cố lên!',
  'Thiên Lôi giáng thế đỉnh quá',
  '1',
  '2',
  '3',
  '4',
];

interface SimGift {
  giftId: number;
  giftName: string;
  diamondCount: number;
  giftType: number;
  maxRepeat: number;
}

const SIM_GIFTS: SimGift[] = [
  { giftId: 5655, giftName: 'Hoa Hồng', diamondCount: 1, giftType: 1, maxRepeat: 9 },
  { giftId: 5269, giftName: 'TikTok', diamondCount: 1, giftType: 1, maxRepeat: 5 },
  { giftId: 5487, giftName: 'Bắn Tim', diamondCount: 5, giftType: 1, maxRepeat: 5 },
  { giftId: 5879, giftName: 'Bánh Donut', diamondCount: 30, giftType: 1, maxRepeat: 3 },
  { giftId: 6064, giftName: 'Thiên Hà', diamondCount: 1000, giftType: 0, maxRepeat: 1 },
];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class TikTokLiveSimulator {
  private readonly normalizer: EventNormalizer;
  private readonly emit: (event: TikTokBridgeEvent) => void;
  private readonly roomName: string;

  private chatTimer: ReturnType<typeof setInterval> | null = null;
  private likeTimer: ReturnType<typeof setInterval> | null = null;
  private giftTimer: ReturnType<typeof setInterval> | null = null;
  private statusTimer: ReturnType<typeof setInterval> | null = null;
  private activeStreakTimers = new Set<ReturnType<typeof setTimeout>>();

  private viewerCount = 128;
  private totalLikes = 4_200;
  private running = false;

  constructor(emit: (event: TikTokBridgeEvent) => void, roomName: string = 'phatroi_demo') {
    this.emit = emit;
    this.roomName = roomName;
    this.normalizer = new EventNormalizer({
      onEmit: (ev) => this.emit(ev),
    });
  }

  public getStatusEvent(): TikTokBridgeEvent {
    return {
      type: 'status',
      connected: true,
      room: this.roomName,
      viewerCount: this.viewerCount,
      totalLikes: this.totalLikes,
      message: 'DEMO SIMULATOR ACTIVE',
    };
  }

  public start(): void {
    if (this.running) return;
    this.running = true;

    this.emit(this.getStatusEvent());

    // Realistic Vietnamese chat & sect picks every ~750ms
    this.chatTimer = setInterval(() => {
      const viewer = pickRandom(SIM_VIEWERS);
      const comment = pickRandom(SIM_COMMENTS);
      this.normalizer.normalizeChat({
        userId: viewer.userId,
        uniqueId: viewer.uniqueId,
        nickname: viewer.nickname,
        comment,
      });

      // Occasional follow / share event
      if (Math.random() < 0.14) {
        const socialViewer = pickRandom(SIM_VIEWERS);
        this.normalizer.normalizeSocial(Math.random() < 0.65 ? 'follow' : 'share', {
          userId: socialViewer.userId,
          uniqueId: socialViewer.uniqueId,
          nickname: socialViewer.nickname,
        });
      }
    }, 750);

    // Rapid like bursts fed into the 250ms batcher
    this.likeTimer = setInterval(() => {
      const burstCount = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < burstCount; i++) {
        const viewer = pickRandom(SIM_VIEWERS);
        const likes = 3 + Math.floor(Math.random() * 12);
        this.totalLikes += likes;
        this.normalizer.ingestLike({
          userId: viewer.userId,
          uniqueId: viewer.uniqueId,
          nickname: viewer.nickname,
          likeCount: likes,
          totalLikeCount: this.totalLikes,
        });
      }
    }, 180);

    // Gift streaks & occasional heavy gift every ~4.5s
    this.giftTimer = setInterval(() => {
      const viewer = pickRandom(SIM_VIEWERS);
      const roll = Math.random();
      const gift =
        roll < 0.55
          ? SIM_GIFTS[0]
          : roll < 0.78
            ? SIM_GIFTS[2]
            : roll < 0.93
              ? SIM_GIFTS[3]
              : SIM_GIFTS[4];

      if (gift.giftType === 0) {
        this.normalizer.normalizeGift({
          userId: viewer.userId,
          uniqueId: viewer.uniqueId,
          nickname: viewer.nickname,
          giftId: gift.giftId,
          giftName: gift.giftName,
          giftType: 0,
          repeatCount: 1,
          repeatEnd: true,
          diamondCount: gift.diamondCount,
        });
        return;
      }

      const steps = 2 + Math.floor(Math.random() * Math.max(1, gift.maxRepeat - 1));
      for (let step = 1; step <= steps; step++) {
        const delayMs = (step - 1) * 420;
        const timer = setTimeout(() => {
          this.activeStreakTimers.delete(timer);
          if (!this.running) return;
          this.normalizer.normalizeGift({
            userId: viewer.userId,
            uniqueId: viewer.uniqueId,
            nickname: viewer.nickname,
            giftId: gift.giftId,
            giftName: gift.giftName,
            giftType: 1,
            repeatCount: step,
            repeatEnd: false,
            diamondCount: gift.diamondCount,
          });
        }, delayMs);
        this.activeStreakTimers.add(timer);
      }

      const endTimer = setTimeout(() => {
        this.activeStreakTimers.delete(endTimer);
        if (!this.running) return;
        this.normalizer.normalizeGift({
          userId: viewer.userId,
          uniqueId: viewer.uniqueId,
          nickname: viewer.nickname,
          giftId: gift.giftId,
          giftName: gift.giftName,
          giftType: 1,
          repeatCount: steps,
          repeatEnd: true,
          diamondCount: gift.diamondCount,
        });
      }, steps * 420 + 250);
      this.activeStreakTimers.add(endTimer);
    }, 4_500);

    // Periodic viewer count fluctuation
    this.statusTimer = setInterval(() => {
      const drift = Math.floor(Math.random() * 19) - 8;
      this.viewerCount = Math.max(64, Math.min(480, this.viewerCount + drift));
      this.emit(this.getStatusEvent());
    }, 4_000);
  }

  public stop(): void {
    this.running = false;
    if (this.chatTimer) clearInterval(this.chatTimer);
    if (this.likeTimer) clearInterval(this.likeTimer);
    if (this.giftTimer) clearInterval(this.giftTimer);
    if (this.statusTimer) clearInterval(this.statusTimer);
    this.chatTimer = null;
    this.likeTimer = null;
    this.giftTimer = null;
    this.statusTimer = null;
    for (const t of this.activeStreakTimers) {
      clearTimeout(t);
    }
    this.activeStreakTimers.clear();
    this.normalizer.dispose();
  }
}
