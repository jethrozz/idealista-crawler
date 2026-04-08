# idealista-crawler

AI-powered crawler for extracting property data from the idealista Android app using Midscene AI.

## Features

- Automated property data extraction from idealista app
- AI-powered UI interaction using Midscene AI
- Configurable search filters (price, area, rooms)
- Screenshot capture with watermark removal
- CSV export of property data
- Scheduled crawling with cron

## Prerequisites

- Node.js 18+
- Android device or emulator with idealista app installed
- ADB (Android Debug Bridge) installed and accessible
- USB debugging enabled on device
- AI model API key (for Midscene AI)

## Setup

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd idealista-crawler
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create environment configuration:
   ```bash
   cp .env.example .env
   ```

4. Configure AI model for Midscene:
   ```bash
   export MIDSCENE_MODEL_NAME="your-model-name"
   export MIDSCENE_MODEL_API_KEY="your-api-key"
   export MIDSCENE_MODEL_BASE_URL="your-model-base-url"
   ```

5. Edit `.env` with your settings:
   ```
   CRON_SCHEDULE=0 8 * * *
   DEVICE_TYPE=emulator
   DEVICE_ID=
   ADB_PATH=/usr/local/bin/adb
   LOG_LEVEL=info
   ```

6. Configure search parameters in `config/search.config.json`:
   ```json
   {
     "city": "Madrid",
     "filters": {
       "priceMin": 500,
       "priceMax": 2000,
       "areaMin": 50,
       "roomsMin": 2
     },
     "propertyType": "rent",
     "maxResults": 50
   }
   ```

7. Build the project:
   ```bash
   npm run build
   ```

## Usage

### Run a single crawl

```bash
npm run crawl
# or
npx ts-node src/index.ts --once
```

### Start scheduled crawler

```bash
npm start
# or
node dist/index.js
```

The scheduler runs according to the `CRON_SCHEDULE` environment variable (default: daily at 8am).

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `CRON_SCHEDULE` | Cron schedule for automated crawls | `0 8 * * *` |
| `DEVICE_TYPE` | Device type: `emulator` or `device` | `emulator` |
| `DEVICE_ID` | Android device ID (empty for first available) | `` |
| `ADB_PATH` | Path to adb executable | `/usr/local/bin/adb` |
| `LOG_LEVEL` | Logging level: `debug`, `info`, `warn`, `error` | `info` |

### Midscene AI Configuration

| Variable | Description |
|----------|-------------|
| `MIDSCENE_MODEL_NAME` | AI model name |
| `MIDSCENE_MODEL_API_KEY` | AI model API key |
| `MIDSCENE_MODEL_BASE_URL` | AI model base URL |
| `MIDSCENE_MODEL_FAMILY` | Model family (e.g., `qwen-vl`, `gpt-4-vision`) |

### Search Configuration (`config/search.config.json`)

| Field | Type | Description |
|-------|------|-------------|
| `city` | string | City to search in |
| `filters.priceMin` | number | Minimum price |
| `filters.priceMax` | number | Maximum price |
| `filters.areaMin` | number | Minimum area in square meters |
| `filters.roomsMin` | number | Minimum number of rooms |
| `propertyType` | string | `rent` or `sale` |
| `maxResults` | number | Maximum number of properties to crawl |

## Output

Each crawl session creates output under `output/`:

```
output/
  csv/
    properties-2024-01-15.csv  # Extracted property data
  screenshots/
    <property-id>/
      01.png                  # Screenshots with watermarks removed
      02.png
  logs/
    crawl-2024-01-15.log      # Daily log files
```

### CSV Output Format

| Column | Description |
|--------|-------------|
| `ID` | Unique identifier |
| `Title` | Property title |
| `Price (EUR)` | Price in EUR |
| `Area (m²)` | Area in square meters |
| `Rooms` | Number of rooms |
| `Location` | Property location |
| `Description` | Property description |
| `Phone` | Contact phone number |
| `Screenshots` | Semicolon-separated list of screenshot paths |
| `Crawled At` | Timestamp of extraction |

## Architecture

```
src/
  index.ts            # Main entry point
  scheduler/
    task.ts           # Cron scheduler
  crawler/
    index.ts          # Main orchestrator
    app.ts            # Device connection & app launch
    navigation.ts     # UI navigation
    list.ts           # List crawling
    detail.ts         # Property detail extraction
  processor/
    watermark.ts      # Screenshot processing
  exporter/
    csv.ts            # CSV export
  types/
    config.ts         # Configuration types
    property.ts       # Property data types
  utils/
    logger.ts         # Logging utility
    retry.ts          # Retry utility
```

## How It Works

1. **Connect to device** - Uses Midscene to connect to Android device via ADB
2. **Launch idealista** - Opens the idealista app
3. **Search properties** - Navigates to search and applies filters
4. **Crawl list** - Scrolls through property listings
5. **Extract details** - For each property, extracts all data fields
6. **Capture screenshots** - Takes screenshots of all property images
7. **Remove watermarks** - Processes screenshots to remove idealista watermarks
8. **Export CSV** - Saves all data to CSV file

## License

MIT