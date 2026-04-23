import { describe, it, expect, vi } from 'vitest';
import { retry, RetryOptions } from '../../src/utils/retry';

describe('retry', () => {
  it('should return result on first success', async () => {
    const fn = vi.fn().mockResolvedValue('success');
    const result = await retry(fn, { maxAttempts: 3, delayMs: 1000 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should retry on failure and succeed', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('fail 1'))
      .mockRejectedValueOnce(new Error('fail 2'))
      .mockResolvedValue('success');
    const result = await retry(fn, { maxAttempts: 3, delayMs: 100 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('should throw after max retries', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('always fail'));
    await expect(retry(fn, { maxAttempts: 2, delayMs: 100 })).rejects.toThrow('always fail');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('should use exponential backoff when enabled', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('fail 1'))
      .mockRejectedValueOnce(new Error('fail 2'))
      .mockResolvedValue('success');

    const options: RetryOptions = { maxAttempts: 3, delayMs: 100, exponentialBackoff: true, maxDelayMs: 500 };
    const result = await retry(fn, options);
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(3);
  });
});