import GlobalOffensive from 'globaloffensive';
import { AuthCodeUser, DownloadableMatch, MatchIdentifier, MatchRespFn } from './types';
import PQueue from 'p-queue';
import promiseTimeout from 'p-timeout';
import { getStoreValue, setStoreValue } from './store';
import { getAllNewMatchCodes } from './match-history';
import { decodeMatchShareCode } from 'csgo-sharecode';
import { appendDemoLog } from './demo-log';
import { downloadSaveDemo } from './download';
import { client } from '..';

export const getUserShareCodes = async (
  user: AuthCodeUser,
  shareCodesQueue: PQueue,
): Promise<MatchIdentifier[]> => {
  const { steamId64, authCode } = user;
  try {
    const storeShareCode = await getStoreValue('lastShareCode', steamId64);
    const lastShareCode = storeShareCode ?? user.oldestShareCode;
    if (!lastShareCode) throw new Error('No share code found');
    console.debug({ lastShareCode }, 'Getting new share codes');
    const shareCodes = await getAllNewMatchCodes(
      steamId64,
      authCode,
      lastShareCode,
      shareCodesQueue,
    );
    if (!storeShareCode) {
      shareCodes.unshift(lastShareCode);
    }
    return shareCodes.map((shareCode) => {
      const { matchId } = decodeMatchShareCode(shareCode);
      return { shareCode, steamId: steamId64, matchId };
    });
  } catch (err) {
    console.error({ err });
    return [];
  }
}

export const getAllUsersMatches = async (
  users: AuthCodeUser[],
  downloadQueue: PQueue,
): Promise<void> => {
  if (!process.env.STEAM_USER || !process.env.STEAM_PASS) throw new Error('Missing bot login credentials');
  const shareCodesQueue = new PQueue({ concurrency: 1, interval: 1500, intervalCap: 1 });
  const usersShareCodeIds = await Promise.all(
    users.map(async (user) => getUserShareCodes(user, shareCodesQueue)),
  );
  const shareCodes = Array.from(new Set(usersShareCodeIds.flat().map((id) => id.shareCode)));

  // Do nothing if no codes
  if (!shareCodes.length) {
    console.info('No new matches to download');
    return;
  }

  const steamUser = client;
  steamUser.on('error', (err) => {
    console.error(err);
  });
  const waitForGame = promiseTimeout(
    new Promise<void>((resolve) => {
      steamUser.once('appLaunched', (id) => {
        if (id === 730) {
          resolve();
        }
      });
    }),
    { milliseconds: 30000, message: 'Timed out waiting for game to launch' },
  );
  steamUser.gamesPlayed(730, true);
  await waitForGame;
  const csgo = new GlobalOffensive(steamUser);

  // robust match response promise handler
  const pendingMatchResponses = new Map<string, MatchRespFn>();
  csgo.on('matchList', (matches) => {
    console.trace({ matchesLength: matches.length }, 'Recieved matchList event');
    matches.forEach((match) => {
      const cb = pendingMatchResponses.get(match.matchid);
      if (cb) {
        console.debug({ matchId: match.matchid }, 'Resolving match request');
        pendingMatchResponses.delete(match.matchid);
        cb(match);
      }
    });
  });

  console.info({ shareCodes }, 'Requesting metadata from game coordinator');
  const requestGameQueue = new PQueue({ concurrency: 1 });
  const matchFetchResults = await Promise.all(
    shareCodes.map((shareCode) =>
      requestGameQueue.add(
        async () => {
          try {
            const { matchId } = decodeMatchShareCode(shareCode);
            console.debug({ matchId, shareCode }, 'Requesting game data');
            const [match] = await Promise.all([
              promiseTimeout(
                new Promise<GlobalOffensive.Match>((resolve) => {
                  pendingMatchResponses.set(matchId.toString(), resolve);
                }),
                {
                  milliseconds: 30000,
                  message: `Error fetching match data for match ${shareCode}`,
                },
              ),
              csgo.requestGame(shareCode),
            ]);
            return match;
          } catch (err) {
            console.error({ err, shareCode });
            return undefined;
          }
        },
        { throwOnTimeout: true },
      ),
    ),
  );
  const resolvedMatches = matchFetchResults.filter(
    (match): match is GlobalOffensive.Match => match !== undefined,
  );

  // Quit CS
  const waitForQuit = promiseTimeout(
    new Promise<void>((resolve) => {
      steamUser.once('appQuit', (id) => {
        if (id === 730) {
          resolve();
        }
      });
    }),
    { milliseconds: 30000, message: 'Timed out waiting for game to quit' },
  );
  steamUser.gamesPlayed([], true);
  await waitForQuit;
  steamUser.logOff();

  console.info({ resolvedMatchesCount: resolvedMatches.length }, 'Downloading new matches');

  // Convert demo download metadata
  const dlMatches: DownloadableMatch[] = resolvedMatches.map((match) => {
    const playerCount = match.roundstatsall[0]?.reservation.account_ids.filter((id) => id !== 0)
      .length;
    const isWingman = playerCount && playerCount <= 4;
    const isPremier = match.roundstatsall[0]?.b_switched_teams; // null for comp, true for premier
    let type: string;
    if (isWingman) {
      type = 'wingman';
    } else if (isPremier) {
      type = 'premier';
    } else {
      type = 'competitive';
    }
    return {
      matchId: BigInt(match.matchid),
      url: match.roundstatsall[match.roundstatsall.length - 1].map as string | undefined,
      date: new Date((match.matchtime as number) * 1000),
      type,
    };
  });

  // Download the demos
  await appendDemoLog(dlMatches);
  const downloadResults = await Promise.all(
    dlMatches.map((match) =>
      downloadQueue.add(() => downloadSaveDemo(match), { throwOnTimeout: true }),
    ),
  );
  const failedDownloads = downloadResults.filter((id): id is bigint => id !== null).sort();

  // Use each user's MatchIdentifiers to set the last working shareCode in the store
  await Promise.all(
    usersShareCodeIds.map(async (userShareCodeIds): Promise<void> => {
      let lastWorkingIdentifier: MatchIdentifier | undefined;
      userShareCodeIds.some((matchIdentifier) => {
        if (
          resolvedMatches.some((match) => match.matchid === matchIdentifier.matchId.toString()) &&
          !failedDownloads.includes(matchIdentifier.matchId)
        ) {
          lastWorkingIdentifier = matchIdentifier;
          return false;
        }
        return true;
      }, undefined);
      if (lastWorkingIdentifier)
        await setStoreValue(
          'lastShareCode',
          lastWorkingIdentifier.steamId,
          lastWorkingIdentifier.shareCode,
        );
    }),
  );
};