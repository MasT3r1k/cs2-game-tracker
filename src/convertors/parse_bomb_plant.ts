import { MatchBombPlant } from "csdm/types/match_bomb_plant";

export function parseBombplant(bomb: any): MatchBombPlant {
  const { m_bomb_plant_id, match_id, ...data } = bomb;
  return data;
}