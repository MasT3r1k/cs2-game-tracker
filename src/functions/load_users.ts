import { configDotenv } from "dotenv";
import { Database } from "../database";
configDotenv();

export async function loadUsers(userIds: string[]): Promise<any[]> {
  if (userIds.length === 0) return [];

  // 1. Načti uživatele z DB
  const placeholders = userIds.map(() => '?').join(',');
  const users: any[] = await Database(
    `SELECT steam_id, username, avatar, steam_url, last_updated FROM users WHERE steam_id IN (${placeholders})`,
    userIds
  );

  const now = Date.now();

  // 2. Indexuj nalezené uživatele
  const userMap = new Map(users.map(u => [u.steam_id, u]));

  // 3. Najdi ID, která chybí nebo mají expirované info
  const missingOrOutdated = userIds.filter(id => {
    const u = userMap.get(id);
    return !u || (now - new Date(u.last_updated).getTime() > 24 * 60 * 60 * 1000);
  });
  


  if (missingOrOutdated.length > 0) {
    const apiUrl = `http://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${process.env.STEAM_API}&steamids=${missingOrOutdated.join(',')}`;
    const response: any = await fetch(apiUrl);
    const data = await response.json();

    const players = data.response.players ?? [];

    for (const player of players) {
      const steam_id = player.steamid;
      const user = {
        steam_id,
        username: player.personaname,
        avatar: player.avatarhash,
        steam_url: player.profileurl,
        last_updated: new Date()
      };

      await Database(`
        INSERT INTO users (steam_id, username, avatar, steam_url, last_updated)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          username = VALUES(username),
          avatar = VALUES(avatar),
          steam_url = VALUES(steam_url),
          last_updated = VALUES(last_updated)
      `, [user.steam_id, user.username, user.avatar, user.steam_url, user.last_updated]);

      userMap.set(user.steam_id, user);
    }
  }

  // 4. Vrať výsledky v pořadí `userIds`
  return userIds.map(id => userMap.get(id));
}