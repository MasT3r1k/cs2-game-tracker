export interface UserAPI {
    state: number;
    role: 'admin' | 'user';
    locale: string;
    provider: string;
    id: string;
    avatar: string;
    displayName: string;
    identifier: string;
    streamerMode: boolean;
    premiumType: string;
    premiumUntil: Date;
    matchHistoryAuthCode?: string;
    lastMatchShareCode?: string;
    photos: { value: string }[];
    _json: {
        steamid: string;
        communityvisibilitystate: number;
        profilestate: number;
        personaname: string;
        commentpermission: number;
        profileurl: string;
        avatar: string;
        avatarmedium: string;
        avatarfull: string;
        avatarhash: string;
        lastlogoff: number;
        personastate: number;
        realname: string;
        primaryclanid: string;
        timecreated: number;
        personastateflags: number;
        loccountrycode: string;
    };
    lastmatch: string;
    rank: {
        limits: Record<string, {
            limit_count: number;
            limit_period_time: number;
            limit_period_type: 'seconds'|'minutes'|'hours'|'days'|'weeks'|'months'|'years';
        }>;
    }
}

export interface MatchesAPI {
    matchIds: string[];
    limit: number;
    offset: number;
}

export enum playerColors {
    "Grey",
    "Yellow",
    "Purple",
    "Green",
    "Blue",
    "Orange"
}