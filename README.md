# Zillow Detail Scraper

A robust and self-maintaining Apify actor for extracting comprehensive property details from Zillow. This actor supports multiple input sources, anti-detection measures, and automatic maintenance capabilities.

## Features

- **Multiple Input Sources**: Extract data from Zillow URLs, physical addresses, or dataset IDs
- **Property Status Support**: Auto-detect or specify property status (FOR_SALE, RECENTLY_SOLD, FOR_RENT)
- **Building Units**: Optional extraction of building unit details
- **Multiple Output Formats**: JSON, CSV, Excel, and XML
- **Anti-Detection**: Residential proxies, user agent rotation, stealth mode
- **Self-Maintenance**: Automatic selector updates and performance monitoring
- **Error Recovery**: Robust retry logic with exponential backoff
- **Performance Monitoring**: Real-time success rate and response time tracking

## Installation

### Prerequisites

- Node.js 18+
- Apify CLI (for local development)
- Docker (for containerized deployment)

### Local Development

```bash
# Clone the repository
git clone <repository-url>
cd zillow-detail-scraper

# Install dependencies
npm install

# Run tests
npm test

# Start the actor locally
npm start
```

### Apify Deployment

```bash
# Deploy to Apify
apify deploy

# Or deploy with specific build tag
apify deploy --build-tag v1.0.0
```

## Usage

### Input Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `startUrls` | Array | No | List of Zillow property URLs |
| `addresses` | Array | No | List of physical addresses to search |
| `searchResultsDatasetId` | String | No | Dataset ID containing search results |
| `propertyStatus` | String | No | Property status filter (FOR_SALE, RECENTLY_SOLD, FOR_RENT) |
| `extractBuildingUnits` | Boolean | No | Extract building unit details (default: false) |
| `proxyConfiguration` | Object | No | Proxy settings configuration |
| `maxRequestRetries` | Number | No | Maximum retry attempts (default: 3) |
| `debugMode` | Boolean | No | Enable debug mode (default: false) |
| `maxConcurrency` | Number | No | Maximum concurrent requests (default: 10) |
| `requestTimeoutSecs` | Number | No | Request timeout in seconds (default: 30) |
| `outputFormat` | String | No | Output format (JSON, CSV, EXCEL, XML) |

### Example Input

```json
{
  "startUrls": [
    "https://www.zillow.com/homedetails/123-Main-St-Anytown-CA-12345_zpid/"
  ],
  "addresses": [
    "123 Main St, Anytown, CA 12345"
  ],
  "propertyStatus": "FOR_SALE",
  "extractBuildingUnits": false,
  "proxyConfiguration": {
    "useApifyProxy": true,
    "apifyProxyGroups": ["RESIDENTIAL"],
    "apifyProxyCountry": "US"
  },
  "maxRequestRetries": 3,
  "debugMode": false,
  "maxConcurrency": 10,
  "requestTimeoutSecs": 30,
  "outputFormat": "JSON"
}
```

### Output Format

The actor extracts the following property details:

```json
{
  "zpid": "12345678",
  "address": "123 Main St, Anytown, CA 12345",
  "price": 500000,
  "propertyType": "Single Family",
  "bedrooms": 3,
  "bathrooms": 2,
  "squareFeet": 1500,
  "yearBuilt": 1990,
  "lotSize": "0.25 acres",
  "livingArea": 1500,
  "listingAgent": {
    "name": "John Doe",
    "phone": "(555) 123-4567",
    "email": "john.doe@example.com"
  },
  "brokerName": "ABC Realty",
  "features": ["Central Air", "Garage", "Fireplace"],
  "schools": [
    {
      "name": "Anytown Elementary",
      "rating": 8,
      "distance": "0.5 miles"
    }
  ],
  "taxHistory": [
    {
      "year": 2023,
      "amount": 4500,
      "assessment": 450000
    }
  ],
  "images": [
    "https://photos.zillowstatic.com/example1.jpg"
  ],
  "propertyStatus": "FOR_SALE",
  "scrapedAt": "2024-01-15T10:30:00Z"
}
```

## Configuration

### Proxy Configuration

```json
{
  "proxyConfiguration": {
    "useApifyProxy": true,
    "apifyProxyGroups": ["RESIDENTIAL"],
    "apifyProxyCountry": "US",
    "newUrlFunction": "https://proxy.apify.com/?session=random"
  }
}
```

### Self-Maintenance Settings

The actor automatically monitors performance and triggers maintenance when:

- Success rate drops below 80%
- Average response time exceeds 30 seconds
- Error rate exceeds 20%
- Selector failures exceed 10%

### Error Handling

The actor implements comprehensive error handling:

- **Retry Logic**: Exponential backoff with configurable retries
- **Error Classification**: Categorizes errors (network, parsing, blocking, etc.)
- **Screenshot Capture**: Debug mode captures error screenshots
- **Error Statistics**: Tracks error patterns and provides recommendations

## Architecture

### Core Components

1. **Initialization** (`src/initialization.js`): Sets up the actor environment
2. **PageHandler** (`src/page-handler.js`): Main request processing logic
3. **DataExtractor** (`src/utils/data-extractor.js`): Property data extraction
4. **ErrorHandler** (`src/utils/error-handler.js`): Error management and retry logic
5. **ProxyManager** (`src/utils/proxy-manager.js`): Proxy configuration and anti-detection
6. **SelfUpdater** (`src/utils/self-updater.js`): Performance monitoring and maintenance
7. **Functions** (`src/functions.js`): Utility functions and data processing

### File Structure

```
zillow-detail-scraper/
├── .actor/
│   └── actor.json
├── src/
│   ├── main.js
│   ├── initialization.js
│   ├── page-handler.js
│   ├── functions.js
│   └── utils/
│       ├── data-extractor.js
│       ├── error-handler.js
│       ├── proxy-manager.js
│       └── self-updater.js
├── test/
│   └── test-scraper.js
├── package.json
├── INPUT_SCHEMA.json
├── Dockerfile
├── apify.json
└── README.md
```

## Development

### Running Tests

```bash
# Run all tests
npm test

# Run specific test
node test/test-scraper.js
```

### Local Testing

```bash
# Test with sample data
node test/test-scraper.js

# Test individual components
node -e "require('./test/test-scraper').testComponents()"
```

### Debugging

Enable debug mode in the input to get detailed logs and error screenshots:

```json
{
  "debugMode": true
}
```

## Performance Optimization

### Concurrency Settings

- **Low Volume**: 1-5 concurrent requests
- **Medium Volume**: 5-15 concurrent requests
- **High Volume**: 15-25 concurrent requests (with residential proxies)

### Rate Limiting

The actor implements intelligent rate limiting:

- Random delays between requests (1-3 seconds)
- Exponential backoff on rate limit errors
- Proxy rotation on blocking
- Request spacing based on response times

## Troubleshooting

### Common Issues

1. **Selector Failures**: The actor automatically tries alternative selectors
2. **Rate Limiting**: Enable residential proxies and reduce concurrency
3. **Blocking**: Rotate proxies and add delays
4. **Timeout Errors**: Increase `requestTimeoutSecs` and reduce concurrency

### Debug Mode

Enable debug mode to get detailed information:

- Error screenshots saved to `error-*.png`
- Detailed request/response logs
- Performance metrics
- Selector validation results

## Maintenance

### Automatic Maintenance

The actor performs automatic maintenance:

- **Selector Updates**: Detects failing selectors and uses alternatives
- **Performance Tuning**: Adjusts retry strategies and concurrency
- **Error Analysis**: Identifies patterns and provides recommendations
- **Health Monitoring**: Tracks success rates and response times

### Manual Maintenance

Review the following files for updates:

- `src/constants.js`: CSS selectors and configuration
- `src/utils/data-extractor.js`: Data extraction logic
- `src/utils/proxy-manager.js`: Anti-detection measures

## License

Apache 2.0

## Support

For issues and questions:

1. Check the troubleshooting section
2. Review error logs in debug mode
3. Test with a single URL first
4. Verify proxy configuration
5. Check Zillow's terms of service compliance

## Changelog

### v1.0.0
- Initial release
- Core scraping functionality
- Self-maintenance capabilities
- Anti-detection measures
- Multiple output formats
- Comprehensive error handling 