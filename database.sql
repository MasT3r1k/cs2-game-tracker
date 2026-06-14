SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

CREATE TABLE IF NOT EXISTS `analysis_logs` (
  `log_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `performed_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `maps` (
  `map_id` int(11) NOT NULL,
  `type` text NOT NULL DEFAULT 'cs2',
  `map_name` text NOT NULL,
  `map_scale` float NOT NULL,
  `origin_x` float NOT NULL,
  `origin_y` float NOT NULL,
  `radar_size` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO `maps` (`map_id`, `type`, `map_name`, `map_scale`, `origin_x`, `origin_y`, `radar_size`) VALUES
(1, 'cs2', 'de_inferno', 4.9, -2087, 3870, 1024),
(2, 'cs2', 'ar_baggage', 2.53906, -1316, 1288, 1024),
(3, 'cs2', 'ar_shoots', 2.6875, -1368, 1952, 1024),
(4, 'cs2', 'cs_italy', 4.6, -2647, 2592, 1024),
(5, 'cs2', 'cs_office', 4.1, -1838, 1858, 1024),
(6, 'cs2', 'de_ancient', 5, -2953, 2164, 1024),
(7, 'cs2', 'de_anubis', 5.22, -2796, 3328, 1024),
(8, 'cs2', 'de_dust', 6, -2850, 4073, 1024),
(9, 'cs2', 'de_dust2', 4.4, -2476, 3239, 1024),
(10, 'cs2', 'de_mirage', 5, -3230, 1713, 1024),
(11, 'cs2', 'de_nuke', 7, -3453, 2887, 1024),
(12, 'cs2', 'de_overpass', 5.2, -4831, 1781, 1024),
(13, 'cs2', 'de_train', 4.08208, -2308, 2078, 1024),
(14, 'cs2', 'de_vertigo', 4, -3168, 1762, 1024),
(15, 'cs2', 'de_cache', 5.5, -2000, 3250, 1024),
(16, 'cs2', 'ar_monastery', 3, -1687, 1640, 1024),
(17, 'cs2', 'cs_agency', 4.18174, -2597, 2079, 1024),
(18, 'cs2', 'cs_assault', 4.6, 4041, 7838, 1024),
(19, 'cs2', 'cs_backalley', 3.5, -2485, 3200, 1024),
(20, 'cs2', 'cs_militia', 4.5, -1474, 2296, 1024),
(21, 'cs2', 'de_assembly', 2.84, 1628, 4512, 1024),
(22, 'cs2', 'de_aztec', 6, -3200, 2841, 1024),
(23, 'cs2', 'de_basalt', 4.37, -2345, 2391, 1024),
(24, 'cs2', 'de_brewery', 2.18203, -4122, 4394, 1024),
(25, 'cs2', 'de_canals', 4, -2496, 1792, 1024),
(26, 'cs2', 'de_cbble', 6, -3840, 3072, 1024),
(27, 'cs2', 'de_dogtown', 2.03232, -1741, 3295, 1024),
(28, 'cs2', 'de_edin', 4.80372, -383, 4420, 1024),
(29, 'cs2', 'de_grail', 2.17569, -4395, 4203, 1024),
(30, 'cs2', 'de_jura', 2.50419, -2126, 2389, 1024),
(31, 'cs2', 'de_memento', 3.97204, -2111, 2534, 1024),
(32, 'cs2', 'de_mills', 5.14844, -4810, -320, 1024),
(33, 'cs2', 'de_palais', 2.80034, -1353, 2044, 1024),
(34, 'cs2', 'de_thera', 4.84696, -85, 2261, 1024),
(36, 'cs2', 'de_whistle', 2.8, -1825, 1104, 1024);

CREATE TABLE IF NOT EXISTS `matches` (
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `checksum` text NOT NULL,
  `game` text NOT NULL,
  `demoName` text NOT NULL,
  `source` text NOT NULL,
  `type` text NOT NULL,
  `category` enum('matchmaking','faceit','esea') NOT NULL DEFAULT 'matchmaking',
  `matchType` text NOT NULL,
  `mapName` text NOT NULL,
  `shareCode` text NOT NULL,
  `tickCount` int(11) NOT NULL,
  `tickrate` int(11) NOT NULL,
  `framerate` decimal(10,0) NOT NULL,
  `date` datetime NOT NULL,
  `duration` int(11) NOT NULL,
  `serverName` text NOT NULL,
  `clientName` text NOT NULL,
  `networkProtocol` int(11) NOT NULL,
  `buildNumber` int(11) NOT NULL,
  `gameType` int(11) NOT NULL,
  `gameMode` int(11) NOT NULL,
  `isRanked` tinyint(1) NOT NULL,
  `maxRounds` int(11) NOT NULL,
  `overtimeCount` int(11) NOT NULL DEFAULT 0,
  `hasVacLiveBan` tinyint(1) NOT NULL DEFAULT 0,
  `winner` int(11) DEFAULT NULL,
  `teamA` int(11) NOT NULL,
  `teamB` int(11) NOT NULL,
  `gameModeStr` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_bombs_defused` (
  `m_bomb_defuse` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `site` text NOT NULL,
  `defuserSteamId` bigint(20) NOT NULL,
  `defuserName` text NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `counterTerroristAliveCount` int(11) NOT NULL,
  `terroristAliveCount` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_bombs_defuse_start` (
  `m_bomb_defuse_start_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `defuserSteamId` bigint(20) NOT NULL,
  `defuserName` text NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_bombs_exploded` (
  `m_bomb_explode` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `site` text NOT NULL,
  `defuserSteamId` bigint(20) NOT NULL,
  `defuserName` text NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_bombs_planted` (
  `m_bomb_plant_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `site` text NOT NULL,
  `planterSteamId` bigint(20) NOT NULL,
  `planterName` text NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_bombs_plant_start` (
  `m_bomb_plant_start_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `site` text NOT NULL,
  `defuserSteamId` bigint(20) NOT NULL,
  `defuserName` text NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_chat_messages` (
  `m_chat_message_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `message` text NOT NULL,
  `senderSteamId` bigint(20) NOT NULL,
  `senderName` text NOT NULL,
  `senderSide` int(11) NOT NULL,
  `isSenderAlive` tinyint(1) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_chicken_deaths` (
  `m_chicken_death_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `killerSteamId` bigint(20) NOT NULL,
  `weaponName` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_chicken_positions` (
  `m_chicken_position_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_clutches` (
  `m_clutch_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `opponentCount` int(11) NOT NULL,
  `side` int(11) NOT NULL,
  `hasWon` tinyint(1) NOT NULL,
  `clutcherSteamId` bigint(20) NOT NULL,
  `clutcherName` text NOT NULL,
  `clutcherSurvived` tinyint(1) NOT NULL,
  `clutcherKillCount` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_damages` (
  `m_damage_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `healthDamage` int(11) NOT NULL,
  `armorDamage` int(11) NOT NULL,
  `attackerSteamId` bigint(20) NOT NULL,
  `attackerSide` int(11) NOT NULL,
  `attackerTeamName` text NOT NULL,
  `isAttackerControllingBot` tinyint(1) NOT NULL,
  `victimHealth` int(11) NOT NULL,
  `victimNewHealth` int(11) NOT NULL,
  `victimArmor` int(11) NOT NULL,
  `victimNewArmor` int(11) NOT NULL,
  `victimSteamId` bigint(20) NOT NULL,
  `victimSide` int(11) NOT NULL,
  `victimTeamName` text NOT NULL,
  `isVictimControllingBot` tinyint(1) NOT NULL,
  `hitgroup` int(11) NOT NULL,
  `weaponName` text NOT NULL,
  `weaponType` text NOT NULL,
  `weaponUniqueId` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_decoys_start` (
  `m_decoy_start_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `grenadeId` text NOT NULL,
  `projectileId` bigint(20) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `throwerSteamId` bigint(20) NOT NULL,
  `throwerName` text NOT NULL,
  `throwerSide` int(11) NOT NULL,
  `throwerTeamName` text NOT NULL,
  `throwerVelocityX` double NOT NULL,
  `throwerVelocityY` double NOT NULL,
  `throwerVelocityZ` double NOT NULL,
  `throwerPitch` double NOT NULL,
  `throwerYaw` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_flashbangs_explode` (
  `m_flashbang_explode_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `grenadeId` text NOT NULL,
  `projectileId` bigint(20) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `throwerSteamId` bigint(20) NOT NULL,
  `throwerName` text NOT NULL,
  `throwerSide` int(11) NOT NULL,
  `throwerTeamName` text NOT NULL,
  `throwerVelocityX` double NOT NULL,
  `throwerVelocityY` double NOT NULL,
  `throwerVelocityZ` double NOT NULL,
  `throwerPitch` double NOT NULL,
  `throwerYaw` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_grenade_bounces` (
  `m_grenade_bounce_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `grenadeId` text NOT NULL,
  `projectileId` bigint(20) NOT NULL,
  `grenadeName` text NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `throwerSteamId` bigint(20) NOT NULL,
  `throwerName` text NOT NULL,
  `throwerSide` int(11) NOT NULL,
  `throwerTeamName` text NOT NULL,
  `throwerVelocityX` double NOT NULL,
  `throwerVelocityY` double NOT NULL,
  `throwerVelocityZ` double NOT NULL,
  `throwerPitch` double NOT NULL,
  `throwerYaw` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_grenade_positions` (
  `m_grenade_position_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `grenadeId` text NOT NULL,
  `projectileId` bigint(20) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `throwerSteamId` bigint(20) NOT NULL,
  `throwerName` text NOT NULL,
  `throwerSide` int(11) NOT NULL,
  `throwerTeamName` text NOT NULL,
  `throwerVelocityX` double NOT NULL,
  `throwerVelocityY` double NOT NULL,
  `throwerVelocityZ` double NOT NULL,
  `throwerPitch` double NOT NULL,
  `throwerYaw` double NOT NULL,
  `grenadeName` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_grenade_projectiles_destroy` (
  `m_grenade_projectile_destroy_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `grenadeId` text NOT NULL,
  `projectileId` bigint(20) NOT NULL,
  `grenadeName` text NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `throwerSteamId` bigint(20) NOT NULL,
  `throwerName` text NOT NULL,
  `throwerSide` int(11) NOT NULL,
  `throwerTeamName` text NOT NULL,
  `throwerVelocityX` double NOT NULL,
  `throwerVelocityY` double NOT NULL,
  `throwerVelocityZ` double NOT NULL,
  `throwerPitch` double NOT NULL,
  `throwerYaw` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_he_grenades_explode` (
  `m_he_grenade_explode_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `grenadeId` text NOT NULL,
  `projectileId` bigint(20) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `throwerSteamId` bigint(20) NOT NULL,
  `throwerName` text NOT NULL,
  `throwerSide` int(11) NOT NULL,
  `throwerTeamName` text NOT NULL,
  `throwerVelocityX` double NOT NULL,
  `throwerVelocityY` double NOT NULL,
  `throwerVelocityZ` double NOT NULL,
  `throwerPitch` double NOT NULL,
  `throwerYaw` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_hostage_pickedup` (
  `m_hostage_pickedup_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `hostageEntityId` int(11) NOT NULL,
  `playerSteamId` bigint(20) NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_hostage_pickup_start` (
  `m_hostage_pickup_start_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `playerSteamId` bigint(20) NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `hostageEntityId` int(11) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_hostage_positions` (
  `m_hostage_position_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `state` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_hostage_rescued` (
  `m_hostage_rescued_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `playerSteamId` bigint(20) NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `hostageEntityId` int(11) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_inferno_positions` (
  `m_inferno_position` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `throwerSteamId` bigint(20) NOT NULL,
  `throwerName` text NOT NULL,
  `uniqueId` bigint(20) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_inferno_positions_convex` (
  `m_inferno_position_convex_id` int(11) NOT NULL,
  `m_inferno_position_id` int(11) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_kills` (
  `m_kill_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `weaponType` text NOT NULL,
  `weaponName` text NOT NULL,
  `killerName` text NOT NULL,
  `killerSteamId` bigint(20) NOT NULL,
  `killerSide` int(11) NOT NULL,
  `killerTeamName` text NOT NULL,
  `killerX` double NOT NULL,
  `killerY` double NOT NULL,
  `killerZ` double NOT NULL,
  `is_killer_airborne` tinyint(1) NOT NULL,
  `is_killer_blinded` tinyint(1) NOT NULL,
  `isKillerControllingBot` tinyint(1) NOT NULL,
  `victimName` text NOT NULL,
  `victimSteamId` bigint(20) NOT NULL,
  `victimSide` int(11) NOT NULL,
  `victimTeamName` text NOT NULL,
  `victimX` double NOT NULL,
  `victimY` double NOT NULL,
  `victimZ` double NOT NULL,
  `is_victim_airborne` tinyint(1) NOT NULL,
  `is_victim_blinded` tinyint(1) NOT NULL,
  `isVictimControllingBot` tinyint(1) NOT NULL,
  `isVictimInspectingWeapon` tinyint(1) NOT NULL,
  `assisterName` text NOT NULL,
  `assisterSteamId` bigint(20) NOT NULL,
  `assisterSide` int(11) NOT NULL,
  `assisterTeamName` text NOT NULL,
  `assisterX` double NOT NULL,
  `assisterY` double NOT NULL,
  `assisterZ` double NOT NULL,
  `isAssisterControllingBot` tinyint(1) NOT NULL,
  `isHeadshot` tinyint(1) NOT NULL,
  `penetratedObjects` int(11) NOT NULL,
  `isAssistedFlash` tinyint(1) NOT NULL,
  `isThroughSmoke` tinyint(1) NOT NULL,
  `isNoScope` tinyint(1) NOT NULL,
  `isTradeKill` tinyint(1) NOT NULL,
  `isTradeDeath` tinyint(1) NOT NULL,
  `distance` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_players` (
  `m_player_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `steam_id` text NOT NULL,
  `user_id` int(11) NOT NULL,
  `name` text NOT NULL,
  `score` int(11) NOT NULL,
  `team` int(11) NOT NULL,
  `mvpCount` int(11) NOT NULL,
  `rankType` int(11) NOT NULL,
  `rank` int(11) NOT NULL,
  `oldRank` int(11) NOT NULL,
  `winCount` int(11) NOT NULL,
  `crosshairShareCode` text NOT NULL,
  `color` int(11) NOT NULL,
  `inspectWeaponCount` int(11) NOT NULL,
  `killCount` int(11) NOT NULL,
  `deathCount` int(11) NOT NULL,
  `assistCount` int(11) NOT NULL,
  `killDeathRatio` double NOT NULL,
  `kast` int(11) NOT NULL,
  `bombDefusedCount` int(11) NOT NULL,
  `bombPlantedCount` int(11) NOT NULL,
  `healthDamage` int(11) NOT NULL,
  `armorDamage` int(11) NOT NULL,
  `utilityDamage` int(11) NOT NULL,
  `headshotCount` int(11) NOT NULL,
  `headshotPercent` int(11) NOT NULL,
  `oneVsOneCount` int(11) NOT NULL,
  `oneVsOneWonCount` int(11) NOT NULL,
  `oneVsOneLostCount` int(11) NOT NULL,
  `oneVsTwoCount` int(11) NOT NULL,
  `oneVsTwoWonCount` int(11) NOT NULL,
  `oneVsTwoLostCount` int(11) NOT NULL,
  `oneVsThreeCount` int(11) NOT NULL,
  `oneVsThreeWonCount` int(11) NOT NULL,
  `oneVsThreeLostCount` int(11) NOT NULL,
  `oneVsFourCount` int(11) NOT NULL,
  `oneVsFourWonCount` int(11) NOT NULL,
  `oneVsFourLostCount` int(11) NOT NULL,
  `oneVsFiveCount` int(11) NOT NULL,
  `oneVsFiveWonCount` int(11) NOT NULL,
  `oneVsFiveLostCount` int(11) NOT NULL,
  `hostageRescuedCount` int(11) NOT NULL,
  `averageKillPerRound` float NOT NULL,
  `averageDeathPerRound` float NOT NULL,
  `averageDamagePerRound` float NOT NULL,
  `utilityDamagePerRound` float NOT NULL,
  `firstKillCount` int(11) NOT NULL,
  `firstDeathCount` int(11) NOT NULL,
  `firstTradeDeathCount` int(11) NOT NULL,
  `tradeDeathCount` int(11) NOT NULL,
  `tradeKillCount` int(11) NOT NULL,
  `firstTradeKillCount` int(11) NOT NULL,
  `oneKillCount` int(11) NOT NULL,
  `twoKillCount` int(11) NOT NULL,
  `threeKillCount` int(11) NOT NULL,
  `fourKillCount` int(11) NOT NULL,
  `fiveKillCount` int(11) NOT NULL,
  `hltvRating` double NOT NULL,
  `hltvRating2` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_players_buy` (
  `m_player_buy_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `playerSteamId` bigint(20) NOT NULL,
  `playerSide` int(11) NOT NULL,
  `playerName` text NOT NULL,
  `weaponName` text NOT NULL,
  `weaponUniqueId` text NOT NULL,
  `hasRefunded` tinyint(1) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_players_economies` (
  `m_player_economy_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `name` text NOT NULL,
  `steamId` bigint(20) NOT NULL,
  `startMoney` int(11) NOT NULL,
  `moneySpent` int(11) NOT NULL,
  `equipmentValue` int(11) NOT NULL,
  `type` text NOT NULL,
  `playerSide` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_players_flashed` (
  `m_player_flash_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `duration` double NOT NULL,
  `flashedSteamId` bigint(20) NOT NULL,
  `flashedName` text NOT NULL,
  `flashedSide` int(11) NOT NULL,
  `isFlashedControllingBot` tinyint(1) NOT NULL,
  `flasherSteamId` bigint(20) NOT NULL,
  `flasherName` text NOT NULL,
  `flasherSide` int(11) NOT NULL,
  `isFlasherControllingBot` tinyint(1) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_players_positions` (
  `m_player_position_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `isAlive` tinyint(1) NOT NULL,
  `name` text NOT NULL,
  `steamId` bigint(20) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `yaw` double NOT NULL,
  `flashDurationRemaining` double NOT NULL,
  `side` int(11) NOT NULL,
  `money` int(11) NOT NULL,
  `health` int(11) NOT NULL,
  `armor` int(11) NOT NULL,
  `hasHelmet` tinyint(1) NOT NULL,
  `hasBomb` tinyint(1) NOT NULL,
  `hasDefuseKit` tinyint(1) NOT NULL,
  `isDucking` tinyint(1) NOT NULL,
  `isAirborne` tinyint(1) NOT NULL,
  `isScoping` tinyint(1) NOT NULL,
  `isDefusing` tinyint(1) NOT NULL,
  `isPlanting` tinyint(1) NOT NULL,
  `isGrabbingHostage` tinyint(1) NOT NULL,
  `activeWeaponName` text DEFAULT NULL,
  `equipments` text DEFAULT NULL,
  `grenades` text DEFAULT NULL,
  `pistols` text DEFAULT NULL,
  `smgs` text DEFAULT NULL,
  `rifles` text DEFAULT NULL,
  `heavy` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_rounds` (
  `m_round_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `number` int(11) NOT NULL,
  `startTick` int(11) NOT NULL,
  `startFrame` int(11) NOT NULL,
  `freezeTimeEndTick` int(11) NOT NULL,
  `freezeTimeEndFrame` int(11) NOT NULL,
  `endTick` int(11) NOT NULL,
  `endFrame` int(11) NOT NULL,
  `endOfficiallyTick` int(11) NOT NULL,
  `endOfficiallyFrame` int(11) NOT NULL,
  `overtimeNumber` int(11) NOT NULL,
  `teamAName` text NOT NULL,
  `teamBName` text NOT NULL,
  `teamAScore` int(11) NOT NULL,
  `teamBScore` int(11) NOT NULL,
  `teamASide` int(11) NOT NULL,
  `teamBSide` int(11) NOT NULL,
  `teamAEquipmentValue` int(11) NOT NULL,
  `teamBEquipmentValue` int(11) NOT NULL,
  `teamAMoneySpent` int(11) NOT NULL,
  `teamBMoneySpent` int(11) NOT NULL,
  `teamAEconomyType` text NOT NULL,
  `teamBEconomyType` text NOT NULL,
  `duration` int(11) NOT NULL,
  `endReason` int(11) NOT NULL,
  `winnerName` text NOT NULL,
  `winnerSide` int(11) NOT NULL,
  `teamAStartMoney` int(11) NOT NULL,
  `teamBStartMoney` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_shots` (
  `m_shot_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `weaponName` text NOT NULL,
  `weaponId` text NOT NULL,
  `projectileId` bigint(20) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `playerName` text NOT NULL,
  `playerSteamId` bigint(20) NOT NULL,
  `playerTeamName` text NOT NULL,
  `playerSide` int(11) NOT NULL,
  `isPlayerControllingBot` tinyint(1) NOT NULL,
  `playerVelocityX` double NOT NULL,
  `playerVelocityY` double NOT NULL,
  `playerVelocityZ` double NOT NULL,
  `yaw` double NOT NULL,
  `pitch` double NOT NULL,
  `recoilIndex` double NOT NULL,
  `aimPunchAngleX` double NOT NULL,
  `aimPunchAngleY` double NOT NULL,
  `viewPunchAngleX` double NOT NULL,
  `viewPunchAngleY` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_smokes_start` (
  `m_smokes_start_id` int(11) NOT NULL,
  `match_id` bigint(20) UNSIGNED NOT NULL,
  `frame` int(11) NOT NULL,
  `tick` int(11) NOT NULL,
  `roundNumber` int(11) NOT NULL,
  `grenadeId` text NOT NULL,
  `projectileId` bigint(20) NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `throwerSteamId` bigint(20) NOT NULL,
  `throwerName` text NOT NULL,
  `throwerSide` int(11) NOT NULL,
  `throwerTeamName` text NOT NULL,
  `throwerVelocityX` double NOT NULL,
  `throwerVelocityY` double NOT NULL,
  `throwerVelocityZ` double NOT NULL,
  `throwerPitch` double NOT NULL,
  `throwerYaw` double NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `match_teams` (
  `m_team_id` int(11) NOT NULL,
  `name` text NOT NULL,
  `letter` text NOT NULL,
  `score` int(11) NOT NULL,
  `scoreFirstHalf` int(11) NOT NULL,
  `scoreSecondHalf` int(11) NOT NULL,
  `currentSide` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `ranks` (
  `rank_id` int(11) NOT NULL,
  `rank_name` text NOT NULL,
  `rank_type` enum('user','admin') NOT NULL DEFAULT 'user',
  `rank_color` text NOT NULL,
  `rank_price` int(11) DEFAULT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT 0,
  `is_upgradeable` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO `ranks` (`rank_id`, `rank_name`, `rank_type`, `rank_color`, `rank_price`, `is_default`, `is_upgradeable`, `created_at`) VALUES
(1, 'User', 'user', '', NULL, 1, 0, '2025-07-25 18:15:03'),
(2, 'VIP', 'user', 'rgb(67, 99, 212)', 0, 0, 1, '2025-08-05 18:39:35'),
(1, 'User', 'user', '', NULL, 1, 0, '2025-07-25 18:15:03'),
(2, 'VIP', 'user', 'rgb(67, 99, 212)', 0, 0, 1, '2025-08-05 18:39:35'),
(1, 'User', 'user', '', NULL, 1, 0, '2025-07-25 18:15:03'),
(2, 'VIP', 'user', 'rgb(67, 99, 212)', 0, 0, 1, '2025-08-05 18:39:35');

CREATE TABLE IF NOT EXISTS `rank_analysis_limits` (
  `limit_id` int(11) NOT NULL,
  `rank_id` int(11) NOT NULL,
  `category` enum('matchmaking','faceit','esea') NOT NULL DEFAULT 'matchmaking',
  `limit_count` int(11) NOT NULL DEFAULT 0,
  `limit_period_time` int(11) UNSIGNED NOT NULL,
  `limit_period_type` enum('seconds','minutes','hours','days','weeks','months','years') NOT NULL DEFAULT 'seconds'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO `rank_analysis_limits` (`limit_id`, `rank_id`, `category`, `limit_count`, `limit_period_time`, `limit_period_type`) VALUES
(1, 1, 'matchmaking', 10, 1, 'months'),
(2, 1, 'faceit', 10, 1, 'months');

CREATE TABLE IF NOT EXISTS `users` (
  `user_id` int(11) NOT NULL,
  `steam_id` text NOT NULL,
  `username` text NOT NULL,
  `state` int(11) NOT NULL DEFAULT 0,
  `avatar` text NOT NULL,
  `steam_url` text NOT NULL,
  `last_match_sharecode` text DEFAULT NULL,
  `match_history_auth_code` text DEFAULT NULL,
  `added_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `last_updated` timestamp NOT NULL DEFAULT current_timestamp(),
  `rank_id` int(11) DEFAULT NULL,
  `locale` text NOT NULL DEFAULT 'en',
  `streamer_mode` tinyint(1) NOT NULL DEFAULT 0,
  `premium_type` text DEFAULT NULL,
  `premium_until` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO `users` (`user_id`, `steam_id`, `username`, `state`, `avatar`, `steam_url`, `last_match_sharecode`, `match_history_auth_code`, `added_at`, `last_updated`, `rank_id`, `locale`, `streamer_mode`, `premium_type`, `premium_until`) VALUES
(1, '76561198174424518', 'MasTerik', 1, '3020e61877dcdae7ea62a899bc53a45a6423a228', 'https://steamcommunity.com/id/masterikcz/', 'CSGO-Hp3N9-bC4kY-VvQew-mxokq-AhnEM', '9BBY-4H9HB-A58N', '2025-07-14 13:16:37', '2025-08-15 05:58:29', 1, 'Čeština', 0, NULL, NULL),
(20, '76561199550561958', 'Клеопатра', 0, '7d8161deac527ff770bcc8b5c775d1224bdca373', 'https://steamcommunity.com/profiles/76561199550561958/', NULL, NULL, '2025-07-16 16:18:29', '2025-08-15 05:58:29', NULL, 'en', 0, NULL, NULL),
(21, '76561198210197629', 'Jonanek almost bot', 1, 'eef410fa2ed22e1918a44b13b0ed6f070d3e3371', 'https://steamcommunity.com/id/jonanek69/', NULL, NULL, '2025-07-16 16:18:29', '2025-08-15 05:58:29', NULL, 'en', 0, NULL, NULL),
(23, '76561198883565069', 'radzhabov', 0, '675dcc0cc9c76ce322bd78209ee4ea3e279501cb', 'https://steamcommunity.com/profiles/76561198883565069/', NULL, NULL, '2025-07-16 16:18:29', '2025-08-15 05:58:29', NULL, 'en', 0, NULL, NULL),
(24, '76561198174424518', 'MasTerik', 0, '3020e61877dcdae7ea62a899bc53a45a6423a228', 'https://steamcommunity.com/id/masterikcz/', NULL, NULL, '2026-05-22 20:09:49', '2026-05-22 20:09:49', NULL, 'en', 0, NULL, NULL),
(25, '76561199550561958', 'мага', 0, '0575e7eef58b769c49183c1a29c2cbeb9c1a1121', 'https://steamcommunity.com/profiles/76561199550561958/', NULL, NULL, '2026-05-22 20:09:49', '2026-05-22 20:09:49', NULL, 'en', 0, NULL, NULL),
(26, '76561198210197629', 'Jonanek almost bot', 0, 'eef410fa2ed22e1918a44b13b0ed6f070d3e3371', 'https://steamcommunity.com/id/jonanek69/', NULL, NULL, '2026-05-22 20:09:49', '2026-05-22 20:09:49', NULL, 'en', 0, NULL, NULL),
(27, '76561198883565069', 'تجول', 0, '509f3b837831b77177cda7e4ad736d1f05ebd606', 'https://steamcommunity.com/profiles/76561198883565069/', NULL, NULL, '2026-05-22 20:09:49', '2026-05-22 20:09:49', NULL, 'en', 0, NULL, NULL),
(28, '76561198883565069', 'تجول', 0, '509f3b837831b77177cda7e4ad736d1f05ebd606', 'https://steamcommunity.com/profiles/76561198883565069/', NULL, NULL, '2026-05-22 20:09:49', '2026-05-22 20:09:49', NULL, 'en', 0, NULL, NULL),
(29, '76561198174424518', 'MasTerik', 0, '3020e61877dcdae7ea62a899bc53a45a6423a228', 'https://steamcommunity.com/id/masterikcz/', NULL, NULL, '2026-05-22 20:09:49', '2026-05-22 20:09:49', NULL, 'en', 0, NULL, NULL),
(30, '76561199550561958', 'мага', 0, '0575e7eef58b769c49183c1a29c2cbeb9c1a1121', 'https://steamcommunity.com/profiles/76561199550561958/', NULL, NULL, '2026-05-22 20:09:49', '2026-05-22 20:09:49', NULL, 'en', 0, NULL, NULL),
(31, '76561198210197629', 'Jonanek almost bot', 0, 'eef410fa2ed22e1918a44b13b0ed6f070d3e3371', 'https://steamcommunity.com/id/jonanek69/', NULL, NULL, '2026-05-22 20:09:49', '2026-05-22 20:09:49', NULL, 'en', 0, NULL, NULL);


ALTER TABLE `analysis_logs`
  ADD PRIMARY KEY (`log_id`),
  ADD KEY `user_id` (`user_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `maps`
  ADD PRIMARY KEY (`map_id`),
  ADD UNIQUE KEY `map_name` (`map_name`) USING HASH;

ALTER TABLE `matches`
  ADD UNIQUE KEY `match_id` (`match_id`),
  ADD KEY `teamA` (`teamA`),
  ADD KEY `teamB` (`teamB`);

ALTER TABLE `match_bombs_defused`
  ADD PRIMARY KEY (`m_bomb_defuse`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_bombs_defuse_start`
  ADD PRIMARY KEY (`m_bomb_defuse_start_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_bombs_exploded`
  ADD PRIMARY KEY (`m_bomb_explode`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_bombs_planted`
  ADD PRIMARY KEY (`m_bomb_plant_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_bombs_plant_start`
  ADD PRIMARY KEY (`m_bomb_plant_start_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_chat_messages`
  ADD PRIMARY KEY (`m_chat_message_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_chicken_deaths`
  ADD PRIMARY KEY (`m_chicken_death_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_chicken_positions`
  ADD PRIMARY KEY (`m_chicken_position_id`),
  ADD UNIQUE KEY `match_id` (`match_id`,`tick`,`x`,`y`,`z`);

ALTER TABLE `match_clutches`
  ADD PRIMARY KEY (`m_clutch_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_damages`
  ADD PRIMARY KEY (`m_damage_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_decoys_start`
  ADD PRIMARY KEY (`m_decoy_start_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_flashbangs_explode`
  ADD PRIMARY KEY (`m_flashbang_explode_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_grenade_bounces`
  ADD PRIMARY KEY (`m_grenade_bounce_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_grenade_positions`
  ADD PRIMARY KEY (`m_grenade_position_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_grenade_projectiles_destroy`
  ADD PRIMARY KEY (`m_grenade_projectile_destroy_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_he_grenades_explode`
  ADD PRIMARY KEY (`m_he_grenade_explode_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_hostage_pickedup`
  ADD PRIMARY KEY (`m_hostage_pickedup_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_hostage_pickup_start`
  ADD PRIMARY KEY (`m_hostage_pickup_start_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_hostage_positions`
  ADD PRIMARY KEY (`m_hostage_position_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_hostage_rescued`
  ADD PRIMARY KEY (`m_hostage_rescued_id`),
  ADD KEY `match_id` (`match_id`);

ALTER TABLE `match_inferno_positions`
  ADD PRIMARY KEY (`m_inferno_position`);

ALTER TABLE `match_inferno_positions_convex`
  ADD PRIMARY KEY (`m_inferno_position_convex_id`),
  ADD KEY `m_inferno_position_id` (`m_inferno_position_id`);

ALTER TABLE `match_kills`
  ADD PRIMARY KEY (`m_kill_id`);

ALTER TABLE `match_players`
  ADD PRIMARY KEY (`m_player_id`);

ALTER TABLE `match_players_buy`
  ADD PRIMARY KEY (`m_player_buy_id`);

ALTER TABLE `match_players_economies`
  ADD PRIMARY KEY (`m_player_economy_id`);

ALTER TABLE `match_players_flashed`
  ADD PRIMARY KEY (`m_player_flash_id`);

ALTER TABLE `match_players_positions`
  ADD PRIMARY KEY (`m_player_position_id`);

ALTER TABLE `match_rounds`
  ADD PRIMARY KEY (`m_round_id`);

ALTER TABLE `match_shots`
  ADD PRIMARY KEY (`m_shot_id`);

ALTER TABLE `match_smokes_start`
  ADD PRIMARY KEY (`m_smokes_start_id`);

ALTER TABLE `match_teams`
  ADD PRIMARY KEY (`m_team_id`);

ALTER TABLE `rank_analysis_limits`
  ADD UNIQUE KEY `limit_id` (`limit_id`,`rank_id`);

ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`);


ALTER TABLE `matches`
  MODIFY `match_id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_bombs_defused`
  MODIFY `m_bomb_defuse` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_bombs_defuse_start`
  MODIFY `m_bomb_defuse_start_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_bombs_exploded`
  MODIFY `m_bomb_explode` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_bombs_planted`
  MODIFY `m_bomb_plant_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_bombs_plant_start`
  MODIFY `m_bomb_plant_start_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_chat_messages`
  MODIFY `m_chat_message_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_chicken_deaths`
  MODIFY `m_chicken_death_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_chicken_positions`
  MODIFY `m_chicken_position_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_clutches`
  MODIFY `m_clutch_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_damages`
  MODIFY `m_damage_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_decoys_start`
  MODIFY `m_decoy_start_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_flashbangs_explode`
  MODIFY `m_flashbang_explode_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_grenade_bounces`
  MODIFY `m_grenade_bounce_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_grenade_positions`
  MODIFY `m_grenade_position_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_grenade_projectiles_destroy`
  MODIFY `m_grenade_projectile_destroy_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_he_grenades_explode`
  MODIFY `m_he_grenade_explode_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_hostage_pickedup`
  MODIFY `m_hostage_pickedup_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_hostage_pickup_start`
  MODIFY `m_hostage_pickup_start_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_hostage_positions`
  MODIFY `m_hostage_position_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_hostage_rescued`
  MODIFY `m_hostage_rescued_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_inferno_positions`
  MODIFY `m_inferno_position` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_inferno_positions_convex`
  MODIFY `m_inferno_position_convex_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_kills`
  MODIFY `m_kill_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_players`
  MODIFY `m_player_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_players_buy`
  MODIFY `m_player_buy_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_players_economies`
  MODIFY `m_player_economy_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_players_flashed`
  MODIFY `m_player_flash_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_players_positions`
  MODIFY `m_player_position_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_rounds`
  MODIFY `m_round_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_shots`
  MODIFY `m_shot_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_smokes_start`
  MODIFY `m_smokes_start_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `match_teams`
  MODIFY `m_team_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `users`
  MODIFY `user_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=32;
COMMIT;
