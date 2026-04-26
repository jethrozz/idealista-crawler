import { describe, it, expect } from 'vitest';
import { loadQiniuConfig, isQiniuEnabled, QiniuConfig, isMySQLEnabled, loadMySQLConfig, MySQLConfig } from '../../src/types/storage';

describe('isQiniuEnabled', () => {
  it('should return false when QINIU_ENABLED is not set', () => {
    delete process.env.QINIU_ENABLED;
    expect(isQiniuEnabled()).toBe(false);
  });

  it('should return false when QINIU_ENABLED is false', () => {
    process.env.QINIU_ENABLED = 'false';
    expect(isQiniuEnabled()).toBe(false);
    delete process.env.QINIU_ENABLED;
  });

  it('should return true when QINIU_ENABLED is true', () => {
    process.env.QINIU_ENABLED = 'true';
    expect(isQiniuEnabled()).toBe(true);
    delete process.env.QINIU_ENABLED;
  });
});

describe('loadQiniuConfig', () => {
  it('should return disabled config when QINIU_ENABLED is false', () => {
    process.env.QINIU_ENABLED = 'false';
    process.env.QINIU_ACCESS_KEY = '';
    process.env.QINIU_SECRET_KEY = '';
    process.env.QINIU_BUCKET = '';
    process.env.QINIU_DOMAIN = '';

    const config = loadQiniuConfig();

    expect(config.enabled).toBe(false);
    expect(config.accessKey).toBe('');

    // Cleanup
    delete process.env.QINIU_ENABLED;
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should load and validate config when QINIU_ENABLED is true', () => {
    process.env.QINIU_ENABLED = 'true';
    process.env.QINIU_ACCESS_KEY = 'test_access_key';
    process.env.QINIU_SECRET_KEY = 'test_secret_key';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com';

    const config = loadQiniuConfig();

    expect(config.enabled).toBe(true);
    expect(config.accessKey).toBe('test_access_key');
    expect(config.secretKey).toBe('test_secret_key');
    expect(config.bucket).toBe('test_bucket');
    expect(config.domain).toBe('https://test.example.com');

    // Cleanup
    delete process.env.QINIU_ENABLED;
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should throw error when required config is missing and enabled', () => {
    process.env.QINIU_ENABLED = 'true';
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;

    expect(() => loadQiniuConfig()).toThrow('QINIU_ACCESS_KEY is required when QINIU_ENABLED=true');

    delete process.env.QINIU_ENABLED;
  });

  it('should throw error for invalid domain format when enabled', () => {
    process.env.QINIU_ENABLED = 'true';
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'invalid-domain'; // No protocol

    expect(() => loadQiniuConfig()).toThrow('QINIU_DOMAIN must be a valid URL');

    // Cleanup
    delete process.env.QINIU_ENABLED;
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should remove trailing slash from domain', () => {
    process.env.QINIU_ENABLED = 'true';
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com/';

    const config = loadQiniuConfig();
    expect(config.domain).toBe('https://test.example.com');

    // Cleanup
    delete process.env.QINIU_ENABLED;
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });
});

describe('isMySQLEnabled', () => {
  it('should return false when MYSQL_ENABLED is not set', () => {
    delete process.env.MYSQL_ENABLED;
    expect(isMySQLEnabled()).toBe(false);
  });

  it('should return false when MYSQL_ENABLED is false', () => {
    process.env.MYSQL_ENABLED = 'false';
    expect(isMySQLEnabled()).toBe(false);
    delete process.env.MYSQL_ENABLED;
  });

  it('should return true when MYSQL_ENABLED is true', () => {
    process.env.MYSQL_ENABLED = 'true';
    expect(isMySQLEnabled()).toBe(true);
    delete process.env.MYSQL_ENABLED;
  });
});

describe('loadMySQLConfig', () => {
  it('should return disabled config when MYSQL_ENABLED is false', () => {
    process.env.MYSQL_ENABLED = 'false';
    process.env.MYSQL_HOST = '';
    process.env.MYSQL_USER = '';

    const config = loadMySQLConfig();

    expect(config.enabled).toBe(false);

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_USER;
  });

  it('should load and validate config when MYSQL_ENABLED is true', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    process.env.MYSQL_PORT = '3306';
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_password';
    process.env.MYSQL_DATABASE = 'test_db';
    process.env.MYSQL_TABLE = 'properties';

    const config = loadMySQLConfig();

    expect(config.enabled).toBe(true);
    expect(config.host).toBe('localhost');
    expect(config.port).toBe(3306);
    expect(config.user).toBe('test_user');
    expect(config.password).toBe('test_password');
    expect(config.database).toBe('test_db');
    expect(config.table).toBe('properties');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_PORT;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
    delete process.env.MYSQL_TABLE;
  });

  it('should throw error when MYSQL_HOST is missing and enabled', () => {
    process.env.MYSQL_ENABLED = 'true';
    delete process.env.MYSQL_HOST;
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_pass';
    process.env.MYSQL_DATABASE = 'test_db';

    expect(() => loadMySQLConfig()).toThrow('MYSQL_HOST is required when MYSQL_ENABLED=true');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
  });

  it('should throw error when MYSQL_USER is missing and enabled', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    delete process.env.MYSQL_USER;
    process.env.MYSQL_PASSWORD = 'test_pass';
    process.env.MYSQL_DATABASE = 'test_db';

    expect(() => loadMySQLConfig()).toThrow('MYSQL_USER is required when MYSQL_ENABLED=true');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
  });

  it('should throw error when MYSQL_DATABASE is missing and enabled', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_pass';
    delete process.env.MYSQL_DATABASE;

    expect(() => loadMySQLConfig()).toThrow('MYSQL_DATABASE is required when MYSQL_ENABLED=true');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
  });

  it('should use default port 3306 when MYSQL_PORT is not set', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    delete process.env.MYSQL_PORT;
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_pass';
    process.env.MYSQL_DATABASE = 'test_db';
    process.env.MYSQL_TABLE = 'properties';

    const config = loadMySQLConfig();

    expect(config.port).toBe(3306);

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
    delete process.env.MYSQL_TABLE;
  });

  it('should use default table "properties" when MYSQL_TABLE is not set', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_pass';
    process.env.MYSQL_DATABASE = 'test_db';
    delete process.env.MYSQL_TABLE;

    const config = loadMySQLConfig();

    expect(config.table).toBe('properties');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
  });
});