import { Database } from '../database';
import { loadLargeJson } from './load_large_json';
const BATCH_SIZE = 1000;

export async function importMatchFromFile(match: { matchId: string, type: string, sharecode: string }, file: string): Promise<void> {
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