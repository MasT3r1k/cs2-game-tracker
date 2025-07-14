import GlobalOffensive from 'globaloffensive';

export interface AuthCodeUser {
  authCode: string;
  steamId64: string;
  oldestShareCode: string;
}

export interface LoginCredential {
  username: string;
  password: string;
  secret: string;
}

export interface LoginCredential {
  username: string;
  password: string;
  secret: string;
}

export interface DownloadableMatch {
  date: Date;
  url?: string;
  matchId: bigint;
  type?: string;
}

export interface MatchIdentifier {
  shareCode: string;
  matchId: bigint;
  steamId: string;
}

export interface MatchIdUrl {
  url: string;
  matchId: string;
}

export type MatchRespFn = (match: GlobalOffensive.Match) => void;