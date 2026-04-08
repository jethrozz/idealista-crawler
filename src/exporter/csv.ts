// src/exporter/csv.ts
import { createObjectCsvWriter } from 'csv-writer';
import path from 'path';
import fs from 'fs';
import { Property } from '../types/property';
import { logger } from '../utils/logger';

export async function exportToCsv(
  properties: Property[],
  outputPath: string
): Promise<void> {
  const dir = path.dirname(outputPath);

  // Ensure directory exists
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const csvWriter = createObjectCsvWriter({
    path: outputPath,
    header: [
      { id: 'id', title: 'ID' },
      { id: 'title', title: 'Title' },
      { id: 'price', title: 'Price (EUR)' },
      { id: 'area', title: 'Area (m²)' },
      { id: 'rooms', title: 'Rooms' },
      { id: 'location', title: 'Location' },
      { id: 'description', title: 'Description' },
      { id: 'phone', title: 'Phone' },
      { id: 'screenshots', title: 'Screenshots' },
      { id: 'crawledAt', title: 'Crawled At' },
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
    screenshots: p.screenshots.join(';'),
    crawledAt: p.crawledAt.toISOString(),
  }));

  await csvWriter.writeRecords(records);

  logger.info('CSV exported', { path: outputPath, count: properties.length });
}