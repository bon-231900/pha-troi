export type SectId = 'thunder' | 'fire' | 'gravity' | 'mystic';

export type TikTokBridgeEvent =
  | {
      type: 'status';
      connected: boolean;
      room?: string;
      viewerCount?: number;
      totalLikes?: number;
      message?: string;
    }
  | {
      type: 'chat';
      userId: string;
      uniqueId: string;
      nickname: string;
      avatarUrl?: string;
      comment: string;
      sect?: SectId;
      isStrikeCommand?: boolean;
      timestamp: number;
    }
  | {
      type: 'like_batch';
      count: number;
      totalLikes: number;
      topUsers: Array<{ uniqueId: string; nickname: string; count: number }>;
      timestamp: number;
    }
  | {
      type: 'gift';
      userId: string;
      uniqueId: string;
      nickname: string;
      avatarUrl?: string;
      giftId: number;
      giftName: string;
      giftPictureUrl?: string;
      deltaCount: number;
      totalRepeatCount: number;
      diamondCost: number;
      giftTier?: 'counter' | 'surge' | 'break';
      isStreakEnd: boolean;
      timestamp: number;
    }
  | {
      type: 'follow' | 'share';
      userId: string;
      uniqueId: string;
      nickname: string;
      timestamp: number;
    };

export interface RawTikTokUser {
  userId?: string | number | bigint;
  uniqueId?: string;
  nickname?: string;
  profilePicture?: { url?: string[] };
  profilePictureUrl?: string;
}

export interface RawTikTokChatPayload {
  userId?: string | number | bigint;
  uniqueId?: string;
  nickname?: string;
  profilePictureUrl?: string;
  user?: RawTikTokUser;
  comment?: string;
}

export interface RawTikTokLikePayload {
  userId?: string | number | bigint;
  uniqueId?: string;
  nickname?: string;
  user?: RawTikTokUser;
  likeCount?: number;
  totalLikeCount?: number;
}

export interface RawTikTokGiftPayload {
  userId?: string | number | bigint;
  uniqueId?: string;
  nickname?: string;
  profilePictureUrl?: string;
  user?: RawTikTokUser;
  giftId?: number;
  giftName?: string;
  giftPictureUrl?: string;
  giftType?: number;
  repeatCount?: number;
  repeatEnd?: boolean;
  diamondCount?: number;
  giftDetails?: {
    giftName?: string;
    giftType?: number;
    diamondCount?: number;
    giftImage?: { url?: string[] };
  };
  extendedGiftInfo?: {
    name?: string;
    diamond_count?: number;
    icon?: { url_list?: string[] };
    image?: { url_list?: string[] };
  };
}

export interface RawTikTokSocialPayload {
  userId?: string | number | bigint;
  uniqueId?: string;
  nickname?: string;
  user?: RawTikTokUser;
}
