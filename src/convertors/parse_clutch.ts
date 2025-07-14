import { MatchClutch } from "csdm/types/match_clutch";

export function parseClutch(clutch: any): MatchClutch {
  const { m_clutch_id, match_id, ...data } = clutch;
  return data;
}