import { describe, it, expect } from 'vitest';
import { loadQiniuConfig, QiniuConfig } from '../../src/types/storage';

describe('loadQiniuConfig', () => {
  it('should load config from environment variables', () => {
    process.env.QINIU_ACCESS_KEY = 'test_access_key';
    process.env.QINIU_SECRET_KEY = 'test_secret_key';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com';

    const config = loadQiniuConfig();

    expect(config.accessKey).toBe('test_access_key');
    expect(config.secretKey).toBe('test_secret_key');
    expect(config.bucket).toBe('test_bucket');
    expect(config.domain).toBe('https://test.example.com');

    // Cleanup
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should throw error when required config is missing', () => {
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;

    expect(() => loadQiniuConfig()).toThrow('QINIU_ACCESS_KEY is required');
  });

  it('should throw error for invalid domain format', () => {
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'invalid-domain'; // No protocol

    expect(() => loadQiniuConfig()).toThrow('QINIU_DOMAIN must be a valid URL');

    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });
});