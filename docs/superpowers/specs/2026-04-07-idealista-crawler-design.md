# Idealista Crawler Design

## Overview

An AI-powered crawler for extracting rental property data from the idealista mobile app using Midscene. The crawler runs daily, extracts property listings and details, captures screenshots with watermark removal, and exports data to CSV.

## Requirements Summary

- **Platform**: idealista mobile app (Android emulator + real Android phone)
- **Data scope**: Property list + detail pages
- **Output**: CSV files + screenshots (watermark removed)
- **Schedule**: Daily automated run
- **Scale**: Small scale (tens of properties)

## Architecture

### Project Structure

```
idealista-crawler/
├── config/
│   └── search.config.json      # Search criteria configuration
├── src/
│   ├── index.ts                # Entry point
│   ├── crawler/
│   │   ├── app.ts              # App launch and connection
│   │   ├── list.ts             # List page scraping
│   │   ├── detail.ts           # Detail page scraping + screenshots
│   │   └── navigation.ts       # Page navigation (AI operations)
│   ├── scheduler/
│   │   └── task.ts             # Scheduled task runner
│   ├── exporter/
│   │   └── csv.ts              # CSV export
│   ├── processor/
│   │   └── watermark.ts        # OpenCV watermark detection and removal
│   └── types/
│       └── property.ts         # Property data type definitions
├── output/
│   ├── csv/                    # CSV output files
│   ├── logs/                   # Runtime logs
│   └── screenshots/            # Screenshots organized by property ID
│       └── {property_id}/      # Each property in separate folder
│           ├── 01.png          # Watermark-removed images
│           ├── 02.png
│           └── ...
└── package.json
```

### Data Flow

```
Scheduled trigger → Launch App → Input city search → Scrape list → Iterate details
    ↓
Detail page: Extract fields + Scroll capture all images → Watermark removal → Return to list
    ↓
All properties scraped → Export CSV → Close App → Wait for next trigger
```

## Data Model

### Property Fields

```typescript
interface Property {
  id: string;              // Property ID
  title: string;           // Title
  price: number;           // Price (EUR)
  area: number;            // Area (m²)
  rooms: number;           // Number of rooms
  location: string;        // Location/address
  description: string;     // Description text
  phone: string;           // Landlord phone number
  screenshots: string[];   // Screenshot file paths
  crawledAt: Date;         // Crawl timestamp
}
```

## Configuration

### Search Configuration

```json
// config/search.config.json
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

### Environment Variables

```
CRON_SCHEDULE=0 8 * * *    # Daily at 8:00 AM
DEVICE_TYPE=emulator       # emulator or device
DEVICE_ID=                 # Device ID (for real device)
```

## AI Navigation Operations

### List Page Operations

```typescript
// Scroll to load more properties
await ai('向下滚动查看更多房源列表');
await ai('等待房源列表加载完成');

// Enter detail page
await ai('点击第一个房源卡片进入详情');
```

### Detail Page Operations

```typescript
// Extract information
const title = await ai('提取房源标题文字');
const price = await ai('提取房源价格');

// View landlord phone
await ai('点击查看房东联系方式按钮');
const phone = await ai('提取房东电话号码');

// View all images
await ai('点击进入图片画廊');
await ai('向左滑动查看下一张图片');
// Loop until all images captured
```

## Screenshot Process

```
Enter gallery → Screenshot current → Swipe next → Screenshot → ... → Exit gallery
    ↓
All screenshots → Watermark detection (OpenCV) → Remove watermark → Save to folder
```

### Watermark Removal Steps

1. Detect watermark region (color, position features)
2. Apply OpenCV inpaint algorithm to repair watermark area
3. Save processed image

## Error Handling

| Scenario | Handling Strategy |
|----------|-------------------|
| App launch failure | Retry 3 times, skip run if failed |
| Network timeout | Wait 10s, retry up to 3 times |
| Page loading stuck | AI detection + force refresh or back |
| Detail page inaccessible | Log failure, skip property, continue |
| Screenshot failure | Retry 2 times, skip image if failed |
| Watermark removal failure | Keep original, mark as unprocessed |
| App crash | Restart App, resume from last progress |

### Logging

- Record each run status (success/failure counts, duration)
- Failed properties logged separately for debugging
- Log files stored in `output/logs/`

## Tech Stack

| Module | Technology |
|--------|------------|
| Runtime | Node.js 18+ / TypeScript |
| App automation | Midscene (AI-driven) |
| App environment | Android emulator (Appium connection) |
| Scheduling | node-cron |
| CSV export | csv-writer |
| Watermark processing | OpenCV (opencv4nodejs or @techstark/opencv-js) |
| Image processing | sharp |
| Config management | dotenv + JSON config |

## Success Criteria

- Successfully extract all configured fields per property
- Capture all property images with watermark removed
- CSV output with complete data
- Daily automated runs without manual intervention
- Support both emulator and real device modes