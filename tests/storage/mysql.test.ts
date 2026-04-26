import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { saveProperties, closePool } from '../../src/storage/mysql';
import { Property, createProperty } from '../../src/types/property';

// Track mock behavior
const mockState = {
  shouldFail: false,
  shouldFailConnection: false,
  executedQueries: [] as string[],
  insertedRecords: [] as object[],
};

// Mock mysql2/promise module
// The module uses default export for mysql, so we need to return default
vi.mock('mysql2/promise', () => {
  return {
    default: {
      createPool: () => {
        // Connection failure should throw at pool creation time
        if (mockState.shouldFailConnection) {
          throw new Error('Connection failed');
        }
        return {
          execute: async (query: string, values: any[]) => {
            mockState.executedQueries.push(query);
            mockState.insertedRecords.push({ query, values });

            if (mockState.shouldFail) {
              throw new Error('Insert failed');
            }
            return [{ affectedRows: values.length }];
          },
          end: async () => {},
        };
      },
    },
  };
});

describe('saveProperties', () => {
  beforeEach(() => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    process.env.MYSQL_PORT = '3306';
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_password';
    process.env.MYSQL_DATABASE = 'test_db';
    process.env.MYSQL_TABLE = 'properties';
    mockState.shouldFail = false;
    mockState.shouldFailConnection = false;
    mockState.executedQueries = [];
    mockState.insertedRecords = [];
  });

  afterEach(async () => {
    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_PORT;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
    delete process.env.MYSQL_TABLE;
    mockState.executedQueries = [];
    mockState.insertedRecords = [];
    // Reset the pool so each test gets a fresh connection
    await closePool();
  });

  it('should insert properties to MySQL', async () => {
    const properties: Property[] = [
      createProperty({
        id: 'test-id-1',
        title: 'Test Property 1',
        price: 1000,
        area: 50,
        rooms: 2,
        location: 'Milano',
        description: 'Nice apartment',
        phone: '123456789',
        screenshots: ['https://cloud.url/1.png', 'https://cloud.url/2.png'],
        crawledAt: new Date('2026-04-26T10:00:00Z'),
      }),
      createProperty({
        id: 'test-id-2',
        title: 'Test Property 2',
        price: 2000,
        area: 80,
        rooms: 3,
        location: 'Roma',
        description: 'Spacious flat',
        phone: '987654321',
        screenshots: ['https://cloud.url/3.png'],
        crawledAt: new Date('2026-04-26T11:00:00Z'),
      }),
    ];

    await saveProperties(properties);

    expect(mockState.executedQueries.length).toBe(2);
    expect(mockState.executedQueries[0]).toContain('INSERT INTO properties');
  });

  it('should use correct table name from config', async () => {
    process.env.MYSQL_TABLE = 'custom_table';

    const properties: Property[] = [
      createProperty({
        id: 'test-id',
        title: 'Test',
        price: 500,
        area: 30,
        rooms: 1,
        location: 'Test Location',
        description: 'Test Desc',
        phone: '111111',
        screenshots: [],
        crawledAt: new Date(),
      }),
    ];

    await saveProperties(properties);

    expect(mockState.executedQueries[0]).toContain('INSERT INTO custom_table');
  });

  it('should join screenshots URLs with comma', async () => {
    const properties: Property[] = [
      createProperty({
        id: 'test-id',
        title: 'Test',
        price: 500,
        area: 30,
        rooms: 1,
        location: 'Test',
        description: 'Desc',
        phone: '111',
        screenshots: ['url1.png', 'url2.png', 'url3.png'],
        crawledAt: new Date(),
      }),
    ];

    await saveProperties(properties);

    const record = mockState.insertedRecords[0];
    const screenshotsValue = record.values[8]; // screenshots is 9th field
    expect(screenshotsValue).toBe('url1.png,url2.png,url3.png');
  });

  it('should return empty array when MySQL is disabled', async () => {
    process.env.MYSQL_ENABLED = 'false';

    const properties: Property[] = [
      createProperty({
        id: 'test-id',
        title: 'Test',
        price: 500,
        area: 30,
        rooms: 1,
        location: 'Test',
        description: 'Desc',
        phone: '111',
        screenshots: [],
        crawledAt: new Date(),
      }),
    ];

    const result = await saveProperties(properties);

    expect(result).toEqual([]);
    expect(mockState.executedQueries.length).toBe(0);
  });

  it('should throw error when connection fails', async () => {
    mockState.shouldFailConnection = true;

    const properties: Property[] = [
      createProperty({
        id: 'test-id',
        title: 'Test',
        price: 500,
        area: 30,
        rooms: 1,
        location: 'Test',
        description: 'Desc',
        phone: '111',
        screenshots: [],
        crawledAt: new Date(),
      }),
    ];

    await expect(saveProperties(properties)).rejects.toThrow('Connection failed');
  });
});