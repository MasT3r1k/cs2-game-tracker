import express, { Request, Response } from 'express';
import { Database } from '../database';
import { ensureAuthenticated } from '../index';

const router = express.Router();

router.get('/map-stats/available-maps', ensureAuthenticated, async (req: Request, res: Response) => {
    const steamId = (req.user as any).id;
    if (!steamId) return res.status(401).json({ error: 'Not authorized' });

    try {
        const query = `
            SELECT DISTINCT m.mapName 
            FROM matches m
            JOIN match_players mp ON m.match_id = mp.match_id
            WHERE mp.steam_id = ?
        `;
        const result = await Database(query, [steamId]);
        const maps = result.map((r: any) => r.mapName);
        res.json({ maps });
    } catch (err) {
        console.error('Error fetching available maps:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/map-stats', ensureAuthenticated, async (req: Request, res: Response) => {
    const steamId = (req.user as any).id;
    if (!steamId) return res.status(401).json({ error: 'Not authorized' });

    try {
        const { map, source, limit, side, parameter, roundPeriod, economy } = req.query;

        if (!map) {
            return res.status(400).json({ error: 'Map is required' });
        }

        // Base match query with limits
        let matchLimit = 60;
        if (limit && !isNaN(Number(limit))) {
            matchLimit = Number(limit);
        }

        let sourceFilter = "";
        const sourceValues: any[] = [];
        if (source && source !== 'All') {
            sourceFilter = " AND m.category = ? ";
            sourceValues.push(source);
        }

        const matchQuery = `
            SELECT m.match_id FROM matches m
            JOIN match_players mp ON m.match_id = mp.match_id
            WHERE m.mapName = ? AND mp.steam_id = ? ${sourceFilter}
            ORDER BY m.date DESC
            LIMIT ?
        `;

        const matchParams = [map, steamId, ...sourceValues, matchLimit];
        const matches = await Database(matchQuery, matchParams);

        if (matches.length === 0) {
            return res.json({ points: [], stats: {} });
        }

        const matchIds = matches.map((m: any) => m.match_id);
        const matchIdsList = matchIds.join(',');

        let points: any[] = [];
        let stats: any = {};

        // Parse side filter (T = 2, CT = 3)
        let sideFilterKills = "";
        let sideFilterVictim = "";
        let sideFilterGrenades = "";
        
        if (side === 'T') {
            sideFilterKills = " AND k.killerSide = 2 ";
            sideFilterVictim = " AND k.victimSide = 2 ";
            sideFilterGrenades = " AND g.throwerSide = 2 ";
        } else if (side === 'CT') {
            sideFilterKills = " AND k.killerSide = 3 ";
            sideFilterVictim = " AND k.victimSide = 3 ";
            sideFilterGrenades = " AND g.throwerSide = 3 ";
        }

        const getEcoJoin = (alias: string, steamIdCol: string) => {
            if (economy && economy !== 'All') {
                return ` JOIN match_players_economies e ON ${alias}.match_id = e.match_id AND ${alias}.roundNumber = e.roundNumber AND ${alias}.${steamIdCol} = e.steamId `;
            }
            return "";
        };
        const ecoFilter = economy && economy !== 'All' ? " AND e.type = ? " : "";
        const ecoParams = economy && economy !== 'All' ? [economy === 'Full Buy' ? 'full' : economy.toString().toLowerCase()] : [];

        const getPlantJoin = (alias: string) => {
            if (roundPeriod && roundPeriod !== 'All') {
                return ` LEFT JOIN match_bombs_planted mbp ON ${alias}.match_id = mbp.match_id AND ${alias}.roundNumber = mbp.roundNumber `;
            }
            return "";
        };
        const getPlantFilter = (alias: string) => {
            if (roundPeriod === 'pre-plant') {
                return ` AND (mbp.tick IS NULL OR ${alias}.tick < mbp.tick) `;
            } else if (roundPeriod === 'post-plant') {
                return ` AND mbp.tick IS NOT NULL AND ${alias}.tick >= mbp.tick `;
            }
            return "";
        };

        if (parameter === 'K/D' || !parameter) {
            // Get Kills
            const killsQuery = `
                SELECT k.killerX as x, k.killerY as y, 'kill' as type
                FROM match_kills k
                ${getPlantJoin('k')}
                ${getEcoJoin('k', 'killerSteamId')}
                WHERE k.match_id IN (${matchIdsList}) AND k.killerSteamId = ? ${sideFilterKills} ${getPlantFilter('k')} ${ecoFilter}
            `;
            const kills = await Database(killsQuery, [steamId, ...ecoParams]);

            // Get Deaths
            const deathsQuery = `
                SELECT k.victimX as x, k.victimY as y, 'death' as type
                FROM match_kills k
                ${getPlantJoin('k')}
                ${getEcoJoin('k', 'victimSteamId')}
                WHERE k.match_id IN (${matchIdsList}) AND k.victimSteamId = ? ${sideFilterVictim} ${getPlantFilter('k')} ${ecoFilter}
            `;
            const deaths = await Database(deathsQuery, [steamId, ...ecoParams]);

            points = [...kills, ...deaths];

            // Top weapons
            const weaponsQuery = `
                SELECT k.weaponName, COUNT(*) as count
                FROM match_kills k
                ${getPlantJoin('k')}
                ${getEcoJoin('k', 'killerSteamId')}
                WHERE k.match_id IN (${matchIdsList}) AND k.killerSteamId = ? ${sideFilterKills} ${getPlantFilter('k')} ${ecoFilter}
                GROUP BY k.weaponName
                ORDER BY count DESC
                LIMIT 5
            `;
            stats.topWeapons = await Database(weaponsQuery, [steamId, ...ecoParams]);

            // K/D specific stats
            stats.killCount = kills.length;
            stats.deathCount = deaths.length;
            stats.kdRatio = deaths.length > 0 ? (kills.length / deaths.length).toFixed(2) : kills.length.toString();

        } else if (parameter === 'Grenades') {
            const grenadesQuery = `
                SELECT g.x, g.y, g.grenadeName as type
                FROM match_grenade_positions g
                ${getPlantJoin('g')}
                ${getEcoJoin('g', 'throwerSteamId')}
                WHERE g.match_id IN (${matchIdsList}) AND g.throwerSteamId = ? ${sideFilterGrenades} ${getPlantFilter('g')} ${ecoFilter}
            `;
            points = await Database(grenadesQuery, [steamId, ...ecoParams]);

            const grenadeStatsQuery = `
                SELECT g.grenadeName, COUNT(*) as count
                FROM match_grenade_positions g
                ${getPlantJoin('g')}
                ${getEcoJoin('g', 'throwerSteamId')}
                WHERE g.match_id IN (${matchIdsList}) AND g.throwerSteamId = ? ${sideFilterGrenades} ${getPlantFilter('g')} ${ecoFilter}
                GROUP BY g.grenadeName
                ORDER BY count DESC
            `;
            stats.topGrenades = await Database(grenadeStatsQuery, [steamId, ...ecoParams]);
        }

        // Get map metadata for frontend drawing
        const mapMetaQuery = `SELECT map_scale, origin_x, origin_y FROM maps WHERE map_name = ? LIMIT 1`;
        const mapMeta = await Database(mapMetaQuery, [map]);
        if (mapMeta.length > 0) {
            stats.mapMeta = mapMeta[0];
        }

        res.json({ points, stats });
    } catch (err) {
        console.error('Error fetching map stats:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
