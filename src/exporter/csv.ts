// src/exporter/csv.ts
import { createObjectCsvWriter } from 'csv-writer';
import path from 'path';
import fs from 'fs';
import { Property } from '../types/property';
import { logger } from '../utils/logger';
import { normalizeTitle } from '../utils/title-normalizer';

/**
 * Convert relative path to absolute path
 */
function toAbsolutePath(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }

  if (path.isAbsolute(relativePath)) {
    return relativePath;
  }
  return path.resolve(process.cwd(), relativePath);
}

function extractSecondCsvColumn(line: string): string | null {
  const match = line.match(/^[^,]*,(?:"((?:[^"]|"")*)"|([^,]*))/);
  if (!match) {
    return null;
  }

  const quotedValue = match[1];
  if (quotedValue !== undefined) {
    return quotedValue.replace(/""/g, '"');
  }

  return match[2] ?? null;
}

export async function exportToCsv(
  properties: Property[],
  outputPath: string
): Promise<void> {
  const dir = path.dirname(outputPath);
  const fileExists = fs.existsSync(outputPath);

  // Ensure directory exists
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const csvWriter = createObjectCsvWriter({
    path: outputPath,
    append: fileExists,
    header: [
      { id: 'id', title: 'ID' },
      { id: 'title', title: '标题' },
      { id: 'price', title: '月租价格 (EUR)' },
      { id: 'area', title: '面积 (m²)' },
      { id: 'rooms', title: '房间数' },
      { id: 'location', title: '位置' },
      { id: 'description', title: '描述' },
      { id: 'phone', title: '电话' },
      { id: 'screenshots', title: '截图' },
      { id: 'crawledAt', title: '抓取时间' },
    ],
  });

  const records = properties.map(p => ({
    id: p.id,
    title: p.title,
    price: p.price,
    area: p.area,
    rooms: p.rooms,
    location: p.location,
    description: p.description,
    phone: p.phone,
    screenshots: p.screenshots.map(s => toAbsolutePath(s)).join(';'),
    crawledAt: p.crawledAt.toISOString(),
  }));

  await csvWriter.writeRecords(records);

  logger.info('CSV 导出完成', { path: outputPath, count: properties.length });
}

/**
 * Read existing CSV and extract crawled titles
 */
export function readCrawledTitles(csvPath: string): Set<string> {
  if (!fs.existsSync(csvPath)) {
    return new Set<string>();
  }

  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').slice(1); // Skip header

  const titles = new Set<string>();
  for (const line of lines) {
    if (line.trim()) {
      const title = extractSecondCsvColumn(line);
      if (title) {
        titles.add(normalizeTitle(title));
      }
    }
  }

  logger.info('读取已爬取房源', { path: csvPath, count: titles.size });
  return titles;
}