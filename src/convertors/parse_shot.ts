import { MatchShot } from "../types/match_shot";

export function parseShot(shot: any): MatchShot {
  const { m_shot_id, match_id, ...data } = shot;
  return data;
}