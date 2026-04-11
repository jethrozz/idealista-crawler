import { describe, it, expect, vi } from 'vitest';
import { detectWatermarksWithGLM, parseGLMResponse } from '../../src/processor/watermark-glm';

describe('detectWatermarksWithGLM', () => {
  it('should throw error when GLM API key is missing', async () => {
    await expect(detectWatermarksWithGLM('./tests/fixtures/04.png', {
      model: 'glm-4.6v-flash',
      apiKey: '',
      picgoApiKey: 'test-picgo-key',
      timeout: 30000,
    })).rejects.toThrow('API key is required');
  });

  it('should throw error when PicGo API key is missing', async () => {
    await expect(detectWatermarksWithGLM('./tests/fixtures/04.png', {
      model: 'glm-4.6v-flash',
      apiKey: 'test-key',
      picgoApiKey: '',
      timeout: 30000,
    })).rejects.toThrow('PicGo API key is required');
  });

  it('should throw error when image file does not exist', async () => {
    await expect(detectWatermarksWithGLM('./nonexistent.png', {
      model: 'glm-4.6v-flash',
      apiKey: 'test-key',
      picgoApiKey: 'test-picgo-key',
      timeout: 30000,
    })).rejects.toThrow('Image file not found');
  });
});

describe('parseGLMResponse', () => {
  it('should parse valid JSON array', () => {
    const response = '[{"x": 100, "y": 50, "width": 200, "height": 30}]';
    const result = parseGLMResponse(response, 800, 600);
    expect(result).toEqual([{ x: 100, y: 50, width: 200, height: 30 }]);
  });

  it('should parse empty array', () => {
    const result = parseGLMResponse('[]', 800, 600);
    expect(result).toEqual([]);
  });

  it('should clamp out-of-bounds coordinates', () => {
    const response = '[{"x": 900, "y": 50, "width": 200, "height": 30}]';
    const result = parseGLMResponse(response, 800, 600);
    expect(result[0].x).toBe(800);
    expect(result[0].width).toBe(0);
  });

  it('should handle markdown code blocks', () => {
    const response = '```json\n[{"x": 100, "y": 50, "width": 200, "height": 30}]\n```';
    const result = parseGLMResponse(response, 800, 600);
    expect(result).toEqual([{ x: 100, y: 50, width: 200, height: 30 }]);
  });

  it('should throw on invalid JSON', () => {
    expect(() => parseGLMResponse('not json', 800, 600)).toThrow('Failed to parse');
  });
});