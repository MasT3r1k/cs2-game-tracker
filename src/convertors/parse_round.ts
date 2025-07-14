import { MatchRound } from "csdm/types/match_round";

export function parseRound(round: any): MatchRound {
  const { m_round_id, match_id, ...data } = round;
  return data;
}