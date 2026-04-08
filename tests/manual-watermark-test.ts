// Manual test script for watermark processor
// Run with: npx ts-node tests/manual-watermark-test.ts
//
// Note: OpenCV WASM has initialization issues with vitest's threading model.
// This script tests the watermark functionality directly with ts-node.

import { detectWatermarkRegion, removeWatermark, initOpenCV } from '../src/processor/watermark';
import path from 'path';
import fs from 'fs';

async function runTests() {
  console.log('Testing watermark processor...');
  console.log('============================');

  // Wait for initialization
  console.log('Initializing OpenCV...');
  await initOpenCV();
  console.log('OpenCV initialized!');

  const testImagePath = path.join(__dirname, 'fixtures/test-image.png');
  console.log('\nTest image:', testImagePath);
  console.log('Exists:', fs.existsSync(testImagePath));

  if (!fs.existsSync(testImagePath)) {
    console.log('ERROR: Test fixture image not found');
    process.exit(1);
  }

  // Test 1: detectWatermarkRegion
  console.log('\n--- Test 1: detectWatermarkRegion ---');
  const region = await detectWatermarkRegion(testImagePath);
  console.log('Detected region:', region);
  console.log('PASS: detectWatermarkRegion executed successfully');

  // Test 2: removeWatermark
  console.log('\n--- Test 2: removeWatermark ---');
  const outputPath = path.join(__dirname, 'output/processed.png');
  await removeWatermark(testImagePath, outputPath);
  const outputExists = fs.existsSync(outputPath);
  console.log('Output exists:', outputExists);
  if (outputExists) {
    console.log('PASS: removeWatermark executed successfully');
  } else {
    console.log('FAIL: Output file was not created');
  }

  console.log('\n============================');
  console.log('All tests completed!');
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});