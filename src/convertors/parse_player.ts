import { MatchPlayer } from "../types/match_player";

export function parsePlayer(player: any): MatchPlayer {
  const { m_player_id, match_id, ...data } = player;
  return data;
}