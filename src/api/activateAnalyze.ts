import express, { Request, Response } from 'express';
import { Database } from '../database';
import { getSteamAPIKey } from '../functions/get_steam_api';
import { ensureAuthenticated } from '..';
const router = express.Router()

// define the home page route
router.post('/activate_analyze/:type', ensureAuthenticated, async(req: Request, res: Response) => {
    const type = req.params.type;
    if (!type) {
        return res.status(400).json({ error: 'Missing type', code: 'missing_type' });
    }

    const steamId = (req.user as any).id;
    if (!steamId) {
        return res.status(400).json({ error: 'User not authenticated', code: 'user_not_authenticated' });
    }

    switch (type) {
        case 'matchmaking':
            const matchToken = req.body.matchToken;
            const auth_code = req.body.authCode;
            if (!matchToken) {
                return res.status(400).json({ error: 'Missing match token', code: 'missing_match_token' });
            }

            // Validate match token format
            if (matchToken.length !== 34 || !/^[0-9a-zA-Z-]+$/.test(matchToken) || matchToken.split('-').length !== 6 || !matchToken.toLowerCase().startsWith('csgo')) {
                return res.status(400).json({ error: 'Invalid match token format', code: 'invalid_match_token' });
            }

            if (!auth_code) {
                return res.status(400).json({ error: 'Missing auth code', code: 'missing_auth_code' });
            }
            // Validate auth code format
            if (auth_code.length !== 15 || !/^[0-9a-zA-Z-]+$/.test(auth_code) || auth_code.split('-').length !== 3) {
                return res.status(400).json({ error: 'Invalid auth code format', code: 'invalid_auth_code' });
            }

            // Check if the match token and auth code works
            const url = `https://api.steampowered.com/ICSGOPlayers_730/GetNextMatchSharingCode/v1/?key=${getSteamAPIKey()}&steamid=${steamId}&steamidkey=${auth_code}&knowncode=${matchToken}`;
            const response = await fetch(url);

            console.log(response);
// {   /// Success response example
// 	"result": {
// 		"nextcode": "CSGO-vUEF3-BbB32-WZGeb-NzfiQ-q7NQC"
// 	}
// }
// 412 = Invalid match token
// 403 = Invalid auth code
            if (!response.ok) {
                if (response.status === 412) {
                    return res.status(400).json({ error: 'Invalid match token', code: 'invalid_match_token' });
                } else if (response.status === 403) {
                    return res.status(400).json({ error: 'Invalid auth code', code: 'invalid_auth_code' });
                }
                return res.status(500).json({ error: 'Failed to fetch data from Steam API', code: 'steam_api_error' });
            }

            const data = await response.json();
            console.log(data);

            await Database(
                "UPDATE users SET last_match_sharecode = ?, match_history_auth_code = ? WHERE steam_id = ?",
                [matchToken, auth_code, steamId]
            )
            return res.status(200).json({ success: true, message: 'Matchmaking analyze activated' });
        break;
    }


})


export default router