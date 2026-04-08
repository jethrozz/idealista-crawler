# idealista-crawler

AI-powered crawler for extracting property data from the idealista Android app using Appium and Midscene AI.

## Features

- Automated property data extraction from idealista app
- AI-powered UI interaction using Midscene AI
- Configurable search filters (price, area, rooms)
- Screenshot capture with watermark removal
- CSV export of property data
- Scheduled crawling with cron
- Graceful shutdown handling

## Prerequisites

- Node.js 18+
- Android device or emulator with idealista app installed
- Appium server running on localhost:4723
- ADB (Android Debug Bridge) installed and accessible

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

4. Edit `.env` with your settings:
   ```
   CRON_SCHEDULE=0 8 * * *
   DEVICE_TYPE=emulator
   DEVICE_ID=
   ADB_PATH=/usr/local/bin/adb
   APPIUM_URL=http://localhost:4723
   LOG_LEVEL=info
   ```

5. Configure search parameters in `config/search.config.json`:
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

6. Build the project:
   ```bash
   npm run build
   ```

## Usage

### Run a single crawl

```bash
npm run crawl
# or
node dist/index.js --once
```

### Start scheduled crawler

```bash
npm start
# or
node dist/index.js
```

The scheduler runs according to the `CRON_SCHEDULE` environment variable (default: daily at 8am).

### Development mode

```bash
npm run dev -- --once
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `CRON_SCHEDULE` | Cron schedule for automated crawls | `0 8 * * *` |
| `DEVICE_TYPE` | Device type: `emulator` or `device` | `emulator` |
| `DEVICE_ID` | Android device ID (empty for first available) | `` |
| `ADB_PATH` | Path to adb executable | `/usr/local/bin/adb` |
| `APPIUM_URL` | Appium server URL | `http://localhost:4723` |
| `LOG_LEVEL` | Logging level: `debug`, `info`, `warn`, `error` | `info` |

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

Each crawl session creates a timestamped directory under `output/`:

```
output/
  2024-01-15T08-00-00-000Z/
    properties.csv        # Extracted property data
    screenshots/
      property_0/
        image_0.png      # Screenshots with watermarks removed
        image_1.png
      property_1/
        ...
  logs/
    crawl-2024-01-15.log  # Daily log files
```

### CSV Output Format

| Column | Description |
|--------|-------------|
| `id` | Unique identifier |
| `title` | Property title |
| `price` | Price in EUR |
| `area` | Area in square meters |
| `rooms` | Number of rooms |
| `location` | Property location |
| `description` | Property description |
| `phone` | Contact phone number |
| `screenshots` | Comma-separated list of screenshot paths |
| `crawledAt` | Timestamp of extraction |

## Testing

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## Architecture

```
src/
  index.ts            # Main entry point
  scheduler/
    task.ts           # Cron scheduler
  crawler/
    index.ts          # Main orchestrator
    app.ts            # Appium connection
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

## Error Handling

- Automatic retry on transient failures
- Graceful shutdown on SIGINT/SIGTERM
- Comprehensive error logging
- Recovery from navigation errors

## License

MIT