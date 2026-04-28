import mysql, { Pool } from 'mysql2/promise';
import { Property } from '../types/property';
import { loadMySQLConfig, MySQLConfig } from '../types/storage';
import { logger } from '../utils/logger';

let pool: Pool | null = null;
const MAX_WRITE_RETRIES = 2;

/**
 * Get or create MySQL connection pool
 */
function getPool(config: MySQLConfig): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

function isRetryableConnectionError(error: unknown): boolean {
  const message = String(error).toLowerCase();
  return (
    message.includes('connection lost') ||
    message.includes('server closed the connection') ||
    message.includes('protocol_connection_lost') ||
    message.includes('econnreset') ||
    message.includes("can't add new command when connection is in closed state")
  );
}

async function resetPool(): Promise<void> {
  if (!pool) {
    return;
  }
  try {
    await pool.end();
  } catch {
    // Ignore close errors, pool will be recreated on next getPool call.
  } finally {
    pool = null;
  }
}

/**
 * Close connection pool
 */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info('MySQL connection pool closed');
  }
}

/**
 * Save properties to MySQL database
 * @param properties Array of properties to save
 * @returns Array of saved property IDs
 */
export async function saveProperties(properties: Property[]): Promise<string[]> {
  const config = loadMySQLConfig();

  if (!config.enabled) {
    logger.info('MySQL storage is disabled, skipping save');
    return [];
  }

  if (properties.length === 0) {
    logger.info('No properties to save to MySQL');
    return [];
  }

  logger.info('开始写入MySQL', { count: properties.length });

  const savedIds: string[] = [];

  try {
    for (const property of properties) {
      // Convert screenshots array to comma-separated string
      const screenshotsStr = property.screenshots.join(',');
      const crawledAtStr = property.crawledAt.toISOString().slice(0, 19).replace('T', ' ');

      const query = `
        INSERT INTO ${config.table}
        (id, title, price, area, rooms, location, description, phone, screenshots, crawled_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const values = [
        property.id,
        property.title,
        property.price,
        property.area,
        property.rooms,
        property.location,
        property.description,
        property.phone,
        screenshotsStr,
        crawledAtStr,
      ];

      let lastError: unknown = null;
      let inserted = false;

      for (let attempt = 1; attempt <= MAX_WRITE_RETRIES; attempt++) {
        try {
          const currentPool = getPool(config);
          await currentPool.execute(query, values);
          savedIds.push(property.id);
          inserted = true;
          logger.debug('房源写入成功', { id: property.id, title: property.title, attempt });
          break;
        } catch (error) {
          lastError = error;
          const retryable = isRetryableConnectionError(error);
          const hasRetry = attempt < MAX_WRITE_RETRIES;

          if (!retryable || !hasRetry) {
            break;
          }

          logger.warn('MySQL连接异常，准备重连后重试', {
            id: property.id,
            attempt,
            maxRetries: MAX_WRITE_RETRIES,
            error: String(error),
          });
          await resetPool();
        }
      }

      if (!inserted) {
        // Single record failure - log and continue
        logger.warn('房源写入失败', {
          id: property.id,
          title: property.title,
          retries: MAX_WRITE_RETRIES,
          error: String(lastError),
        });
      }
    }

    logger.info('MySQL写入完成', { count: savedIds.length, total: properties.length });

    return savedIds;
  } catch (error) {
    // Connection failure - throw to let caller handle
    logger.error('MySQL连接失败', { error: String(error) });
    throw error;
  }
}