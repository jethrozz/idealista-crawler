import { describe, it, expect } from 'vitest';
import path from 'path';
import fs from 'fs';

describe('watermark-unified module structure', () => {
  it('should have watermark-unified module file', () => {
    const modulePath = path.join(__dirname, '../../src/processor/watermark-unified.ts');
    expect(fs.existsSync(modulePath)).toBe(true);
  });

  it('should have correct module imports', async () => {
    // Read the module file to verify imports
    const moduleContent = fs.readFileSync(
      path.join(__dirname, '../../src/processor/watermark-unified.ts'),
      'utf-8'
    );

    // Verify it imports from watermark-config
    expect(moduleContent).toContain('import { WatermarkConfig, validateConfig } from \'./watermark-config\'');

    // Verify it imports from watermark-glm
    expect(moduleContent).toContain('import { detectWatermarksWithGLM } from \'./watermark-glm\'');

    // Verify it imports from watermark
    expect(moduleContent).toContain('import { WatermarkRegion, inpaintRegion, detectIdealistaWatermarks, cropToContentArea, initOpenCV } from \'./watermark\'');

    // Verify it exports processWatermark
    expect(moduleContent).toContain('export async function processWatermark');

    // Verify it exports processFolderWithConfig
    expect(moduleContent).toContain('export async function processFolderWithConfig');
  });

  it('should have correct strategy handling logic', async () => {
    const moduleContent = fs.readFileSync(
      path.join(__dirname, '../../src/processor/watermark-unified.ts'),
      'utf-8'
    );

    // Verify opencv strategy handling
    expect(moduleContent).toContain('if (config.detectionStrategy === \'opencv\')');

    // Verify GLM fallback handling
    expect(moduleContent).toContain('glm-fallback-opencv');
    expect(moduleContent).toContain('fallback');
  });

  it('should have test fixture image', () => {
    const testImagePath = path.join(__dirname, '../fixtures/04.png');
    expect(fs.existsSync(testImagePath)).toBe(true);
  });
});