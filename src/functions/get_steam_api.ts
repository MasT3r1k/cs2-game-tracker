import { configDotenv } from "dotenv";

configDotenv();

export function getSteamAPIKey(): string {
    const keysEnv = process.env.STEAM_API;
    if (!keysEnv) {
        throw new Error("STEAM_API not defined in environment");
    }

    const steamKeys = keysEnv.split(',').map(k => k.trim()).filter(Boolean);
    if (steamKeys.length === 0) {
        throw new Error("No valid Steam API keys found in STEAM_API");
    }

    const randomIndex = Math.floor(Math.random() * steamKeys.length);
    return steamKeys[randomIndex];
}