// tests/exporter/csv.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { exportToCsv, readCrawledTitles } from '../../src/exporter/csv';
import { Property } from '../../src/types/property';
import fs from 'fs';
import path from 'path';

describe('csv exporter', () => {
  const outputDir = path.join(__dirname, '../output');
  const outputFile = path.join(outputDir, 'test-properties.csv');

  beforeEach(() => {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  });

  afterEach(() => {
    if (fs.existsSync(outputFile)) {
      fs.unlinkSync(outputFile);
    }
  });

  it('should export properties to CSV', async () => {
    const properties: Property[] = [
      {
        id: '123',
        title: 'Test Apartment',
        price: 1000,
        area: 80,
        rooms: 3,
        location: 'Madrid Center',
        description: 'Nice apartment',
        phone: '+34612345678',
        screenshots: ['img1.png'],
        crawledAt: new Date('2024-01-01'),
      },
    ];

    await exportToCsv(properties, outputFile);

    const content = fs.readFileSync(outputFile, 'utf-8');
    expect(content).toContain('Test Apartment');
    expect(content).toContain('1000');
    expect(content).toContain('Madrid Center');
  });

  it('should append to existing CSV instead of overwriting', async () => {
    const firstBatch: Property[] = [
      {
        id: '1',
        title: 'First Apartment',
        price: 1000,
        area: 60,
        rooms: 2,
        location: 'Milano',
        description: 'First',
        phone: '+39000000001',
        screenshots: ['first.png'],
        crawledAt: new Date('2026-04-28T08:00:00Z'),
      },
    ];

    const secondBatch: Property[] = [
      {
        id: '2',
        title: 'Second Apartment',
        price: 1200,
        area: 70,
        rooms: 3,
        location: 'Roma',
        description: 'Second',
        phone: '+39000000002',
        screenshots: ['second.png'],
        crawledAt: new Date('2026-04-28T09:00:00Z'),
      },
    ];

    await exportToCsv(firstBatch, outputFile);
    await exportToCsv(secondBatch, outputFile);

    const content = fs.readFileSync(outputFile, 'utf-8');
    expect(content).toContain('First Apartment');
    expect(content).toContain('Second Apartment');

    const lines = content.split('\n').filter(line => line.trim().length > 0);
    expect(lines.length).toBe(3); // header + 2 records
  });

  it('should keep remote screenshot URLs unchanged', async () => {
    const properties: Property[] = [
      {
        id: 'remote-1',
        title: 'Remote Screenshot Property',
        price: 900,
        area: 50,
        rooms: 2,
        location: 'Milano',
        description: 'Remote URL test',
        phone: '+39000000003',
        screenshots: ['https://example.com/a.png', 'http://example.com/b.png'],
        crawledAt: new Date('2026-04-28T10:00:00Z'),
      },
    ];

    await exportToCsv(properties, outputFile);

    const content = fs.readFileSync(outputFile, 'utf-8');
    expect(content).toContain('https://example.com/a.png;http://example.com/b.png');
    expect(content).not.toContain('/Users/');
  });

  it('should normalize punctuation when reading crawled titles', async () => {
    const rawCsv = [
      'ID,标题,月租价格 (EUR),面积 (m²),房间数,位置,描述,电话,截图,抓取时间',
      'id-1,"公寓, via Pasquale Fornari, 22!!!",1293,72,2,Milano,desc,123,img,2026-04-28T00:00:00.000Z',
    ].join('\n');

    fs.writeFileSync(outputFile, rawCsv, 'utf-8');

    const titles = readCrawledTitles(outputFile);
    expect(titles.has('公寓viapasqualefornari22')).toBe(true);
  });
});