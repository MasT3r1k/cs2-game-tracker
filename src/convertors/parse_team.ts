import { MatchTeam } from "csdm/types/match_team";

export function parseTeam(team: any): MatchTeam {
  const { m_team_id, ...data } = team;
  return data;
}