import SteamUser from "steam-user";
import { LoginCredential } from "./types";
import promiseTimeout from 'p-timeout';
import { getStoreValue, setStoreValue } from "./store";

export const loginSteamClient = async (user: LoginCredential): Promise<SteamUser> => {
  console.debug('Logging user into steam client');
  const steamUser = new SteamUser();
  const refreshToken = await getStoreValue('refreshToken', user.username);

  const waitForAuthentication = promiseTimeout(
    new Promise<void>((resolve) => {
      steamUser.once('loggedOn', () => {
        resolve();
      });
    }),
    { milliseconds: 30000, message: 'Timed out waiting for Steam logged on' },
  );

  if (refreshToken) {
    console.trace('Logging into Steam with refresh token');

    steamUser.logOn({ refreshToken });
    // session.renewRefreshToken() // This probably won't work, so we'll just let the refresh token expire
    await waitForAuthentication;
  } else {
    console.trace('Getting Steam Guard auth code');
    const waitForRefreshToken = promiseTimeout(
      new Promise<string>((resolve) => {
        steamUser.once('refreshToken' as never, (_refreshToken: string) => {
          resolve(_refreshToken);
        });
      }),
      { milliseconds: 30000, message: 'Timed out waiting for Steam refresh token' },
    );

    console.debug('Logging into Steam with password');
    steamUser.logOn({
      accountName: user.username,
      password: user.password,
    });
    await waitForAuthentication;
    const newRefreshToken = await waitForRefreshToken;
    await setStoreValue('refreshToken', user.username, newRefreshToken);
  }
  console.debug('Steam login successful');
  return steamUser;
};