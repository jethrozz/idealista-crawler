import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { uploadImage, uploadFolder } from '../../src/storage/qiniu';
import * as fs from 'fs';
import * as path from 'path';

// Track mock behavior - hoisted to module level for vi.mock
const mockState = {
  shouldFail: false,
  failUntilAttempt: 0,
  callCount: 0,
};

// Mock qiniu SDK
vi.mock('qiniu', () => {
  return {
    auth: {
      digest: {
        Mac: class MockMac {
          accessKey: string;
          secretKey: string;
          constructor(accessKey: string, secretKey: string) {
            this.accessKey = accessKey;
            this.secretKey = secretKey;
          }
        },
      },
    },
    rs: {
      PutPolicy: class MockPutPolicy {
        options: object;
        constructor(options: object) {
          this.options = options;
        }
        uploadToken(mac: object) {
          return 'mock-token';
        }
      },
    },
    form_up: {
      FormUploader: class MockFormUploader {
        putFile(
          token: string,
          key: string,
          filePath: string,
          options: object,
          callback: (err: Error | undefined, result: object) => void
        ) {
          // Access mock state from closure
          const state = mockState;
          state.callCount++;

          if (state.shouldFail && state.callCount < state.failUntilAttempt) {
            callback(new Error('Mock upload error'), undefined);
          } else if (state.shouldFail && state.failUntilAttempt === -1) {
            // Always fail mode
            callback(new Error('Mock upload error'), undefined);
          } else {
            // Simulate success
            callback(undefined, { key });
          }
        }
      },
    },
    conf: {
      ACCESS_KEY: '',
      SECRET_KEY: '',
    },
  };
});

describe('uploadImage', () => {
  beforeEach(() => {
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com';
    // Reset mock state
    mockState.shouldFail = false;
    mockState.failUntilAttempt = 0;
    mockState.callCount = 0;
  });

  afterEach(() => {
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should return cloud URL on successful upload', async () => {
    // Create a temporary test file
    const testFile = path.join(__dirname, 'test-image.png');
    fs.writeFileSync(testFile, 'fake image content');

    try {
      const result = await uploadImage(testFile, 'idealista/test-id/01.png');

      expect(result).toBe('https://test.example.com/idealista/test-id/01.png');
    } finally {
      // Cleanup
      fs.unlinkSync(testFile);
    }
  });

  it('should return null when file does not exist', async () => {
    const nonExistentFile = path.join(__dirname, 'non-existent-file.png');

    const result = await uploadImage(nonExistentFile, 'idealista/test-id/01.png');

    expect(result).toBeNull();
  });
});

describe('uploadFolder', () => {
  beforeEach(() => {
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com';
    // Reset mock state
    mockState.shouldFail = false;
    mockState.failUntilAttempt = 0;
    mockState.callCount = 0;
  });

  afterEach(() => {
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should upload all images in folder and return URLs', async () => {
    // Create test folder with images
    const testFolder = path.join(__dirname, 'test-folder');
    fs.mkdirSync(testFolder, { recursive: true });
    fs.writeFileSync(path.join(testFolder, '01.png'), 'image1');
    fs.writeFileSync(path.join(testFolder, '02.png'), 'image2');

    const results = await uploadFolder(testFolder);

    expect(results.length).toBe(2);
    expect(results[0]).toContain('https://test.example.com');
    expect(results[1]).toContain('https://test.example.com');

    // Cleanup
    fs.rmSync(testFolder, { recursive: true, force: true });
  });
});

describe('uploadImage retry mechanism', () => {
  beforeEach(() => {
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com';
    // Reset mock state
    mockState.shouldFail = false;
    mockState.failUntilAttempt = 0;
    mockState.callCount = 0;
  });

  afterEach(() => {
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should retry on failure and succeed after retries', async () => {
    // Configure mock to fail first 2 attempts, succeed on 3rd
    mockState.shouldFail = true;
    mockState.failUntilAttempt = 3; // Succeed when callCount >= 3

    const testFile = path.join(__dirname, 'test-retry.png');
    fs.writeFileSync(testFile, 'fake image content');

    try {
      const result = await uploadImage(testFile, 'idealista/test-id/retry.png');

      expect(result).toBe('https://test.example.com/idealista/test-id/retry.png');
      expect(mockState.callCount).toBe(3); // Should have retried 3 times
    } finally {
      fs.unlinkSync(testFile);
    }
  });

  it('should return null after max retries exhausted', async () => {
    // Configure mock to always fail
    mockState.shouldFail = true;
    mockState.failUntilAttempt = -1; // Always fail mode

    const testFile = path.join(__dirname, 'test-fail.png');
    fs.writeFileSync(testFile, 'fake image content');

    try {
      const result = await uploadImage(testFile, 'idealista/test-id/fail.png');

      expect(result).toBeNull();
      expect(mockState.callCount).toBe(3); // Should have tried 3 times (MAX_RETRIES)
    } finally {
      fs.unlinkSync(testFile);
    }
  });
});