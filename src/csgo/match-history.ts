import PQueue from "p-queue";
import dotenv from 'dotenv';
import axios from "axios";
dotenv.config();

const steamAPI = process.env.STEAM_API || '';


export interface MatchHistoryResponse {
  result: {
    nextcode: string;
  };
}

const getNextMatchCode = async (
  steamId: string,
  authCode: string,
  lastShareCode: string,
  shareCodeQueue: PQueue,
): Promise<string> => {
  if (!steamAPI) throw new Error('Need Steam API key to fetch match history');

  try {
    const resp = await shareCodeQueue.add(
      async () => {
        return axios.get<MatchHistoryResponse>(
          'https://api.steampowered.com/ICSGOPlayers_730/GetNextMatchSharingCode/v1',
          {
            params: {
              key: steamAPI,
              steamid: steamId,
              steamidkey: authCode,
              knowncode: lastShareCode,
            },
            validateStatus: (status) => (status >= 200 && status < 300) || status === 412
          },
        );
      },
      { throwOnTimeout: true },
    );
    if (resp.status === 412) {
      return 'n/a';
    }
    return resp.data.result.nextcode;
  } catch (err: any) {
    if (axios.isAxiosError(err) && err.response?.status === 412) {
      return 'n/a';
    }
    throw err;
  }
};

export const getAllNewMatchCodes = async (
  steamId: string,
  authCode: string,
  inLastShareCode: string,
  shareCodeQueue: PQueue,
): Promise<string[]> => {
  const shareCodes: string[] = [];
  let lastShareCode = await getNextMatchCode(steamId, authCode, inLastShareCode, shareCodeQueue);

  while (lastShareCode && lastShareCode !== 'n/a') {
    shareCodes.push(lastShareCode);
    // eslint-disable-next-line no-await-in-loop
    lastShareCode = await getNextMatchCode(steamId, authCode, lastShareCode, shareCodeQueue);
  }
  return shareCodes;
};
