import express, { Request, Response } from 'express';
import { Database } from '../database';
import { Match } from '../types/match';
const router = express.Router()

// define the home page route
router.get('/roundData/:matchId', async(req: Request, res: Response) => {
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

  const [
    kills, shots, rounds, clutches, bombsPlanted, bombsDefused, bombsExploded, playerTakenDamage, playerPositions,
    grenadePositions, smokesStart, heExplode, flashExplode, infernoPositions,
    bombsPlantStart, bombsDefuseStart, decoysStart, grenadeBounces, grenadeProjectilesDestroy,
    chickenPositions, chickenDeaths, playersBuy, playersEconomies, playersFlashed, chatMessages,
    hostagePickedUp, hostagePickupStart, hostagePositions, hostageRescued
  ] = await Promise.all([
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
      "SELECT frame, tick, site, planterSteamId, planterName, isPlayerControllingBot, x, y, z FROM `match_bombs_planted` WHERE `match_bombs_planted`.`match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT frame, tick, site, defuserSteamId, defuserName, isPlayerControllingBot, x, y, z FROM `match_bombs_defused` WHERE `match_bombs_defused`.`match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT frame, tick, site, defuserSteamId, defuserName, isPlayerControllingBot, x, y, z FROM `match_bombs_exploded` WHERE `match_bombs_exploded`.`match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT DISTINCT victimSteamId AS steam_id, SUM(healthDamage) AS damage FROM match_damages WHERE match_id = ? GROUP BY victimSteamId",
      [matchId]
    ),
    Database(
      "SELECT * FROM match_players_positions WHERE match_id = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, grenadeName, projectileId, x, y, z FROM match_grenade_positions WHERE match_id = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, projectileId, x, y, z FROM match_smokes_start WHERE match_id = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, projectileId, x, y, z FROM match_he_grenades_explode WHERE match_id = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, projectileId, x, y, z FROM match_flashbangs_explode WHERE match_id = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, uniqueId, x, y, z FROM match_inferno_positions WHERE match_id = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT frame, tick, site, defuserSteamId, defuserName, isPlayerControllingBot, x, y, z FROM `match_bombs_plant_start` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT frame, tick, defuserSteamId, defuserName, isPlayerControllingBot, x, y, z FROM `match_bombs_defuse_start` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, projectileId, x, y, z FROM `match_decoys_start` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, projectileId, grenadeName, x, y, z FROM `match_grenade_bounces` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, projectileId, grenadeName, x, y, z FROM `match_grenade_projectiles_destroy` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, x, y, z FROM `match_chicken_positions` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, killerSteamId, weaponName FROM `match_chicken_deaths` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, playerSteamId, playerSide, playerName, weaponName, weaponUniqueId, hasRefunded FROM `match_players_buy` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT name, steamId, startMoney, moneySpent, equipmentValue, type, playerSide FROM `match_players_economies` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, duration, flashedSteamId, flashedName, flashedSide, isFlashedControllingBot, flasherSteamId, flasherName, flasherSide, isFlasherControllingBot FROM `match_players_flashed` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, message, senderSteamId, senderName, senderSide, isSenderAlive FROM `match_chat_messages` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, hostageEntityId, playerSteamId, isPlayerControllingBot, x, y, z FROM `match_hostage_pickedup` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, playerSteamId, isPlayerControllingBot, hostageEntityId, x, y, z FROM `match_hostage_pickup_start` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, x, y, z, state FROM `match_hostage_positions` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    ),
    Database(
      "SELECT tick, playerSteamId, isPlayerControllingBot, hostageEntityId, x, y, z FROM `match_hostage_rescued` WHERE `match_id` = ? AND roundNumber = ?",
      [matchId, round]
    )
  ]);

  let teams: any[] = [];
  ['A', 'B'].forEach((team) => teams.push({
    name: rounds[0]?.[`team${team}Name`] ?? '',
    score: rounds[0]?.[`team${team}Score`] ?? 0,
    side: rounds[0]?.[`team${team}Side`] ?? 0,
    equipValue: rounds[0]?.[`team${team}EquipmentValue`] ?? 0,
    moneySpent: rounds[0]?.[`team${team}MoneySpent`] ?? 0,
    moneyStart: rounds[0]?.[`team${team}StartMoney`] ?? 0,
    economyType: rounds[0]?.[`team${team}EconomyType`] ?? '',
    isWinner: rounds[0]?.winnerSide == rounds[0]?.[`team${team}Side`]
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
    freezeTimeEndTick: rounds[0]?.freezeTimeEndTick,
    endTick: rounds[0]?.endTick,
    endOfficiallyTick: rounds[0]?.endOfficiallyTick,
    endReason: rounds[0]?.endReason,
    teams,
    players,
    bombsPlanted,
    bombsDefused,
    bombsExploded,
    playerPositions: pp,
    grenadePositions,
    smokesStart,
    heExplode,
    flashExplode,
    infernoPositions,
    bombsPlantStart,
    bombsDefuseStart,
    decoysStart,
    grenadeBounces,
    grenadeProjectilesDestroy,
    chickenPositions,
    chickenDeaths,
    playersBuy,
    playersEconomies,
    playersFlashed,
    chatMessages,
    hostagePickedUp,
    hostagePickupStart,
    hostagePositions,
    hostageRescued
  });

})


export default router