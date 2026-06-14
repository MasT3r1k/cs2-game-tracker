import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import PQueue from 'p-queue';
import { downloadSaveDemo } from './download';
import { analyzeDemo, DemoSource, ExportFormat } from '@akiver/cs-demo-analyzer';
import { importMatchFromFile } from '../functions/import_match_from_file';
import { loadLargeJson } from '../functions/load_large_json';
import { Database } from '../database';

const QUEUE_FILE = path.join(__dirname, '../../data/match_queue.json');

export interface QueuedMatch {
  matchId: string;
  shareCode: string;
  type: string;
  url?: string;
  date: Date;
}

// Ensure the queue file exists
const initQueueFile = async () => {
  if (!existsSync(QUEUE_FILE)) {
    await fs.writeFile(QUEUE_FILE, JSON.stringify([]));
  }
};

export const readQueue = async (): Promise<QueuedMatch[]> => {
  await initQueueFile();
  const data = await fs.readFile(QUEUE_FILE, 'utf-8');
  return JSON.parse(data);
};

const writeQueue = async (queue: QueuedMatch[]) => {
  await fs.writeFile(QUEUE_FILE, JSON.stringify(queue, null, 2));
};

export const matchProcessingQueue = new PQueue({ concurrency: 1 });

export const addMatchesToQueue = async (matches: QueuedMatch[]) => {
  const queue = await readQueue();
  const existingIds = new Set(queue.map(m => m.matchId));
  
  let added = false;
  for (const match of matches) {
    if (!existingIds.has(match.matchId)) {
      queue.push(match);
      added = true;
    }
  }

  if (added) {
    await writeQueue(queue);
    // Trigger processing if not already running
    processNextInQueue();
  }
};

let isProcessing = false;

export const processNextInQueue = async () => {
  if (isProcessing) return;
  isProcessing = true;

  try {
    let queue = await readQueue();
    while (queue.length > 0) {
      const matchToProcess = queue[0];
      
      await matchProcessingQueue.add(async () => {
        try {
          console.log(`[Queue] Processing match ${matchToProcess.shareCode}`);
          
          // Check if already in DB
          const dbCheck = await Database("SELECT * FROM matches WHERE match_id = ? LIMIT 1", [matchToProcess.matchId]);
          if (dbCheck.length > 0) {
            console.log(`[Queue] Match ${matchToProcess.shareCode} already in DB. Skipping.`);
            return;
          }

          // 1. Download
          const dlMatch = {
            matchId: BigInt(matchToProcess.matchId),
            url: matchToProcess.url,
            date: new Date(matchToProcess.date),
            type: matchToProcess.type
          };
          
          console.log(`[Queue] Downloading demo...`);
          const { file } = await downloadSaveDemo(dlMatch);
          if (!file) throw new Error('Failed to download demo');

          const filePath = path.resolve(file).replace(/\\/g, '/');
          const outputFileName = path.basename(filePath).replace('.dem', '.json');
          const outputPath = path.join('.', outputFileName);

          // 2. Analyze
          if (!existsSync(outputPath)) {
            console.log(`[Queue] Analyzing demo...`);
            await new Promise<void>((resolve, reject) => {
              analyzeDemo({
                demoPath: filePath,
                outputFolderPath: '.',
                format: ExportFormat.JSON,
                source: DemoSource.Valve,
                analyzePositions: true,
                minify: false,
                onStderr: console.error,
                onEnd: () => resolve(),
              }).catch(reject);
            });
          }

          // 3. Import
          console.log(`[Queue] Importing to database...`);
          const data = await loadLargeJson(outputPath);
          await importMatchFromFile({ 
            matchId: matchToProcess.matchId, 
            sharecode: matchToProcess.shareCode, 
            type: matchToProcess.type 
          }, data);

          console.log(`[Queue] Successfully processed match ${matchToProcess.shareCode}`);

        } catch (err) {
          console.error(`[Queue] Error processing match ${matchToProcess.shareCode}:`, err);
        }
      });

      // Remove from queue after attempting process
      queue = await readQueue();
      queue.shift();
      await writeQueue(queue);
    }
  } finally {
    isProcessing = false;
  }
};

// Start processing any leftovers on boot
processNextInQueue();

export const syncMatchQueue = new PQueue({ concurrency: 1 });

export const scheduleMatchSync = async (steamId64: string, authCode: string, oldestShareCode: string) => {
  return syncMatchQueue.add(async () => {
    try {
      const { getAllUsersMatches } = require('./steam-gc');
      await getAllUsersMatches([{ steamId64, authCode, oldestShareCode }]);
    } catch(err) {
      console.error(`Failed to sync matches for ${steamId64}`, err);
    }
  });
};
