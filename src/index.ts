
import SteamUser from 'steam-user';
import { getStoreValue, setStoreValue } from './csgo/store';
import PQueue from 'p-queue';
import { Database, db } from './database';
import GlobalOffensive from 'globaloffensive';
import { decodeMatchShareCode } from 'csgo-sharecode';
import { DownloadableMatch, MatchRespFn } from './csgo/types';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import express, { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import passport from 'passport';
import cors from 'cors';
import { Strategy as SteamStrategy } from 'passport-steam';
import promiseTimeout from 'p-timeout';
import NodeCache from 'node-cache';
import fetch from 'node-fetch';
import path from 'path';
import dotenv from 'dotenv';
import { downloadSaveDemo } from './csgo/download';
import { analyzeDemo, DemoSource, ExportFormat } from '@akiver/cs-demo-analyzer';
import pTimeout from 'p-timeout';
import * as mainFS from 'fs';
import { parser } from 'stream-json';
import { chain } from 'stream-chain';
import { streamValues } from 'stream-json/streamers/StreamValues';
import { parseTeam } from './convertors/parse_team';
import { parsePlayer } from './convertors/parse_player';
import { Match } from './types/match';
import { parseKill } from './convertors/parse_kill';
import { parseShot } from './convertors/parse_shot';
import { parseRound } from './convertors/parse_round';
import { parseClutch } from './convertors/parse_clutch';
import { parseBombplant } from './convertors/parse_bomb_plant';
import * as z from "zod";
import { PlayerStats } from '../dashboard/src/app/dashboard/home/types';
dotenv.config();

const BATCH_SIZE = 1000;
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
    matches.forEach((match: GlobalOffensive.Match) => {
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

client.on('user', (steamID, user) => {
  // console.log(user);
  if (user.persona_state != null && [0,1].includes(user.persona_state)) {
    if (user.gameid !== '0') user.persona_state = 2;
    Database(
      "UPDATE users SET state = ? WHERE steam_id = ? LIMIT 1",
      [user.persona_state, steamID.getSteamID64()]
    )
  }
  // console.log(`Nové info o uživateli ${steamID.getSteamID64()}:`, user);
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


const steamAPI = process.env.STEAM_API || '';

passport.serializeUser((user: Express.User, done) => {
  done(null, user);
});

passport.deserializeUser((obj: Express.User, done) => {
  done(null, obj);
});

passport.use(new SteamStrategy(
  {
    returnURL: 'http://localhost:3000/auth/steam/return',
    realm: 'http://localhost:3000/',
    apiKey: steamAPI
  },
  (identifier: string, profile: any, done) => {
    process.nextTick(async() => {
      const user = await Database("SELECT user_id FROM users WHERE steam_id = ? LIMIT 1", [profile.id]);
      console.log(user);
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
let csgo: GlobalOffensive;
const cache = new NodeCache({ stdTTL: 600 }); // TTL 600 sekund (10 minut)

// Express konfigurace
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(cors({ origin: ['http://localhost:4200'], credentials: true }));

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

app.get('/', (req: Request, res: Response) => {
  res.send({ user: req.user ?? null });
});

app.get('/account', ensureAuthenticated, async(req: Request, res: Response) => {
  const user = await Database("SELECT * FROM users WHERE steam_id = ? LIMIT 1", [(req.user as any).id]);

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
    premiumType: user[0].premium_type ?? null,
    premiumUntil: user[0].premium_until ?? null
  }

  res.send({
    app,
    user: userData
  });
});

app.get('/logout', (req: Request, res: Response) => {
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
      `https://api.steampowered.com/ISteamUserStats/GetUserStatsForGame/v0002/?appid=730&key=${steamAPI}&steamid=${steamid}`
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
    res.redirect('http://localhost:4200/dashboard');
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

    await csgo.requestPlayersProfile(steamId, (profile: GlobalOffensive.Profile) => {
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
      matches.forEach((match) => {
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

    // Convert demo download metadata
    const dlMatches: DownloadableMatch[] = resolvedMatches.map((match) => {
      const playerCount = match.roundstatsall[0]?.reservation.account_ids.filter((id) => id !== 0).length;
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
          let data: any = JSON.parse(await fs.readFile(outputPath, {encoding: 'utf-8'}));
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
              let data: any = JSON.parse(await fs.readFile(outputPath, {encoding: 'utf-8'}));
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

app.get('/api/roundData/:matchId', async(req: Request, res: Response) => {
  const start = new Date().getTime();
  const matchId = req.params.matchId;
  if (!matchId) {
    return res.status(400).json({ error: 'Missing match id', code: 'missing_match_id' });
  }

  const round = req.query.round;
  if (!round) {
    return res.status(400).json({ error: 'Missing round number', code: 'missing_round' });
  }

  if (isNaN(parseInt(round.toString()))) {
    return res.status(400).json({ error: 'Invalid round number', code: 'invalid_round' });
  }

  const matchDB = await Database("SELECT * FROM `steam_bot`.`matches` WHERE `match_id` = ? LIMIT 1", [matchId]);
  if (!matchDB.length) return res.status(400).json({ error: 'Match not found', code: 'match_not_found' });

  const match: Match = matchDB[0];

  const [kills, shots, rounds, clutches, bombsPlanted, playerTakenDamage, playerPositions] = await Promise.all([
    Database(
      "SELECT * FROM `match_kills` WHERE `match_kills`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT * FROM `match_shots` WHERE `match_shots`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT * FROM `match_rounds` WHERE `match_rounds`.`match_id` = ? AND number = ? LIMIT 1",
      [matchId, round]
    ),
    Database(
      "SELECT * FROM `match_clutches` WHERE `match_clutches`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT * FROM `match_bombs_planted` WHERE `match_bombs_planted`.`match_id` = ?",
      [matchId]
    ),
    Database(
      "SELECT DISTINCT victimSteamId AS steam_id, SUM(healthDamage) AS damage FROM match_damages WHERE match_id = ? GROUP BY victimSteamId",
      [matchId]
    ),
    Database(
      "SELECT * FROM match_players_positions WHERE match_id = ? AND roundNumber = ?",
      [matchId, round]
    )
  ]);

  let teams: any[] = [];
  ['A', 'B'].forEach((team) => teams.push({
    name: rounds[0][`team${team}Name`],
    score: rounds[0][`team${team}Score`],
    side: rounds[0][`team${team}Side`],
    equipValue: rounds[0][`team${team}EquipmentValue`],
    moneySpent: rounds[0][`team${team}MoneySpent`],
    moneyStart: rounds[0][`team${team}StartMoney`],
    economyType: rounds[0][`team${team}EconomyType`],
    isWinner: rounds[0].winnerSide == rounds[0][`team${team}Side`]
  }))

  let players: any = [];

  let pp: any = {};
  playerPositions.forEach((_: any) => {
    if (_.tick - rounds[0].freezeTimeEndTick < 0 || !_.isAlive) return;

    if (!pp[_.steamId]) {
      // pp[_.steamId] = {};
      pp[_.steamId] = [];
      players.push({
        steamId: _.steamId,
        side: _.side
      })
    }

    let inv: any[] = [];

    function safePush(jsonStr: any) {
        try {
            const parsed = JSON.parse(jsonStr);
            if (Array.isArray(parsed)) {
                inv.push(...parsed);
            }
        } catch (e) {
            console.warn("Invalid JSON or not an array:", jsonStr);
        }
    }

    safePush(_.equipments);
    safePush(_.grenades);
    safePush(_.pistols);
    safePush(_.smgs);
    safePush(_.rifles);
    safePush(_.heavy);

    const data = {
      hp: _.health,
      armor: _.armor,
      X: (_.x),
      Y: (_.y),
      Z: (_.z),
      yaw: (_.yaw),
      flashDuration: _.flashDurationRemaining,
      money: _.money,
      hasHelmet: _.hasHelmet,
      hasBomb: _.hasBomb,
      hasDefuseKit: _.hasDefuseKit,
      isBlind: _.flashDurationRemaining > 0,
      isDucking: _.isDucking,
      isDefusing: _.isDefusing,
      isPlanting: _.isPlanting,
      activeWeaponName: _.activeWeaponName,
      inventory: inv
    };


    pp[_.steamId][_.tick - rounds[0].freezeTimeEndTick] = data;
  })

  res.json({
    round: parseInt(round.toString()),
    FreezetimeEndTick: rounds[0].freezeTimeEndTick,
    endTick: rounds[0].endTick,
    endTimeTick: rounds[0].endOfficiallyTick,
    endReason: rounds[0].endReason,
    teams,
    players,
    playerPositions: pp
  });

})

app.get('/api/match/:matchId', async (req: Request, res: Response) => {
  const start = new Date().getTime();
  const matchId = req.params.matchId;
  if (!matchId) {
    return res.status(400).json({ error: 'Missing match id', code: 'missing_match_id' });
  }

  if (cache.has(`matches:${matchId}`)) {
    return res.json({...cache.get(`matches:${matchId}`), time: new Date().getTime() - start})
  }

  const matchDB = await Database("SELECT * FROM `steam_bot`.`matches` WHERE `match_id` = ? LIMIT 1", [matchId]);
  if (!matchDB.length) return res.status(400).json({ error: 'Match not found', code: 'match_not_found' });

  const match: Match = matchDB[0];

  const [teams, players, kills, shots, rounds, clutches, bombsPlanted, playerTakenDamage, playerPositions] = await Promise.all([
    Database(
      "SELECT m_team_id, name, letter, score, scoreFirstHalf, scoreSecondHalf, currentSide FROM `steam_bot`.`match_teams` WHERE match_teams.m_team_id IN (?,?)",
      [match.teamA, match.teamB]
    ),
    Database(
      "SELECT * FROM `steam_bot`.`match_players` WHERE `match_players`.`match_id` = ?",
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
    Database(
      "SELECT DISTINCT victimSteamId AS steam_id, SUM(healthDamage) AS damage FROM match_damages WHERE match_id = ? GROUP BY victimSteamId",
      [matchId]
    ),
    Database(
      "SELECT * FROM match_players_positions WHERE match_id = ? AND roundNumber = 1",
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

  playerTakenDamage.forEach((ptd: any) => {
    match.players[ptd.steam_id].averageTakenDamagePerRound = ptd.damage / rounds.length;
  });

  match.kills = kills.map((k: any) => parseKill(k));          // Kills
  match.shots = shots.map((s: any) => parseShot(s));          // Shots
  match.rounds = rounds.map((r: any) => parseRound(r));       // Rounds
  match.clutches = clutches.map((c: any) => parseClutch(c));  // Clutches
  match.bombsPlanted = bombsPlanted.map((b: any) => parseBombplant(b)); // Bombs planted
  match.playerPositions = playerPositions;


  cache.set(`matches:${matchId}`, match);

  return res.send({...match, time: new Date().getTime() - start});
});

async function loadLargeJson(filePath: string): Promise<Record<string, any>> {
  return new Promise(async(resolve, reject) => {
    const stats = ((await fs.stat(filePath)).size) / (1024*1024);
    if (stats <= 500) {
      const content = await fs.readFile(filePath, 'utf-8');
      resolve(JSON.parse(content));
      return;
    }

    let data: any = {};

    const pipeline = chain([
      mainFS.createReadStream(filePath, { encoding: 'utf-8' }),
      parser({ jsonStreaming: true }),
      streamValues(),
    ]);

    pipeline.on('data', ({ key, value }) => {
      delete value.chickenPositions;
      data = value;
    });

    pipeline.on('end', () => {
      resolve(data); // Vracíme až po dokončení
    });

    pipeline.on('error', (err) => {
      reject(err);
    });
  });
}

async function loadUsers(userIds: string[]): Promise<any[]> {
  if (userIds.length === 0) return [];

  // 1. Načti uživatele z DB
  const placeholders = userIds.map(() => '?').join(',');
  const users: any[] = await Database(
    `SELECT steam_id, username, avatar, steam_url, last_updated FROM users WHERE steam_id IN (${placeholders})`,
    userIds
  );

  const now = Date.now();

  // 2. Indexuj nalezené uživatele
  const userMap = new Map(users.map(u => [u.steam_id, u]));

  // 3. Najdi ID, která chybí nebo mají expirované info
  const missingOrOutdated = userIds.filter(id => {
    const u = userMap.get(id);
    return !u || (now - new Date(u.last_updated).getTime() > 24 * 60 * 60 * 1000);
  });
  


  if (missingOrOutdated.length > 0) {
    const apiUrl = `http://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${steamAPI}&steamids=${missingOrOutdated.join(',')}`;
    const response: any = await fetch(apiUrl);
    const data = await response.json();

    const players = data.response.players ?? [];

    for (const player of players) {
      const steam_id = player.steamid;
      const user = {
        steam_id,
        username: player.personaname,
        avatar: player.avatarhash,
        steam_url: player.profileurl,
        last_updated: new Date()
      };

      await Database(`
        INSERT INTO users (steam_id, username, avatar, steam_url, last_updated)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          username = VALUES(username),
          avatar = VALUES(avatar),
          steam_url = VALUES(steam_url),
          last_updated = VALUES(last_updated)
      `, [user.steam_id, user.username, user.avatar, user.steam_url, user.last_updated]);

      userMap.set(user.steam_id, user);
    }
  }

  // 4. Vrať výsledky v pořadí `userIds`
  return userIds.map(id => userMap.get(id));
}

async function importMatchFromFile(match: { matchId: string, type: string, sharecode: string }, file: string): Promise<void> {
  let data: any
  try {
    data = await loadLargeJson(file);
    // console.log(data.players);
  } catch(err) {
    console.error('Failed load match from file: ', file);
    return;
  }

  console.log('Importing match to database');
  try {
    // Generate teams
    const teamsDB = await Database("INSERT INTO match_teams (name, letter, score, scoreFirstHalf, scoreSecondHalf, currentSide) VALUES (?,?,?,?,?,?), (?,?,?,?,?,?)",
      [
        data.teamA.name, data.teamA.letter, data.teamA.score, data.teamA.scoreFirstHalf, data.teamA.scoreSecondHalf, data.teamA.currentSide,
        data.teamB.name, data.teamB.letter, data.teamB.score, data.teamB.scoreFirstHalf, data.teamB.scoreSecondHalf, data.teamB.currentSide
      ]
    );

    // Generate match info
    const winner = data.winner?.letter === 'A' ? teamsDB.insertId : data.winner?.letter === 'B' ? teamsDB.insertId + 1 : null;

    const matchDB = await Database(
      "INSERT INTO matches (match_id, checksum, game, demoName, source, type, matchType, mapName, shareCode, tickCount, tickrate, framerate, date, duration, serverName, clientName, networkProtocol, buildNumber, gameType, gameMode, isRanked, maxRounds, overtimeCount, hasVacLiveBan, winner, teamA, teamB, gameModeStr) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [match.matchId, data.checksum, data.game, data.demoFileName, data.source, data.type, match.type, data.mapName, match.sharecode, data.tickCount, data.tickrate, data.framerate, new Date(data.date), data.duration / 1_000_000_000, data.serverName, data.clientName, data.networkProtocol, data.buildNumber, data.gameType, data.gameMode, data.isRanked, data.maxRounds, data.overtimeCount, data.hasVacLiveBan, winner, teamsDB.insertId, teamsDB.insertId + 1, data.gameModeStr]
    );

    let queries: Promise<any>[] = [];

    // Add match players
    let values: any[] = [];

    let playerIds: any = {0:0}; // 0:0 is important for null (for example. assister)

    Object.entries(data.players).forEach(([steamid, player]: any) => {
      playerIds[player.steamId] = steamid;
      values.push([
        match.matchId,
        steamid,
        player.userId,
        player.name,
        player.score,
        player.team.letter === "A" ? teamsDB.insertId : teamsDB.insertId + 1,
        player.mvpCount,
        player.rankType,
        player.rank,
        player.oldRank,
        player.winCount,
        player.crosshairShareCode,
        player.color,
        player.inspectWeaponCount,
        player.killCount,
        player.deathCount,
        player.assistCount,
        player.killDeathRatio,
        player.kast,
        player.bombDefusedCount,
        player.bombPlantedCount,
        player.healthDamage,
        player.armorDamage,
        player.utilityDamage,
        player.headshotCount,
        player.headshotPercent,
        player.oneVsOneCount,
        player.oneVsOneWonCount,
        player.oneVsOneLostCount,
        player.oneVsTwoCount,
        player.oneVsTwoWonCount,
        player.oneVsTwoLostCount,
        player.oneVsThreeCount,
        player.oneVsThreeWonCount,
        player.oneVsThreeLostCount,
        player.oneVsFourCount,
        player.oneVsFourWonCount,
        player.oneVsFourLostCount,
        player.oneVsFiveCount,
        player.oneVsFiveWonCount,
        player.oneVsFiveLostCount,
        player.hostageRescuedCount,
        player.averageKillPerRound,
        player.averageDeathPerRound,
        player.averageDamagePerRound,
        player.utilityDamagePerRound,
        player.firstKillCount,
        player.firstDeathCount,
        player.firstTradeDeathCount,
        player.tradeDeathCount,
        player.tradeKillCount,
        player.firstTradeKillCount,
        player.oneKillCount,
        player.twoKillCount,
        player.threeKillCount,
        player.fourKillCount,
        player.fiveKillCount,
        player.hltvRating,
        player.hltvRating2
      ]);
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_players (match_id, steam_id, user_id, name, score, team, mvpCount, rankType, rank, oldRank, winCount, crosshairShareCode, color, inspectWeaponCount, killCount, deathCount, assistCount, killDeathRatio, kast, bombDefusedCount, bombPlantedCount, healthDamage, armorDamage, utilityDamage, headshotCount, headshotPercent, oneVsOneCount, oneVsOneWonCount, oneVsOneLostCount, oneVsTwoCount, oneVsTwoWonCount, oneVsTwoLostCount, oneVsThreeCount, oneVsThreeWonCount, oneVsThreeLostCount, oneVsFourCount, oneVsFourWonCount, oneVsFourLostCount, oneVsFiveCount, oneVsFiveWonCount, oneVsFiveLostCount, hostageRescuedCount, averageKillPerRound, averageDeathPerRound, averageDamagePerRound, utilityDamagePerRound, firstKillCount, firstDeathCount, firstTradeDeathCount, tradeDeathCount, tradeKillCount, firstTradeKillCount, oneKillCount, twoKillCount, threeKillCount, fourKillCount, fiveKillCount, hltvRating, hltvRating2) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add kills
    values = [];
    Object.values(data.kills).forEach((kill: any) => {
      values.push([
        match.matchId,
        kill.frame,
        kill.tick,
        kill.roundNumber,
        kill.weaponType,
        kill.weaponName,
        kill.killerName, 
        playerIds[kill.killerSteamId], 
        kill.killerSide,
        kill.killerTeamName,
        kill.killerX,
        kill.killerY, 
        kill.killerZ, 
        kill.is_killer_airborne, 
        kill.is_killer_blinded, 
        kill.isKillerControllingBot, 
        kill.victimName, 
        playerIds[kill.victimSteamId], 
        kill.victimSide, 
        kill.victimTeamName, 
        kill.victimX,
        kill.victimY, 
        kill.victimZ, 
        kill.is_victim_airborne, 
        kill.is_victim_blinded, 
        kill.isVictimControllingBot, 
        kill.isVictimInspectingWeapon, 
        kill.assisterName, 
        playerIds[kill.assisterSteamId], 
        kill.assisterSide, 
        kill.assisterTeamName, 
        kill.assisterX, 
        kill.assisterY, 
        kill.assisterZ, 
        kill.isAssisterControllingBot, 
        kill.isHeadshot, 
        kill.penetratedObjects, 
        kill.isAssistedFlash, 
        kill.isThroughSmoke, 
        kill.isNoScope, 
        kill.isTradeKill, 
        kill.isTradeDeath, 
        kill.distance
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_kills (match_id, frame, tick, roundNumber, weaponType, weaponName, killerName, killerSteamId, killerSide, killerTeamName, killerX, killerY, killerZ, is_killer_airborne, is_killer_blinded, isKillerControllingBot, victimName, victimSteamId, victimSide, victimTeamName, victimX, victimY, victimZ, is_victim_airborne, is_victim_blinded, isVictimControllingBot, isVictimInspectingWeapon, assisterName, assisterSteamId, assisterSide, assisterTeamName, assisterX, assisterY, assisterZ, isAssisterControllingBot, isHeadshot, penetratedObjects, isAssistedFlash, isThroughSmoke, isNoScope, isTradeKill, isTradeDeath, distance) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add shots
    values = [];
    Object.values(data.shots).forEach((s: any) => {
      values.push([
        match.matchId,
        s.frame, 
        s.tick, 
        s.roundNumber, 
        s.weaponName, 
        s.weaponId, 
        s.projectileId, 
        s.x, 
        s.y, 
        s.z, 
        s.playerName, 
        playerIds[s.playerSteamId], 
        s.playerTeamName, 
        s.playerSide, 
        s.isPlayerControllingBot, 
        s.playerVelocityX, 
        s.playerVelocityY, 
        s.playerVelocityZ, 
        s.yaw, 
        s.pitch, 
        s.recoilIndex, 
        s.aimPunchAngleX, 
        s.aimPunchAngleY, 
        s.viewPunchAngleX, 
        s.viewPunchAngleY
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_shots (match_id, frame, tick, roundNumber, weaponName, weaponId, projectileId, x, y, z, playerName, playerSteamId, playerTeamName, playerSide, isPlayerControllingBot, playerVelocityX, playerVelocityY, playerVelocityZ, yaw, pitch, recoilIndex, aimPunchAngleX, aimPunchAngleY, viewPunchAngleX, viewPunchAngleY) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add rounds
    values = [];
    Object.values(data.rounds).forEach((r: any) => {
      values.push([
        match.matchId, 
        r.number, 
        r.startTick, 
        r.startFrame, 
        r.freezeTimeEndTick, 
        r.freezeTimeEndFrame, 
        r.endTick, 
        r.endFrame, 
        r.endOfficiallyTick, 
        r.endOfficiallyFrame, 
        r.overtimeNumber, 
        r.teamAName, 
        r.teamBName, 
        r.teamAScore, 
        r.teamBScore, 
        r.teamASide, 
        r.teamBSide, 
        r.teamAEquipmentValue, 
        r.teamBEquipmentValue, 
        r.teamAMoneySpent, 
        r.teamBmoneySpent, 
        r.teamAEconomyType, 
        r.teamBEconomyType, 
        r.duration, 
        r.endReason, 
        r.winnerName, 
        r.winnerSide, 
        r.teamAStartMoney, 
        r.teamBStartMoney
      ]);
    });
    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_rounds (match_id, number, startTick, startFrame, freezeTimeEndTick, freezeTimeEndFrame, endTick, endFrame, endOfficiallyTick, endOfficiallyFrame, overtimeNumber, teamAName, teamBName, teamAScore, teamBScore, teamASide, teamBSide, teamAEquipmentValue, teamBEquipmentValue, teamAMoneySpent, teamBMoneySpent, teamAEconomyType, teamBEconomyType, duration, endReason, winnerName, winnerSide, teamAStartMoney, teamBStartMoney) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add clutches
    values = [];
    Object.values(data.clutches).forEach((c: any) => {
      values.push([
        match.matchId, 
        c.frame, 
        c.tick, 
        c.roundNumber, 
        c.opponentCount, 
        c.side, 
        c.hasWon, 
        playerIds[c.clutcherSteamId], 
        c.clutcherName, 
        c.clutcherSurvived, 
        c.clutcherKillCount
      ]);
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_clutches (match_id, frame, tick, roundNumber, opponentCount, side, hasWon, clutcherSteamId, clutcherName, clutcherSurvived, clutcherKillCount) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add bombs planted
    values = []
    Object.values(data.bombsPlanted).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame, 
        b.tick, 
        b.roundNumber, 
        b.site, 
        playerIds[b.planterSteamId], 
        b.planterName, 
        b.isPlayerControllingBot, 
        b.x, 
        b.y, 
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_bombs_planted (match_id, frame, tick, roundNumber, site, planterSteamId, planterName, isPlayerControllingBot, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add bombs defused
    values = []
    Object.values(data.bombsDefused).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.site,
        playerIds[b.defuserSteamId],
        b.defuserName,
        b.isPlayerControllingBot,
        b.x,
        b.y,
        b.z,
        b.counterTerroristAliveCount,
        b.terroristAliveCount
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_bombs_defused (match_id, frame, tick, roundNumber, site, defuserSteamId, defuserName, isPlayerControllingBot, x, y, z, counterTerroristAliveCount, terroristAliveCount) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add bombs exploded 
    values = []
    Object.values(data.bombsExploded).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.site,
        playerIds[b.defuserSteamId],
        b.defuserName,
        b.isPlayerControllingBot,
        b.x,
        b.y,
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_bombs_exploded (match_id, frame, tick, roundNumber, site, defuserSteamId, defuserName, isPlayerControllingBot, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add bombs plant start 
    values = []
    Object.values(data.bombsPlantStart).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.site,
        playerIds[b.defuserSteamId],
        b.defuserName,
        b.isPlayerControllingBot,
        b.x,
        b.y,
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_bombs_plant_start (match_id, frame, tick, roundNumber, site, defuserSteamId, defuserName, isPlayerControllingBot, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }


    // Add bombs defuse start 
    values = []
    Object.values(data.bombsDefuseStart).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        playerIds[b.defuserSteamId],
        b.defuserName,
        b.isPlayerControllingBot,
        b.x,
        b.y,
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_bombs_defuse_start (match_id, frame, tick, roundNumber, defuserSteamId, defuserName, isPlayerControllingBot, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }


    // Add players flashed 
    values = []
    Object.values(data.playersFlashed).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.duration,
        playerIds[b.flashedSteamId],
        b.flashedName,
        b.flashedSide,
        b.isFlashedControllingBot,
        playerIds[b.flasherSteamId],
        b.flasherName,
        b.flasherSide,
        b.isFlasherControllingBot
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_players_flashed (match_id, frame, tick, roundNumber, duration, flashedSteamId, flashedName, flashedSide, isFlashedControllingBot, flasherSteamId, flasherName, flasherSide, isFlasherControllingBot) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add grenade positions 
    values = []
    Object.values(data.grenadePositions).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.grenadeId,
        b.projectileId,
        b.x,
        b.y,
        b.z,
        playerIds[b.throwerSteamId],
        b.throwerName,
        b.throwerSide,
        b.throwerTeamName,
        b.throwerVelocityX,
        b.throwerVelocityY,
        b.throwerVelocityZ,
        b.throwerPitch,
        b.throwerYaw,
        b.grenadeName
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_grenade_positions (match_id, frame, tick, roundNumber, grenadeId, projectileId, x, y, z, throwerSteamId, throwerName, throwerSide, throwerTeamName, throwerVelocityX, throwerVelocityY, throwerVelocityZ, throwerPitch, throwerYaw, grenadeName) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add inferno positions 
    values = []
    Object.values(data.infernoPositions).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        playerIds[b.throwerSteamId],
        b.throwerName,
        b.uniqueId,
        b.x,
        b.y,
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_inferno_positions (match_id, frame, tick, roundNumber, throwerSteamId, throwerName, uniqueId, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add hostage PickUp Start	 
    values = []
    Object.values(data.hostagePickUpStart).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        playerIds[b.playerSteamId],
        b.isPlayerControllingBot,
        b.hostageEntityId,
        b.x,
        b.y,
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_hostage_pickup_start (match_id, frame, tick, roundNumber, playerSteamId, isPlayerControllingBot, hostageEntityId, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add hostage Picked up	 
    values = []
    Object.values(data.hostagePickedUp).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        playerIds[b.playerSteamId],
        b.isPlayerControllingBot,
        b.hostageEntityId,
        b.x,
        b.y,
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_hostage_pickedup (match_id, frame, tick, roundNumber, playerSteamId, isPlayerControllingBot, hostageEntityId, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add hostageRescued
    values = []
    Object.values(data.hostageRescued).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        playerIds[b.playerSteamId],
        b.isPlayerControllingBot,
        b.hostageEntityId,
        b.x,
        b.y,
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_hostage_rescued (match_id, frame, tick, roundNumber, playerSteamId, isPlayerControllingBot, hostageEntityId, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add hostagePositions	
    values = []
    Object.values(data.hostagePositions).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.x,
        b.y,
        b.z,
        b.state
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_hostage_positions (match_id, frame, tick, roundNumber, x, y, z, state) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add smokesStart
    values = []
    Object.values(data.smokesStart).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.grenadeId,
        b.projectileId,
        b.x,
        b.y,
        b.z,
        playerIds[b.throwerSteamId],
        b.throwerName,
        b.throwerSide,
        b.throwerTeamName,
        b.throwerVelocityX,
        b.throwerVelocityY,
        b.throwerVelocityZ,
        b.throwerPitch,
        b.throwerYaw
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_smokes_start (match_id, frame, tick, roundNumber, grenadeId, projectileId, x, y, z, throwerSteamId, throwerName, throwerSide, throwerTeamName, throwerVelocityX, throwerVelocityY, throwerVelocityZ, throwerPitch, throwerYaw) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add decoysStart	
    values = []
    Object.values(data.decoysStart).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.grenadeId,
        b.projectileId,
        b.x,
        b.y,
        b.z,
        playerIds[b.throwerSteamId],
        b.throwerName,
        b.throwerSide,
        b.throwerTeamName,
        b.throwerVelocityX,
        b.throwerVelocityY,
        b.throwerVelocityZ,
        b.throwerPitch,
        b.throwerYaw
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_decoys_start (match_id, frame, tick, roundNumber, grenadeId, projectileId, x, y, z, throwerSteamId, throwerName, throwerSide, throwerTeamName, throwerVelocityX, throwerVelocityY, throwerVelocityZ, throwerPitch, throwerYaw) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add heGrenadesExplode
    values = []
    Object.values(data.heGrenadesExplode).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.grenadeId,
        b.projectileId,
        b.x,
        b.y,
        b.z,
        playerIds[b.throwerSteamId],
        b.throwerName,
        b.throwerSide,
        b.throwerTeamName,
        b.throwerVelocityX,
        b.throwerVelocityY,
        b.throwerVelocityZ,
        b.throwerPitch,
        b.throwerYaw
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_he_grenades_explode (match_id, frame, tick, roundNumber, grenadeId, projectileId, x, y, z, throwerSteamId, throwerName, throwerSide, throwerTeamName, throwerVelocityX, throwerVelocityY, throwerVelocityZ, throwerPitch, throwerYaw) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add flashbangsExplode
    values = []
    Object.values(data.flashbangsExplode).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.grenadeId,
        b.projectileId,
        b.x,
        b.y,
        b.z,
        playerIds[b.throwerSteamId],
        b.throwerName,
        b.throwerSide,
        b.throwerTeamName,
        b.throwerVelocityX,
        b.throwerVelocityY,
        b.throwerVelocityZ,
        b.throwerPitch,
        b.throwerYaw
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_flashbangs_explode (match_id, frame, tick, roundNumber, grenadeId, projectileId, x, y, z, throwerSteamId, throwerName, throwerSide, throwerTeamName, throwerVelocityX, throwerVelocityY, throwerVelocityZ, throwerPitch, throwerYaw) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add grenadeBounces
    values = []
    Object.values(data.grenadeBounces).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.grenadeId,
        b.projectileId,
        b.grenadeName,
        b.x,
        b.y,
        b.z,
        playerIds[b.throwerSteamId],
        b.throwerName,
        b.throwerSide,
        b.throwerTeamName,
        b.throwerVelocityX,
        b.throwerVelocityY,
        b.throwerVelocityZ,
        b.throwerPitch,
        b.throwerYaw
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_grenade_bounces (match_id, frame, tick, roundNumber, grenadeId, projectileId, grenadeName, x, y, z, throwerSteamId, throwerName, throwerSide, throwerTeamName, throwerVelocityX, throwerVelocityY, throwerVelocityZ, throwerPitch, throwerYaw) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add grenadeProjectilesDestroy	
    values = []
    Object.values(data.grenadeProjectilesDestroy).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.grenadeId,
        b.projectileId,
        b.grenadeName,
        b.x,
        b.y,
        b.z,
        playerIds[b.throwerSteamId],
        b.throwerName,
        b.throwerSide,
        b.throwerTeamName,
        b.throwerVelocityX,
        b.throwerVelocityY,
        b.throwerVelocityZ,
        b.throwerPitch,
        b.throwerYaw
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_grenade_projectiles_destroy (match_id, frame, tick, roundNumber, grenadeId, projectileId, grenadeName, x, y, z, throwerSteamId, throwerName, throwerSide, throwerTeamName, throwerVelocityX, throwerVelocityY, throwerVelocityZ, throwerPitch, throwerYaw) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add chicken positions
    values = []
    Object.values(data.chickenPositions).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.x,
        b.y,
        b.z
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT IGNORE INTO match_chicken_positions (match_id, frame, tick, roundNumber, x, y, z) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add chickenDeaths
    values = []
    Object.values(data.chickenDeaths).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        playerIds[b.killerSteamId],
        b.weaponName
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_chicken_deaths (match_id, frame, tick, roundNumber, killerSteamId, weaponName) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add damages
    values = []
    Object.values(data.damages).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.healthDamage,
        b.armorDamage,
        playerIds[b.attackerSteamId],
        b.attackerSide,
        b.attackerTeamName,
        b.isAttackerControllingBot,
        b.victimHealth,
        b.victimNewHealth,
        b.victimArmor,
        b.victimNewArmor,
        playerIds[b.victimSteamId],
        b.victimSide,
        b.victimTeamName,
        b.isVictimControllingBot,
        b.hitgroup,
        b.weaponName,
        b.weaponType,
        b.weaponUniqueId
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_damages (match_id, frame, tick, roundNumber, healthDamage, armorDamage, attackerSteamId, attackerSide, attackerTeamName, isAttackerControllingBot, victimHealth, victimNewHealth, victimArmor, victimNewArmor, victimSteamId, victimSide, victimTeamName, isVictimControllingBot, hitgroup, weaponName, weaponType, weaponUniqueId) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add playerPositions
    values = []
    Object.values(data.playerPositions).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.isAlive,
        b.name,
        playerIds[b.steamId],
        b.x,
        b.y,
        b.z,
        b.yaw,
        b.flashDurationRemaining,
        b.side,
        b.money,
        b.health,
        b.armor,
        b.hasHelmet,
        b.hasBomb,
        b.hasDefuseKit,
        b.isDucking,
        b.isAirborne,
        b.isScoping,
        b.isDefusing,
        b.isPlanting,
        b.isGrabbingHostage,
        b.activeWeaponName,
        JSON.stringify(b.equipments),
        JSON.stringify(b.grenades),
        JSON.stringify(b.pistols),
        JSON.stringify(b.smgs),
        JSON.stringify(b.rifles),
        JSON.stringify(b.heavy)
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_players_positions (match_id, frame, tick, roundNumber, isAlive, name, steamId, x, y, z, yaw, flashDurationRemaining, side, money, health, armor, hasHelmet, hasBomb, hasDefuseKit, isDucking, isAirborne, isScoping, isDefusing, isPlanting, isGrabbingHostage, activeWeaponName, equipments, grenades, pistols, smgs, rifles, heavy) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add playersBuy
    values = []
    Object.values(data.playersBuy).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        playerIds[b.playerSteamId],
        b.playerSide,
        b.playerName,
        b.weaponName,
        b.weaponUniqueId,
        b.hasRefunded
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_players_buy (match_id, frame, tick, roundNumber, playerSteamId, playerSide, playerName, weaponName, weaponUniqueId, hasRefunded) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add playerEconomies
    values = []
    Object.values(data.playerEconomies).forEach((b: any) => {
      values.push([
        match.matchId,
        b.roundNumber,
        b.name,
        playerIds[b.steamId],
        b.startMoney,
        b.moneySpent,
        b.equipmentValue,
        b.type,
        b.playerSide
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_players_economies (match_id, roundNumber, name, steamId, startMoney, moneySpent, equipmentValue, type, playerSide) VALUES ${placeholders}`,
        flatValues
      ));
    }

    // Add chatMessages
    values = []
    Object.values(data.chatMessages).forEach((b: any) => {
      values.push([
        match.matchId,
        b.frame,
        b.tick,
        b.roundNumber,
        b.message,
        playerIds[b.senderSteamId],
        b.senderName,
        b.senderSide,
        b.isSenderAlive
      ])
    });

    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const batch = values.slice(i, i + BATCH_SIZE);
      const placeholders = batch.map(() => `(${Array(batch[0].length).fill('?').join(',')})`).join(',');
      const flatValues = batch.flat();
      queries.push(Database(
        `INSERT INTO match_chat_messages (match_id, frame, tick, roundNumber, message, senderSteamId, senderName, senderSide, isSenderAlive) VALUES ${placeholders}`,
        flatValues
      ));
    }
    // Execute all queries in parallel
    await Promise.all(queries);
    values = [];
    queries = [];
    data = undefined;
    playerIds = {};
  } catch(err) {
    console.error('Failed import match to database');
  }
}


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
      matches.forEach((match) => {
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
        new Promise<GlobalOffensive.Match>((resolve) => {
          pendingMatchResponses.set(matchId.toString(), resolve);
        }),
        { milliseconds: 30000, message: `Timeout fetching match ${sharecode}` }
      );
      csgo.requestGame(sharecode);
      return await matchPromise;
    });

    if (!match) return res.status(500).json({ error: 'Failed to retrieve match data' });

    // Convert demo download metadata
    const playerCount = match.roundstatsall?.[0]?.reservation?.account_ids?.filter((id) => id !== 0).length || 10;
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

      await importMatchFromFile({ matchId: matchInfo.matchId.toString(), sharecode, type: dlMatch.type! }, outputPath)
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


app.listen(3000, () => {
  console.log('[!] Express spuštěn na portu: 3000');
});

// Middleware ověřující přihlášení
function ensureAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated()) return next();
  res.redirect('/');
}
