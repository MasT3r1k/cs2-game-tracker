import PQueue from 'p-queue';
import { client } from '../index'; // Import client, csgo will be accessed via parameter or global
import GlobalOffensive from 'node-cs2';

// 1 požadavek max každé 2.5 sekundy pro bezpečný rate limiting GC
const gcQueue = new PQueue({ concurrency: 1, interval: 2500, intervalCap: 1 });

export const enqueueLiveGameRequest = async (csgo: GlobalOffensive | undefined, steamId: string, retryCount = 0) => {
    if (!csgo) return;

    await gcQueue.add(async () => {
        try {
            console.log(`[GC-Queue] Requesting live game for ${steamId}... (Attempt ${retryCount + 1})`);
            const isValid = csgo.requestLiveGameForUser(steamId);
            if (!isValid) {
                console.log(`[GC-Queue] Invalid steamId or failed request for ${steamId}`);
            }
        } catch (err) {
            console.error(`[GC-Queue] Error in live game request for ${steamId}:`, err);
            handleRetry(csgo, steamId, 'live', retryCount);
        }
    });
};

export const enqueueRecentGamesRequest = async (csgo: GlobalOffensive | undefined, steamId: string, retryCount = 0) => {
    if (!csgo) return;

    await gcQueue.add(async () => {
        try {
            console.log(`[GC-Queue] Requesting recent games for ${steamId}... (Attempt ${retryCount + 1})`);
            csgo.requestRecentGames(steamId);
        } catch (err) {
            console.error(`[GC-Queue] Error in recent games request for ${steamId}:`, err);
            handleRetry(csgo, steamId, 'recent', retryCount);
        }
    });
};

export const enqueuePlayerProfileRequest = async (
    csgo: GlobalOffensive | undefined, 
    steamId: string, 
    callback: (profile: GlobalOffensive.PlayerProfile | Error) => void,
    retryCount = 0
) => {
    if (!csgo) return callback(new Error("CSGO client not initialized"));

    await gcQueue.add(async () => {
        try {
            console.log(`[GC-Queue] Requesting player profile for ${steamId}... (Attempt ${retryCount + 1})`);
            csgo.requestPlayersProfile(steamId, callback);
        } catch (err: any) {
            console.error(`[GC-Queue] Error in player profile request for ${steamId}:`, err);
            if (retryCount < 2) {
                console.log(`[GC-Queue] Scheduling retry for player profile ${steamId}...`);
                setTimeout(() => enqueuePlayerProfileRequest(csgo, steamId, callback, retryCount + 1), 15000);
            } else {
                callback(err instanceof Error ? err : new Error(String(err)));
            }
        }
    });
};

function handleRetry(csgo: GlobalOffensive, steamId: string, type: 'live' | 'recent', retryCount: number) {
    if (retryCount < 2) {
        console.log(`[GC-Queue] Timeout or failure. Scheduling retry (${type}) for ${steamId} in 15 seconds...`);
        setTimeout(() => {
            if (type === 'live') {
                enqueueLiveGameRequest(csgo, steamId, retryCount + 1);
            } else {
                enqueueRecentGamesRequest(csgo, steamId, retryCount + 1);
            }
        }, 15000);
    } else {
        console.error(`[GC-Queue] Maximum retries reached for ${steamId} (${type}).`);
    }
}
