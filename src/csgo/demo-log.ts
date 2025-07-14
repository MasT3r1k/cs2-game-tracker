import fsx from 'fs-extra';
import path from 'node:path';
import { DownloadableMatch } from './download.js';


const configDir = process.env['CONFIG_DIR'] || 'config';
const logFile = path.join(configDir, 'demo-log.csv');

// eslint-disable-next-line import/prefer-default-export
export const appendDemoLog = async (matches: DownloadableMatch[]): Promise<void> => {
  console.trace({ matchesLength: matches.length, logFile }, 'Writing matches to demo log');
  const logLines = matches.reduce(
    (lines, match) => `${lines}${match.date.toISOString()}\t${match.type || ''}\t${match.url}\n`,
    '',
  );
  try {
    await fsx.outputFile(logFile, logLines, { encoding: 'utf-8', flag: 'a' });
  } catch (err) {
    console.error({ err }, 'Error writing to demo log');
  }
};
