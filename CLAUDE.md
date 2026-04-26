# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI-powered crawler for idealista property listings using Midscene (Android automation with AI-driven UI interaction). The crawler extracts rental property data from the idealista Android app, processes screenshots to remove watermarks, and exports results to CSV with optional cloud storage upload.

## Common Commands

```bash
# Build TypeScript
npm run build

# Run crawler once (immediate execution)
npm run crawl

# Run crawler in scheduler mode (continuous)
npm run dev

# Run tests
npm test
npm run test:watch

# Watermark testing
npm run test:watermark      # Full watermark test
npm run test:seedream       # Seedream/Doubao API test
npm run test:meitu          # Meitu API test
npm run test:glm            # GLM vision API test

# UI development (React frontend in ui/ directory)
cd ui && npm run dev
cd ui && npm run build
```

## Environment Setup

Required environment variables (see `.env.example`):
- `MIDSCENE_MODEL_API_KEY`, `MIDSCENE_MODEL_NAME`, `MIDSCENE_MODEL_BASE_URL` - Midscene AI model config for Android automation
- `DOUBAO_API_KEY`, `DOUBAO_ENDPOINT_ID` - Required for Seedream watermark removal (default strategy)
- `QINIU_*` variables - Optional, for cloud storage upload

Device requirements:
- Android device/emulator connected with idealista app installed
- ADB accessible at configured path

## Architecture

### Core Flow (src/index.ts → scheduler/task.ts → crawler/index.ts)

1. **Scheduler** (`src/scheduler/task.ts`) - Cron-based scheduling or one-time execution
2. **Crawler** (`src/crawler/index.ts`) - Orchestrates full crawl pipeline:
   - Connect to Android device via Midscene
   - Navigate to search results in idealista app
   - Extract property listings and details
   - Process screenshots (watermark removal)
   - Upload to cloud storage (optional)
   - Export to CSV

### Key Modules

**crawler/**
- `app.ts` - Device connection, app launch/terminate, screenshot capture
- `navigation.ts` - AI-driven UI navigation (search, scroll, enter detail, show phone)
- `list.ts` - List pagination, duplicate filtering, already-crawled title tracking
- `detail.ts` - Property data extraction (title, price, area, rooms, location, description, phone), gallery image capture (max 5)

**processor/**
- `watermark-config.ts` - Configuration for watermark removal strategies
- `watermark-unified.ts` - Unified processor supporting multiple strategies
- `watermark-seedream.ts` - Doubao/Seedream AI API (default strategy)
- `watermark-meitu.ts` - Meitu API (alternative)
- `watermark-glm.ts` - GLM vision detection + OpenCV inpainting (fallback)
- `watermark.ts` - OpenCV-based detection and inpainting

**exporter/csv.ts** - CSV export with Chinese headers, reads existing crawled titles to avoid duplicates

**storage/qiniu.ts** - Qiniu cloud upload (disabled by default)

### Configuration

- `config/search.config.json` - Search parameters (city, filters, maxResults)
- Environment variables via `.env` for API keys and device settings
- Watermark config loaded from env in `watermark-config.ts`, default strategy is `seedream`

### UI (ui/ directory)

React + Vite + Tailwind frontend for monitoring/control (separate package). The UI is designed to work with an Electron backend (currently deleted from git status).

## Data Flow

Property data extracted from idealista app → screenshots saved to `./output/screenshots/{uuid}/` → watermark removal → cloud upload (if enabled) → CSV export to `./output/csv/properties-{date}.csv`

## Midscene AI Interaction

The crawler uses Midscene's AI-driven Android automation. Key patterns:
- `agent.aiTap('description')` - AI identifies element by description
- `agent.aiQuery<T>('prompt')` - AI extracts structured data from screen
- `agent.aiBoolean('prompt')` - AI answers yes/no about screen state
- `agent.aiAct('action description')` - AI performs complex action
- `agent.aiScroll('target', options)` - AI-driven scrolling

Navigation prompts are in Chinese for better AI understanding of idealista's Spanish UI.