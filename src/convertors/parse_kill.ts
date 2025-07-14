import { MatchKill } from "csdm/types/match_kill";

export function parseKill(kill: any): MatchKill {
  const { m_kill_id, match_id, ...data } = kill;
  return data;
}