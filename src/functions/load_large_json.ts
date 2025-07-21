import chain from "stream-chain";
import { parser } from "stream-json";
import { streamValues } from "stream-json/streamers/StreamValues";
import * as fs from 'fs';

export async function loadLargeJson(filePath: string): Promise<Record<string, any>> {
  return new Promise(async(resolve, reject) => {
    const stats = ((await fs.statSync(filePath)).size) / (1024*1024);
    if (stats <= 500) {
      const content = await fs.readFileSync(filePath, 'utf-8');
      resolve(JSON.parse(content));
      return;
    }

    let data: any = {};

    const pipeline = chain([
      fs.createReadStream(filePath, { encoding: 'utf-8' }),
      parser({ jsonStreaming: true }),
      streamValues(),
    ]);

    pipeline.on('data', ({ key, value }) => {
      delete value.chickenPositions;
      data = value;
    });

    pipeline.on('end', () => {
      resolve(data); // Vracíme až po dokončení
    });

    pipeline.on('error', (err) => {
      reject(err);
    });
  });
}