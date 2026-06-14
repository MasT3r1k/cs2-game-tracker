
import SteamUser from 'steam-user';
import { getStoreValue, setStoreValue } from './csgo/store';
import PQueue from 'p-queue';
import { Database } from './database';
import GlobalOffensive from 'node-cs2';
import { decodeMatchShareCode } from 'csgo-sharecode';
import { DownloadableMatch, MatchRespFn } from './csgo/types';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import express, { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import passport from 'passport';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { Strategy as SteamStrategy } from 'passport-steam';
import promiseTimeout from 'p-timeout';
import NodeCache from 'node-cache';
import fetch from 'node-fetch';
import path from 'path';
import dotenv from 'dotenv';
import { downloadSaveDemo } from './csgo/download';
import { analyzeDemo, DemoSource, ExportFormat } from '@akiver/cs-demo-analyzer';
import pTimeout from 'p-timeout';
import { parseTeam } from './convertors/parse_team';
import { parsePlayer } from './convertors/parse_player';
import { Match } from './types/match';
import { parseKill } from './convertors/parse_kill';
import { parseShot } from './convertors/parse_shot';
import { parseRound } from './convertors/parse_round';
import { parseClutch } from './convertors/parse_clutch';
import { parseBombplant } from './convertors/parse_bomb_plant';
import multer from 'multer';
import crypto from 'crypto';

const upload = multer({ dest: path.join(__dirname, '../../demos/') });

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const FRONTEND_URL = isProd ? 'https://flex.scipak.eu' : 'http://localhost:4201';
const BACKEND_URL = isProd ? 'https://flex.scipak.eu' : 'http://localhost:3000';

// Routes
import round_data from './api/roundData';
import activate_analyze from './api/activateAnalyze';
import mapStats from './api/mapStats';
import { importMatchFromFile } from './functions/import_match_from_file';
import { loadLargeJson } from './functions/load_large_json';
import { loadUsers } from './functions/load_users';
import { getSteamAPIKey } from './functions/get_steam_api';
import { getRank } from './functions/get_rank_limits';
import { scheduleMatchSync } from './csgo/match-queue';
import { enqueueLiveGameRequest, enqueueRecentGamesRequest } from './csgo/gc-queue';

// import SteamTotp from 'steam-totp'; // pokud používáš 2FA

export const client = new SteamUser({
  dataDirectory: './data',
  autoRelogin: true,
});

const logOnOptions = {
  accountName: process.env.STEAM_USER || '',
  password: process.env.STEAM_PASS || ''
  // twoFactorCode: SteamTotp.generateAuthCode('TVŮJ_SHARED_SECRET'), // pokud máš 2FA
};




// Get FaceIt user information
// curl -H "Authorization: Bearer FACEIT KEY" "https://open.faceit.com/data/v4/players?game=cs2&game_player_id=<STEAMID>"




(async() => {
client.once('loggedOn', async() => {
  csgo = new GlobalOffensive(client);

  csgo.on('matchList', (matches) => {
    console.log(matches)
    ;(matches as any[]).forEach((match: any) => {
      const playerCount = match.roundstatsall[0]?.reservation.account_ids.filter((id: any) => id !== 0)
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

      cache.set(`csgo_matches:${match.matchid}`, {
        matchId: match.matchid,
        url: match.roundstatsall[match.roundstatsall.length - 1].map as string | undefined,
        date: new Date((match.matchtime as number) * 1000),
        type
      });
    });
  });

  const steamID = client.steamID;
  console.log('✅ Přihlášen jako', steamID?.getSteamID64());
  client.setPersona(SteamUser.EPersonaState.Online);
  client.gamesPlayed(730, true)

  const recipientSteamID = '76561198174424518';
  const message = 'Ahoj! Oba víme že Jonáš stojí za hovno.';

  // const invite = await client.createQuickInviteLink({
  //   inviteLimit: 10
  // });

  // console.log(invite);

  // client.chat.sendFriendMessage(recipientSteamID, message);
});

client.on('friendsList', () => {
  const friends = client.myFriends;
  for (const steamIDStr in friends) {
    const relationship = friends[steamIDStr];
    if (relationship === SteamUser.EFriendRelationship.Friend) {
      const friendData = client.users[steamIDStr as string] || undefined;
      if (friendData?.gameid === '730') {
        console.log(`🎮 ${friendData.player_name} hraje CS2`);
        console.log(`📊 Výsledek: ${friendData.richPresence?.match_score || friendData.richPresence?.status}`);
      }
    }
  }
});

// const downloadQueue = new PQueue({ concurrency: 5, throwOnTimeout: true });
// await getAllUsersMatches([
//   {
//     steamId64: process.env.STEAM_USER_ID || '',
//     authCode: process.env.STEAM_AUTH_CODE || '',
//     oldestShareCode: process.env.STEAM_OLDEST_SHARE_CODE || ''
//   }
// ], downloadQueue);

const userGames = new Map<string, string>();
const userSyncTimeouts = new Map<string, NodeJS.Timeout>();

client.on('user', async (steamID, user) => {
  // console.log(user);
  const id64 = steamID.getSteamID64();
  
  if (user.persona_state != null && [0,1].includes(user.persona_state)) {
    if (user.gameid !== '0') user.persona_state = 2;
    Database(
      "UPDATE users SET state = ? WHERE steam_id = ? LIMIT 1",
      [user.persona_state, id64]
    )
  }
  
  if (user.gameid !== undefined) {
    const previousGame = userGames.get(id64);
    const currentGame = user.gameid;
    userGames.set(id64, currentGame);

    if (previousGame !== '730' && currentGame === '730') {
      console.log(`[GC] User ${id64} začal hrát CS2. Žádám o live game...`);
      enqueueLiveGameRequest(csgo, id64);
    }

    if (previousGame === '730' && currentGame !== '730') {
      // User stopped playing CS2
      console.log(`[GC] User ${id64} přestal hrát CS2. Žádám o recent games...`);
      enqueueRecentGamesRequest(csgo, id64);

      console.log(`[Sync] User ${id64} stopped playing CS2. Scheduling match sync in 1 minute.`);
      if (userSyncTimeouts.has(id64)) {
        clearTimeout(userSyncTimeouts.get(id64));
      }
      
      const timeout = setTimeout(async () => {
        userSyncTimeouts.delete(id64);
        try {
          const userData = await Database("SELECT match_history_auth_code, last_match_sharecode FROM users WHERE steam_id = ? LIMIT 1", [id64]);
          if (userData.length > 0 && userData[0].match_history_auth_code && userData[0].last_match_sharecode) {
            console.log(`[Sync] Triggering sync for user ${id64}`);
            await scheduleMatchSync(id64, userData[0].match_history_auth_code, userData[0].last_match_sharecode);
          } else {
            console.log(`[Sync] User ${id64} has no match tracking configured.`);
          }
        } catch(err) {
          console.error(`[Sync] Error syncing for user ${id64}`, err);
        }
      }, 60 * 1000);
      userSyncTimeouts.set(id64, timeout);
    }
  }
});

(client as any).on('friendMessage', (steamID: any, message: any) => {
  console.log('Zpráva od přítele ' + steamID.getSteam3RenderedID() + ': ' + message);
});

client.on('error', (err: Error) => {
  console.error('❌ Chyba při přihlášení:', err);
});

client.on(
  'accountLimitations',
  (limited: boolean, communityBanned: boolean, locked: boolean, canInviteFriends: boolean) => {
    const limitations: string[] = [];

    if (limited) limitations.push('LIMITED');
    if (communityBanned) limitations.push('COMMUNITY BANNED');
    if (locked) limitations.push('LOCKED');

    if (limitations.length === 0) {
      console.log('Účet nemá žádná omezení.');
    } else {
      console.log('Účet má omezení:', limitations.join(', '));
    }

    if (canInviteFriends) {
      console.log('Účet může posílat pozvánky.');
    }
  }
);

let usedRefreshToken = false;
const savedToken = await getStoreValue('refreshToken', logOnOptions.accountName);

if (savedToken) {
  try {
    console.log('Zkouším přihlášení pomocí refresh tokenu');

    await pTimeout(
      new Promise<void>((resolve, reject) => {
        client.once('loggedOn', () => {
          usedRefreshToken = true;
          resolve();
        });

        client.once('error', (err) => {
          console.warn('Chyba při přihlášení s refresh tokenem:', err.message);
          reject(err);
        });

        client.logOn({ refreshToken: savedToken });
      }),
      {
        milliseconds: 10_000,
        message: 'Timeout při přihlášení pomocí refresh tokenu',
      },
    );
  } catch (err) {
    console.warn('Přihlášení přes refresh token selhalo nebo vypršel časový limit, zkouším login údaje.');
  }
}

if (!usedRefreshToken) {
  console.log('Přihlašuji se pomocí přihlašovacích údajů:', logOnOptions);

  await new Promise<void>((resolve, reject) => {
    client.once('loggedOn', () => {
      console.log('Přihlášení proběhlo úspěšně');
      resolve();
    });

    client.once('error', (err) => {
      console.error('Přihlášení selhalo:', err.message);
      reject(err);
    });

    client.logOn(logOnOptions);
  });

  try {
    const token = await pTimeout(
      new Promise<string>((resolve) => {
        client.once('refreshToken' as never, (_refreshToken: string) => {
          resolve(_refreshToken);
        });
      }),
      {
        milliseconds: 30_000,
        message: 'Timed out waiting for Steam refresh token',
      },
    );

    await setStoreValue('refreshToken', logOnOptions.accountName, token);
    console.log('Refresh token uložen');
  } catch (err: any) {
    console.warn('Nepodařilo se získat refresh token:', err.message);
  }
}

})();

passport.serializeUser((user: Express.User, done) => {
  done(null, user);
});

passport.deserializeUser((obj: Express.User, done) => {
  done(null, obj);
});

passport.use(new SteamStrategy(
  {
    returnURL: `${BACKEND_URL}/auth/steam/return`,
    realm: `${BACKEND_URL}/`,
    apiKey: getSteamAPIKey()
  },
  (identifier: string, profile: any, done) => {
    process.nextTick(async() => {
      const user = await Database("SELECT user_id FROM users WHERE steam_id = ? LIMIT 1", [profile.id]);
      if (!user.length) {
        await Database("INSERT INTO users (steam_id, username, avatar, steam_url) VALUES (?, ?, ?, ?)", [
          profile.id,
          profile.displayName,
          profile._json.avatarhash,
          profile._json.profileurl
        ]);
      }
      profile.identifier = identifier;
      return done(null, profile);
    });
  }
));

const app = express();
export const server = createServer(app);
export const io = new SocketIOServer(server, {
  cors: {
    origin: FRONTEND_URL,
    methods: ["GET", "POST"]
  }
});

io.on('connection', (socket) => {
  console.log(`[WebSocket] Nový klient připojen: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`[WebSocket] Klient odpojen: ${socket.id}`);
  });
});
let csgo: GlobalOffensive;
export const cache = new NodeCache({ stdTTL: 600 }); // TTL 600 sekund (10 minut)

// Express konfigurace
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(cors({ origin: [FRONTEND_URL], credentials: true }));

app.use(
  session({
    secret: 'your secret',
    name: 'token',
    resave: true,
    saveUninitialized: true,
  })
);

app.use(passport.initialize());
app.use(passport.session());
app.use(express.static(path.join(__dirname, '../../public')));
app.use(express.json());

app.get('/', (req: Request, res: Response) => {
  res.send({ user: req.user ?? null });
});

app.get('/api/account', ensureAuthenticated, async(req: Request, res: Response) => {
  const user = await Database("SELECT users.*, ranks.rank_type FROM users LEFT JOIN ranks ON ranks.rank_id = users.rank_id WHERE steam_id = ? LIMIT 1", [(req.user as any).id]);

  const app = {
    name: "FlexStats.gg"
  }

  const userData = {
    ...req.user,
    avatar: user[0].avatar ?? '',
    state: user[0].state ?? 0,
    role: user[0].role ?? 'user',
    locale: user[0].locale ?? 'en',
    streamerMode: user[0].streamer_mode == 1 ? true : false,
    rank: user[0].rank_type ? (await getRank(user[0].rank_type)) : null,
    premiumType: user[0].premium_type ?? null,
    premiumUntil: user[0].premium_until ?? null,
    matchHistoryAuthCode: user[0].match_history_auth_code ?? '',
    lastMatchShareCode: user[0].last_match_sharecode ?? ''
  }

  res.send({
    app,
    user: userData
  });
});

app.get('/api/logout', (req: Request, res: Response) => {
  req.logout((err) => {
    if (err) console.error(err);
    res.send({ message: 'Logged out' });
  });
});


app.get('/api/stats/:id', ensureAuthenticated, async (req: Request, res: Response) => {
  const steamid = req.params.id;

  // ✅ Ověř, že SteamID je platné
  if (!/^\d{17}$/.test(steamid)) {
    return res.status(400).json({ error: 'Neplatné SteamID' });
  }

  // ✅ Zkontroluj cache
  const cachedData = cache.get(steamid);
  if (cachedData) {
    console.log(`📦 Načteno z cache pro ${steamid}`);
    return res.status(200).json(cachedData);
  }

  // ✅ Získej data z API
  try {
    const response = await fetch(
      `https://api.steampowered.com/ISteamUserStats/GetUserStatsForGame/v0002/?appid=730&key=${getSteamAPIKey()}&steamid=${steamid}`
    );

    if (!response.ok) {
      return res.status(500).json({ error: 'Nepodařilo se získat data ze Steam API' });
    }

    const data = await response.json();

    // ✅ Ulož do cache
    cache.set(steamid, data);

    res.status(200).json(data);
  } catch (err) {
    console.error('Chyba při získávání dat:', err);
    res.status(500).json({ error: 'Interní chyba serveru' });
  }
});

app.get(
  '/auth/steam',
  passport.authenticate('steam', { failureRedirect: '/' }),
  (_req: Request, res: Response) => {
    res.redirect('/');
  }
);
// await getAllUsersMatches(downloadQueue);
app.get(
  '/auth/steam/return',
  passport.authenticate('steam', { failureRedirect: '/' }),
  (_req: Request, res: Response) => {
    res.redirect(`${FRONTEND_URL}/dashboard`);
  }
);

app.get('/api/csgo/:steamid', ensureAuthenticated, async (req: Request, res: Response) => {
  if (!csgo) {
    return res.status(503).json({ user: null, error: 'CS:GO client is not initialized', code: 'csgo_not_initialized' });
  }

  const steamId = req.params.steamid;

  if (!steamId) {
    return res.status(400).json({ user: null, error: 'Chybí SteamID' });
  }

  if (!/^\d{17}$/.test(steamId)) {
    return res.status(400).json({ user: null, error: 'Neplatné SteamID' });
  }

  try {
    if (cache.has('csgo_profiles:' + steamId)) {
      const cachedProfile = cache.get('csgo_profiles:' + steamId);
      return res.status(200).json({ user: cachedProfile });
    }

    await csgo.requestPlayersProfile(steamId, (profile: GlobalOffensive.PlayerProfile | Error) => {
      cache.set('csgo_profiles:' + steamId, profile);
      return res.status(200).json({ user: profile }).setTimeout(5000, () => {
        console.error('Timeout při získávání profilu CS:GO')
        res.status(500).json({ user: null, error: 'Chyba při získávání profilu CS:GO' })
      });
    })
  } catch (err) {
    console.error('Chyba při získávání informací o uživateli:', err);
    res.status(500).json({ user: null, error: 'Chyba při získávání informací o uživateli' });
  }
});

app.get('/api/csgo/:steamid/recent-games', ensureAuthenticated, async (req: Request, res: Response) => {
  if (!csgo) {
    return res.status(503).json({ error: 'CS:GO client is not initialized', code: 'csgo_not_initialized' });
  }

  const steamId = req.params.steamid;

  if (!steamId || !/^\d{17}$/.test(steamId)) {
    return res.status(400).json({ error: 'Neplatné nebo chybějící SteamID' });
  }

  try {
    const result = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        csgo.removeListener('matchList', onMatchList);
        reject(new Error('Timeout při čekání na odpověď ze serveru'));
      }, 15000);

      const onMatchList = (matches: any[]) => {
        clearTimeout(timeout);
        csgo.removeListener('matchList', onMatchList);
        resolve(matches);
      };

      csgo.on('matchList', onMatchList);
      enqueueRecentGamesRequest(csgo, steamId);
    });

    res.status(200).json({ matches: result });
  } catch (err: any) {
    console.error('Chyba při získávání nedávných her:', err);
    res.status(500).json({ error: err.message || 'Chyba při získávání nedávných her' });
  }
});

app.get('/api/csgo/:steamid/live-game', ensureAuthenticated, async (req: Request, res: Response) => {
  if (!csgo) {
    return res.status(503).json({ error: 'CS:GO client is not initialized', code: 'csgo_not_initialized' });
  }

  const steamId = req.params.steamid;

  if (!steamId || !/^\d{17}$/.test(steamId)) {
    return res.status(400).json({ error: 'Neplatné nebo chybějící SteamID' });
  }

  try {
    const result = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        csgo.removeListener('matchList', onMatchList);
        reject(new Error('Timeout při čekání na odpověď ze serveru'));
      }, 15000);

      const onMatchList = (matches: any[]) => {
        clearTimeout(timeout);
        csgo.removeListener('matchList', onMatchList);
        resolve(matches);
      };

      csgo.on('matchList', onMatchList);
      
      enqueueLiveGameRequest(csgo, steamId);
    });

    res.status(200).json({ liveGame: result });
  } catch (err: any) {
    console.error('Chyba při získávání aktivní hry:', err);
    res.status(500).json({ error: err.message || 'Chyba při získávání aktivní hry' });
  }
});

app.get('/api/matches/:steamid?', async (req: Request, res: Response) => {
  if (!csgo) {
    return res.status(503).json({ error: 'CS:GO client is not initialized', code: 'csgo_not_initialized' });
  }

  let steamId = req.params.steamid;
  if (!steamId && !req.user) {
    return res.status(400).json({ error: 'Not authorized', code: 'no_auth' });
  } else if (!steamId && req.user) {
    steamId = (req.user as any).id;
  }

  if (!/^\d{17}$/.test(steamId)) {
    return res.status(400).json({ error: 'Invalid steam id', code: 'invalid_steamid' });
  }

  const limit  = req.query.limit || 10;
  const offset = req.query.offset || 0;

  try {
    const matches = await Database(
      "SELECT * FROM match_players WHERE steam_id = ? LIMIT ? OFFSET ?",
      [steamId, limit, offset]
    );

    const matchIds = matches.map((match: any) => (match.match_id));
    res.send({matchIds, steamId, limit, offset});
    
    // const result = await new Promise((resolve, reject) => {
    //   const timeout = setTimeout(() => {
    //     csgo.removeListener('matchList', onMatchList);
    //     reject(new Error('Timeout při čekání na odpověď ze serveru'));
    //   }, 30000); // 10 sekund timeout

    //   const onMatchList = (matches: any[]) => {
    //     clearTimeout(timeout);
    //     csgo.removeListener('matchList', onMatchList);
    //     resolve(matches);
    //   };

    //   csgo.on('matchList', onMatchList);
    // });
    // Příklad použití
    //https://api.steampowered.com/ICSGOPlayers_730/GetNextMatchSharingCode/v1/?key=8909C91E69CE75D24F9EB18667F9A26B&steamid=76561198174424518&steamidkey=9BBY-4H9HB-A58N&knowncode=CSGO-Hp3N9-bC4kY-VvQew-mxokq-AhnEM
    // const url = `https://api.steampowered.com/ICSGOPlayers_730/GetNextMatchSharingCode/v1/?key=${steamAPI}&steamid=${gac}&knowncode=${sharecode}`;
    // const response = await fetch(url);

    // if (!response.ok) {
    //   return res.status(500).json({ error: 'Nepodařilo se získat data ze Steam API' });
    // }

    // const data = await response.json();
    // console.log(data);

    // res.json({ data });
  } catch (err) {
    console.error('❌ Chyba při získávání zápasů:', err);
    res.status(500).json({ error: 'Chyba při získávání zápasů' });
  }
});

app.get('/api/sharecode/:sharecode', async (req: Request, res: Response) => {
  if (!csgo) {
    return res.status(503).json({ error: 'CS:GO client is not initialized', code: 'csgo_not_initialized' });
  }

  const sharecode = req.params.sharecode;
  if (!sharecode) {
    return res.status(400).json({ error: 'Chybí sharecode' });
  }

  try {
    const matchInfo = decodeMatchShareCode(sharecode);
    const cacheKey = 'csgo_matches:' + matchInfo.matchId.toString();

    // Pokud už máme data v cache, vraťme je hned
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json({match: cached, message: "cached"});
    }

    const shareCodes = [sharecode];

    // robust match response promise handler
    const pendingMatchResponses = new Map<string, MatchRespFn>();
    csgo.on('matchList', (matches) => {
      (matches as any[]).forEach((match: any) => {
        const cb = pendingMatchResponses.get(match.matchid);
        if (cb) {
          pendingMatchResponses.delete(match.matchid);
          cb(match);
        }
      });
    });

    const requestGameQueue = new PQueue({ concurrency: 1 });
    const matchFetchResults = await Promise.all(
      shareCodes.map((shareCode) =>
        requestGameQueue.add(
          async () => {
            try {
              const { matchId } = decodeMatchShareCode(shareCode);
              const [match] = await Promise.all([
                promiseTimeout(
                  new Promise<any>((resolve) => {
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
      (match): match is any => match !== undefined,
    );

    // Convert demo download metadata
    const dlMatches: DownloadableMatch[] = resolvedMatches.map((match) => {
      const playerCount = match.roundstatsall[0]?.reservation.account_ids.filter((id: any) => id !== 0).length;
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
    
      // Stáhnout demo
    const downloadQueue = new PQueue({ concurrency: 1 });
    dlMatches.map(async (match) => {
      const { file } = await downloadQueue.add(() => downloadSaveDemo(match), { throwOnTimeout: true });

      if (!file) return null;

      return new Promise(async(resolve, reject) => {
        const filePath = path.resolve(file).replace(/\\/g, '/');

        const outputFolderPath = '.';
        const outputFileName = path.basename(filePath).replace('.dem', '.json'); // nebo .csv podle formátu
        const outputPath = path.join(outputFolderPath, outputFileName);

        if (existsSync(outputPath)) {
          let data: any = await loadLargeJson(outputPath);
          data['shareCode'] = sharecode;
          data['matchId'] = match.matchId.toString();
          data['type'] = match.type;
          delete data['demoFilePath'];
          delete data['demoFileName'];
          cache.set(cacheKey, data)
          res.send({ match: data, message: 'Zápas úspěšně analyzován' });
          return;
        }
      
        await analyzeDemo({
          demoPath: filePath,
          outputFolderPath,
          format: ExportFormat.JSON,
          source: DemoSource.Valve,
          analyzePositions: false,
          minify: true,
          onStderr: console.error,
          onStdout: () => {},
          onStart: () => {},
          onEnd: async () => {
            try {
              let data: any = await loadLargeJson(outputPath);
              data['shareCode'] = sharecode;
              data['matchId'] = match.matchId.toString();
              data['type'] = match.type;
              delete data['demoFilePath'];
              delete data['demoFileName'];
              cache.set(cacheKey, data)
              res.send({ match: data, message: 'Zápas úspěšně analyzován' });
            } catch (err) {
              console.error(err);
              res.send({ match: null, message: 'Chyba při analyzování zápasu' });
            }
          },
        });
      });
    })
  } catch (err) {
    console.error('❌ Chyba při zpracování sharecodu:', err);
    res.status(500).json({ error: 'Chyba při zpracování sharecodu' });
  }
});

app.post('/api/settings/tracking', ensureAuthenticated, async (req: Request, res: Response) => {
  const { authCode, shareCode } = req.body;
  const steamId = (req.user as any).id;
  
  if (!steamId) return res.status(401).json({ error: 'Not authorized' });

  try {
    await Database(
      "UPDATE users SET match_history_auth_code = ?, last_match_sharecode = ? WHERE steam_id = ?",
      [authCode || null, shareCode || null, steamId]
    );
    res.json({ message: 'Tracking settings updated successfully' });
  } catch (err) {
    console.error('Error updating tracking settings:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/settings/streamer-mode', ensureAuthenticated, async (req: Request, res: Response) => {
  const { streamerMode } = req.body;
  const steamId = (req.user as any).id;
  
  if (!steamId) return res.status(401).json({ error: 'Not authorized' });

  try {
    await Database(
      "UPDATE users SET streamer_mode = ? WHERE steam_id = ?",
      [streamerMode ? 1 : 0, steamId]
    );
    res.json({ message: 'Streamer mode updated successfully' });
  } catch (err) {
    console.error('Error updating streamer mode:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/sync-matches', ensureAuthenticated, async (req: Request, res: Response) => {
  const steamId = (req.user as any).id;
  if (!steamId) return res.status(401).json({ error: 'Not authorized' });

  try {
    const userData = await Database("SELECT match_history_auth_code, last_match_sharecode FROM users WHERE steam_id = ? LIMIT 1", [steamId]);
    if (!userData.length || !userData[0].match_history_auth_code || !userData[0].last_match_sharecode) {
      return res.status(400).json({ error: 'Tracking not configured' });
    }
    
    // schedule sync
    await scheduleMatchSync(steamId, userData[0].match_history_auth_code, userData[0].last_match_sharecode);
    res.json({ message: 'Sync scheduled' });
  } catch (err) {
    console.error('Error scheduling sync:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

import { readQueue } from './csgo/match-queue';

app.get('/api/admin/queue', ensureAdmin, async (req: Request, res: Response) => {
  try {
    const queue = await readQueue();
    res.json({ queue });
  } catch (err) {
    console.error('Error fetching queue:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/admin/users', ensureAdmin, async (req: Request, res: Response) => {
  try {
    const users = await Database("SELECT steam_id, username, state, match_history_auth_code, last_match_sharecode, role, premium_type FROM users");
    res.json({ users });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.use('/api', round_data);
app.use('/api', mapStats);
app.use('/api', activate_analyze);

app.get('/api/aim/:id', ensureAuthenticated, async (req: Request, res: Response) => {
  const steamid = req.params.id;

  if (!/^\d{17}$/.test(steamid)) {
    return res.status(400).json({ error: 'Neplatné SteamID' });
  }

  try {
    const [overallStats, hitgroupStats, weaponStats] = await Promise.all([
      Database(`
        SELECT 
          SUM(killCount) as sumKills,
          AVG(headshotPercent) as avgHs,
          AVG(averageDamagePerRound) as avgAdr
        FROM match_players
        WHERE steam_id = ?
      `, [steamid]),
      Database(`
        SELECT hitgroup, COUNT(*) as count 
        FROM match_damages 
        WHERE attackerSteamId = ? AND hitgroup > 0
        GROUP BY hitgroup
      `, [steamid]),
      Database(`
        SELECT weaponName, COUNT(*) as kills, SUM(isHeadshot) as headshots
        FROM match_kills
        WHERE killerSteamId = ?
        GROUP BY weaponName
        ORDER BY kills DESC
        LIMIT 5
      `, [steamid])
    ]);

    res.status(200).json({
      overall: overallStats[0] || { sumKills: 0, avgHs: 0, avgAdr: 0 },
      hitgroups: hitgroupStats,
      weapons: weaponStats
    });
  } catch (err) {
    console.error('Chyba při získávání aim statistik:', err);
    res.status(500).json({ error: 'Interní chyba serveru' });
  }
});
app.get('/api/skills/:id', ensureAuthenticated, async (req: Request, res: Response) => {
  const steamid = req.params.id;

  if (!/^\d{17}$/.test(steamid)) {
    return res.status(400).json({ error: 'Neplatné SteamID' });
  }

  try {
    const stats = await Database(`
      SELECT 
        COUNT(mp.match_id) as matchesCount,
        SUM(CASE WHEN m.winner = mp.team THEN 1 ELSE 0 END) as winsCount,
        SUM(mp.killCount) as sumKills,
        SUM(mp.deathCount) as sumDeaths,
        SUM(mp.assistCount) as sumAssists,
        AVG(mp.hltvRating2) as avgHltv,
        AVG(mp.averageDamagePerRound) as avgAdr,
        AVG(mp.headshotPercent) as avgHs,
        AVG(mp.utilityDamagePerRound) as avgUtilityDmg,
        AVG(mp.kast) as avgKast,
        AVG(mp.firstKillCount) as avgFirstKills
      FROM match_players mp
      LEFT JOIN matches m ON m.match_id = mp.match_id
      WHERE mp.steam_id = ?
    `, [steamid]);

    const row = stats[0] || {};
    
    res.status(200).json({
      matchesCount: Number(row.matchesCount) || 0,
      winsCount: Number(row.winsCount) || 0,
      sumKills: Number(row.sumKills) || 0,
      sumDeaths: Number(row.sumDeaths) || 0,
      sumAssists: Number(row.sumAssists) || 0,
      avgHltv: Number(row.avgHltv) || 0,
      avgAdr: Number(row.avgAdr) || 0,
      avgHs: Number(row.avgHs) || 0,
      avgUtilityDmg: Number(row.avgUtilityDmg) || 0,
      avgKast: Number(row.avgKast) || 0,
      avgFirstKills: Number(row.avgFirstKills) || 0
    });
  } catch (err) {
    console.error('Chyba při získávání dovedností:', err);
    res.status(500).json({ error: 'Interní chyba serveru' });
  }
});
app.get('/api/match/:matchId', async (req: Request, res: Response) => {
  const start = new Date().getTime();
  const matchId = req.params.matchId;
  if (!matchId) {
    return res.status(400).json({ error: 'Missing match id', code: 'missing_match_id' });
  }

  if (cache.has(`matches:${matchId}`)) {
    return res.json({...cache.get(`matches:${matchId}`), time: new Date().getTime() - start})
  }

  const matchDB = await Database("SELECT matches.*, maps.map_scale, maps.origin_x, maps.origin_y, maps.radar_size FROM `steam_bot`.`matches` LEFT JOIN maps ON maps.map_name = matches.mapName WHERE `match_id` = ? LIMIT 1", [matchId]);
  if (!matchDB.length) return res.status(400).json({ error: 'Match not found', code: 'match_not_found' });

  const match: Match = matchDB[0];

  const [teams, players, kills, shots, rounds, clutches, bombsPlanted, damagesSum, damagesAll] = await Promise.all([
    Database(
      "SELECT m_team_id, name, letter, score, scoreFirstHalf, scoreSecondHalf, currentSide FROM `match_teams` WHERE match_teams.m_team_id IN (?,?)",
      [match.teamA, match.teamB]
    ),
    Database(
      "SELECT * FROM `match_players` WHERE `match_players`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT * FROM `match_kills` WHERE `match_kills`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT * FROM `match_shots` WHERE `match_shots`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT * FROM `match_rounds` WHERE `match_rounds`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT * FROM `match_clutches` WHERE `match_clutches`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT * FROM `match_bombs_planted` WHERE `match_bombs_planted`.`match_id` = ?",
      [matchId]
    ),
    // Agregovaný dotaz – jen součet zdraví-damage na hráče, nepřenáší celou tabulku
    Database(
      "SELECT victimSteamId, SUM(healthDamage) AS totalDamage FROM match_damages WHERE match_id = ? GROUP BY victimSteamId",
      [matchId]
    ),
    // Celá tabulka pro hit distribution:
    Database(
      "SELECT * FROM match_damages WHERE match_id = ?",
      [matchId]
    )
  ]);

  // Teams
  const teamsMap = new Map();
  teams.forEach((t: any) => {
    teamsMap.set(t.m_team_id, parseTeam(t));
  });
  match.teamA = teamsMap.get(match.teamA);
  match.teamB = teamsMap.get(match.teamB);
  match.winner = teamsMap.get(match.winner) ?? null;

  // Players


  match.players = {};
  players.forEach((player: any) => {
    const teamParsed = teamsMap.get(player.team);
    match.players[player.steam_id] = parsePlayer({ ...player, team: teamParsed })
  })

  const steam_users: any = await loadUsers(Object.keys(match.players));
  steam_users.forEach((user: any) => {
    match.players[user.steam_id].avatar = user.avatar;
  })

  const playerTakenDamageMap: Record<string, number> = {};
  damagesSum.forEach((d: any) => {
    if (!playerTakenDamageMap[d.victimSteamId]) playerTakenDamageMap[d.victimSteamId] = 0;
    playerTakenDamageMap[d.victimSteamId] += Number(d.totalDamage);
  });

  Object.entries(playerTakenDamageMap).forEach(([steam_id, damage]) => {
    if (match.players[steam_id]) {
        match.players[steam_id].averageTakenDamagePerRound = damage / rounds.length;
    }
  });

  match.kills = kills.map((k: any) => parseKill(k));          // Kills
  match.shots = shots.map((s: any) => parseShot(s));          // Shots
  match.rounds = rounds.map((r: any) => parseRound(r));       // Rounds
  match.clutches = clutches.map((c: any) => parseClutch(c));  // Clutches
  match.bombsPlanted = bombsPlanted.map((b: any) => parseBombplant(b)); // Bombs planted
  match.damages = damagesAll; // Damages for hit distribution

  const [
    bombsDefused, bombsExploded, bombsPlantStart, bombsDefuseStart, 
    decoysStart, heGrenadesExplode, flashbangsExplode, grenadeBounces, 
    playersBuy, playersEconomies, chatMessages, 
    hostagePickedUp, hostagePickupStart, hostagePositions, hostageRescued
  ] = await Promise.all([
    Database("SELECT * FROM match_bombs_defused WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_bombs_exploded WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_bombs_plant_start WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_bombs_defuse_start WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_decoys_start WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_he_grenades_explode WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_flashbangs_explode WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_grenade_bounces WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_players_buy WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_players_economies WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_chat_messages WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_hostage_pickedup WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_hostage_pickup_start WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_hostage_positions WHERE match_id = ?", [matchId]),
    Database("SELECT * FROM match_hostage_rescued WHERE match_id = ?", [matchId])
  ]);

  match.bombsDefused = bombsDefused;
  match.bombsExploded = bombsExploded;
  match.bombsPlantStart = bombsPlantStart;
  match.bombsDefuseStart = bombsDefuseStart;
  match.decoysStart = decoysStart;
  match.heGrenadesExplode = heGrenadesExplode;
  match.flashbangsExplode = flashbangsExplode;
  match.grenadeBounces = grenadeBounces;
  match.playersBuy = playersBuy;
  match.playersEconomies = playersEconomies;
  match.chatMessages = chatMessages;
  match.hostagePickedUp = hostagePickedUp;
  match.hostagePickupStart = hostagePickupStart;
  match.hostagePositions = hostagePositions;
  match.hostageRescued = hostageRescued;

  cache.set(`matches:${matchId}`, match);

  return res.send({...match, time: new Date().getTime() - start});
});

app.post('/api/import/file', upload.single('demo'), async (req: Request, res: Response) => {
  const start = new Date().getTime();
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded', code: 'no_file' });
  }

  const filePath = req.file.path.replace(/\\/g, '/');
  const newFilePath = filePath + '.dem';
  await fs.rename(filePath, newFilePath);
  
  const outputFileName = path.basename(newFilePath).replace('.dem', '.json');
  const outputPath = path.join('.', outputFileName);

  try {
    if (!existsSync(outputFileName)) {
      await analyzeDemo({
        demoPath: newFilePath,
        outputFolderPath: '.',
        format: ExportFormat.JSON,
        source: DemoSource.Valve,
        analyzePositions: true,
        minify: false,
        onStderr: console.error
      });
    }

    const data = await loadLargeJson(outputPath);
    
    // Default to random matchId if none exists (e.g. some Faceit demos)
    const matchId = data.matchId || crypto.randomBytes(8).readBigUInt64BE().toString();
    const checksum = data.checksum;

    const existing = await Database("SELECT * FROM matches WHERE checksum = ? LIMIT 1", [checksum]);
    if (existing.length) {
      return res.status(400).json({ error: 'Match already imported', code: 'match_exist' });
    }

    await importMatchFromFile({ matchId: matchId.toString(), sharecode: 'uploaded', type: data.type || 'competitive' }, data);
    
    res.send({ time: (new Date().getTime() - start), message: 'Match successfully imported', code: 'match_imported_success' });
  } catch(err) {
    console.error(err);
    res.status(500).send({ match: null, message: 'Problem with analyzing match', code: 'match_analyze_error' });
  }
});


app.get('/api/import/:sharecode', async (req: Request, res: Response) => {
  const start = new Date().getTime();
  if (!csgo) {
    return res.status(503).json({ error: 'CS:GO client is not initialized', code: 'csgo_not_initialized' });
  }

  const sharecode = req.params.sharecode;
  if (!sharecode) {
    return res.status(400).json({ error: 'Missing sharecode', code: 'missing_sharecode' });
  }

  let matchInfo;
  try {
    matchInfo = decodeMatchShareCode(sharecode);
  } catch(err) {
    return res.status(400).json({ error: 'Invalid sharecode', code: 'invalid_sharecode' });
  }

  // Check if match is already imported
  const data = await Database("SELECT * FROM matches WHERE shareCode = ? OR match_id = ? LIMIT 1", [sharecode, matchInfo.matchId]);
  if (data.length) {
    return res.status(400).json({ error: 'Match already imported', code: 'match_exist' });
  }

  // Todo: stáhnutí demo, analyzování zápasu, zapsání všech hodnot do databáze (pro budoucí lepší přístup a přehled)
  try {
    // robust match response promise handler
    const pendingMatchResponses = new Map<string, MatchRespFn>();
    csgo.on('matchList', (matches) => {
      (matches as any[]).forEach((match: any) => {
        const cb = pendingMatchResponses.get(match.matchid);
        if (cb) {
          pendingMatchResponses.delete(match.matchid);
          cb(match);
        }
      });
    });

    const requestGameQueue = new PQueue({ concurrency: 1 });

    const match = await requestGameQueue.add(async () => {
      const { matchId } = matchInfo;
      const matchPromise = promiseTimeout(
        new Promise<any>((resolve) => {
          pendingMatchResponses.set(matchId.toString(), resolve);
        }),
        { milliseconds: 30000, message: `Timeout fetching match ${sharecode}` }
      );
      csgo.requestGame(sharecode);
      return await matchPromise;
    });

    if (!match) return res.status(500).json({ error: 'Failed to retrieve match data' });

    // Convert demo download metadata
    const playerCount = match.roundstatsall?.[0]?.reservation?.account_ids?.filter((id: any) => id !== 0).length || 10;
    const isWingman = playerCount <= 4;
    const isPremier = !!match.roundstatsall?.[0]?.b_switched_teams;

    const matchType = isWingman ? 'wingman' : (isPremier ? 'premier' : 'competitive');

    const dlMatch: DownloadableMatch = {
      matchId: BigInt(match.matchid),
      url: match.roundstatsall[match.roundstatsall.length - 1].map as string | undefined,
      date: new Date((match.matchtime as number) * 1000),
      type: matchType,
    };
    
      // Stáhnout demo
    const downloadQueue = new PQueue({ concurrency: 1 });
    const { file } = await downloadQueue.add(() => downloadSaveDemo(dlMatch), { throwOnTimeout: true });

    if (!file) return null;

    const filePath = path.resolve(file).replace(/\\/g, '/');
    const outputFileName = path.basename(filePath).replace('.dem', '.json');
    const outputPath = path.join('.', outputFileName);

    try {
      if (!existsSync(outputFileName)) {
        await analyzeDemo({
          demoPath: filePath,
          outputFolderPath: '.',
          format: ExportFormat.JSON,
          source: DemoSource.Valve,
          analyzePositions: true,
          minify: false,
          onStderr: console.error
        });
      }

      const data = await loadLargeJson(outputPath);
      await importMatchFromFile({ matchId: matchInfo.matchId.toString(), sharecode, type: dlMatch.type! }, data)
      res.send({ time: (new Date().getTime() - start), message: 'Match successful imported', code: 'match_imported_success' });
    } catch(err) {
      console.error(err);
      res.send({ match: null, message: 'Problem with analyzing match', code: 'match_analyze_error' });
    }
  } catch (err) {
    console.error('❌ Chyba při stahování demo:', err);
    res.status(500).json({ error: 'Error while downloading demo', code: 'failed_download_demo' });
  }
});


app.get('*', (req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, '../../public/index.html'));
});

server.listen(3000, () => {
  console.log('[!] Express & WebSocket spuštěn na portu: 3000');
});

// Middleware ověřující přihlášení
export function ensureAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated()) return next();
  res.redirect('/');
}

export async function ensureAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) return res.status(401).json({ error: 'Not authenticated' });
  const steamId = (req.user as any).id;
  try {
    const user = await Database("SELECT ranks.rank_type FROM users LEFT JOIN ranks ON ranks.rank_id = users.rank_id WHERE steam_id = ? LIMIT 1", [steamId]);
    if (user.length && user[0].rank_type === 'admin') return next();
    res.status(403).json({ error: 'Forbidden' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
}
