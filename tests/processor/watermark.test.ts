import { describe, it, expect, beforeAll } from 'vitest';
import path from 'path';
import fs from 'fs';

describe('watermark processor module', () => {
  const testImagePath = path.join(__dirname, '../fixtures/test-image.png');

  // Note: OpenCV WASM initialization has issues with vitest's threading
  // We only test module structure here. Actual functionality tests should be run
  // with ts-node: npx ts-node -e "(async () => { ... })()"

  it('should have watermark module file', () => {
    const modulePath = path.join(__dirname, '../../src/processor/watermark.ts');
    expect(fs.existsSync(modulePath)).toBe(true);
  });

  it('should have test fixture directory', () => {
    const fixturesDir = path.join(__dirname, '../fixtures');
    expect(fs.existsSync(fixturesDir)).toBe(true);
  });

  it('should have test fixture image', () => {
    expect(fs.existsSync(testImagePath)).toBe(true);
  });

  it('should have output directory', () => {
    const outputDir = path.join(__dirname, '../output');
    expect(fs.existsSync(outputDir)).toBe(true);
  });
});

describe('inpaintRegion', () => {
  const testImage = './tests/fixtures/04.png';
  const outputDir = './tests/output/test-inpaint';

  beforeAll(async () => {
    // Import initOpenCV dynamically to avoid issues
    const { initOpenCV } = await import('../../src/processor/watermark');
    await initOpenCV();
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  });

  it('should inpaint using telea method', async () => {
    const { inpaintRegion } = await import('../../src/processor/watermark');
    const outputPath = path.join(outputDir, 'telea-test.png');
    await inpaintRegion(testImage, [{ x: 0, y: 0, width: 100, height: 20 }], outputPath, 'telea', 5);
    expect(fs.existsSync(outputPath)).toBe(true);
  });

  it('should inpaint using ns method', async () => {
    const { inpaintRegion } = await import('../../src/processor/watermark');
    const outputPath = path.join(outputDir, 'ns-test.png');
    await inpaintRegion(testImage, [{ x: 0, y: 0, width: 100, height: 20 }], outputPath, 'ns', 5);
    expect(fs.existsSync(outputPath)).toBe(true);
  });

  it('should inpaint using blur method', async () => {
    const { inpaintRegion } = await import('../../src/processor/watermark');
    const outputPath = path.join(outputDir, 'blur-test.png');
    await inpaintRegion(testImage, [{ x: 0, y: 0, width: 100, height: 20 }], outputPath, 'blur', 5);
    expect(fs.existsSync(outputPath)).toBe(true);
  });

  it('should handle empty regions array', async () => {
    const { inpaintRegion } = await import('../../src/processor/watermark');
    const outputPath = path.join(outputDir, 'empty-test.png');
    await inpaintRegion(testImage, [], outputPath, 'telea', 5);
    expect(fs.existsSync(outputPath)).toBe(true);
  });
});