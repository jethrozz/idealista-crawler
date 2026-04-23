import { describe, it, expect } from 'vitest';
import { loadQiniuConfig, isQiniuEnabled, QiniuConfig } from '../../src/types/storage';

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