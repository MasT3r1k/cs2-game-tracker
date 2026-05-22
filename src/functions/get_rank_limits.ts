import { cache } from "..";
import { Database } from "../database";

export async function getRank(rank: string): Promise<any> {
    const cacheName = `rank_${rank}`;
    if (cache.has(cacheName)) {
        return cache.get(cacheName);
    }
    
    const rankLimits = await Database("\
SELECT \
ranks.rank_name, ranks.rank_type, \
rank_analysis_limits.category, rank_analysis_limits.limit_count, rank_analysis_limits.limit_period_time, rank_analysis_limits.limit_period_type \
FROM rank_analysis_limits \
JOIN ranks ON ranks.rank_id = rank_analysis_limits.rank_id \
WHERE ranks.rank_type = ?", [rank]);
    if (rankLimits.length === 0) {
        throw new Error(`No rank limits found for rank type: ${rank}`);
    }

    let rank_limits: any = {};
    rankLimits.forEach((limit: any) => {
        rank_limits[limit.category] = {
            limit_count: limit.limit_count,
            limit_period_time: limit.limit_period_time,
            limit_period_type: limit.limit_period_type
        };
    })

    const rank_info = {
        id: rankLimits[0].rank_type,
        name: rankLimits[0].rank_name,
        limits: rank_limits
    };

    cache.set(cacheName, rank_info);
    return rank_info;
}