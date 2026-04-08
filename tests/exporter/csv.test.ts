// tests/exporter/csv.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { exportToCsv } from '../../src/exporter/csv';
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
});