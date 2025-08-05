// Zillow Detail Scraper Constants

// Base URLs
const ZILLOW_BASE_URL = 'https://www.zillow.com';
const ZILLOW_SEARCH_URL = 'https://www.zillow.com/homes/for_sale/';

// CSS Selectors for data extraction
const SELECTORS = {
    // Basic property information
    ADDRESS: '[data-test="full-address"]',
    PRICE: '[data-test="home-price"]',
    PROPERTY_TYPE: '[data-test="home-type"]',
    ZPID: '[data-test="zpid"]',
    
    // Property details
    BED_BATH_SQFT: '[data-test="bed-bath-sqft-fact-container"]',
    BEDROOMS: '[data-test="bed-bath-sqft-fact-container"] [data-test="bed"]',
    BATHROOMS: '[data-test="bed-bath-sqft-fact-container"] [data-test="bath"]',
    SQUARE_FEET: '[data-test="bed-bath-sqft-fact-container"] [data-test="sqft"]',
    
    // Property features
    YEAR_BUILT: '[data-test="year-built"]',
    LOT_SIZE: '[data-test="lot-size"]',
    LIVING_AREA: '[data-test="living-area"]',
    
    // Agent information
    LISTING_AGENT: '[data-test="listing-agent-card"]',
    BROKER_NAME: '[data-test="broker-name"]',
    AGENT_NAME: '[data-test="agent-name"]',
    AGENT_PHONE: '[data-test="agent-phone"]',
    
    // Schools
    SCHOOLS: '[data-test="assigned-schools"]',
    SCHOOL_NAME: '[data-test="school-name"]',
    SCHOOL_RATING: '[data-test="school-rating"]',
    
    // Tax history
    TAX_HISTORY: '[data-test="tax-history"]',
    TAX_YEAR: '[data-test="tax-year"]',
    TAX_AMOUNT: '[data-test="tax-amount"]',
    
    // Images
    IMAGES: '[data-test="property-image"]',
    IMAGE_URL: 'img[src*="zillow"]',
    
    // Property status indicators
    FOR_SALE_INDICATOR: '[data-test="for-sale"]',
    FOR_RENT_INDICATOR: '[data-test="for-rent"]',
    RECENTLY_SOLD_INDICATOR: '[data-test="recently-sold"]',
    
    // Building units
    BUILDING_UNITS: '[data-test="building-units"]',
    UNIT_DETAILS: '[data-test="unit-details"]',
    
    // Navigation
    NEXT_PAGE: '[data-test="next-page"]',
    PAGINATION: '[data-test="pagination"]',
    
    // Loading states
    LOADING: '[data-test="loading"]',
    CONTENT_LOADED: '[data-test="content-loaded"]'
};

// Alternative selectors for self-maintenance
const ALTERNATIVE_SELECTORS = {
    ADDRESS: [
        '[data-test="full-address"]',
        '.property-address',
        '.address',
        '[class*="address"]'
    ],
    PRICE: [
        '[data-test="home-price"]',
        '.price',
        '[class*="price"]',
        '.property-price'
    ],
    BEDROOMS: [
        '[data-test="bed"]',
        '.bedrooms',
        '[class*="bed"]',
        '.property-beds'
    ],
    BATHROOMS: [
        '[data-test="bath"]',
        '.bathrooms',
        '[class*="bath"]',
        '.property-baths'
    ]
};

// Request headers for anti-detection
const REQUEST_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Cache-Control': 'max-age=0'
};

// Retry configuration
const RETRY_OPTIONS = {
    maxRetries: 3,
    minDelay: 1000,
    maxDelay: 10000,
    backoffFactor: 2
};

// Performance thresholds
const PERFORMANCE_THRESHOLDS = {
    SUCCESS_RATE_MIN: 0.8,
    RESPONSE_TIME_MAX: 30000,
    ERROR_RATE_MAX: 0.2
};

// Property status mapping
const PROPERTY_STATUS = {
    FOR_SALE: 'FOR_SALE',
    FOR_RENT: 'FOR_RENT',
    RECENTLY_SOLD: 'RECENTLY_SOLD',
    AUTO_DETECT: 'AUTO_DETECT'
};

// Output formats
const OUTPUT_FORMATS = {
    JSON: 'JSON',
    CSV: 'CSV',
    EXCEL: 'EXCEL',
    XML: 'XML'
};

// Error types
const ERROR_TYPES = {
    SELECTOR_NOT_FOUND: 'SELECTOR_NOT_FOUND',
    PAGE_LOAD_TIMEOUT: 'PAGE_LOAD_TIMEOUT',
    RATE_LIMITED: 'RATE_LIMITED',
    NETWORK_ERROR: 'NETWORK_ERROR',
    PARSE_ERROR: 'PARSE_ERROR'
};

// Self-maintenance configuration
const SELF_MAINTENANCE_CONFIG = {
    SELECTOR_VALIDATION_INTERVAL: 100, // Check every 100 requests
    PERFORMANCE_MONITORING_INTERVAL: 50, // Monitor every 50 requests
    ALERT_THRESHOLD: 0.7, // Alert when success rate drops below 70%
    MAX_SELECTOR_ATTEMPTS: 3 // Try up to 3 alternative selectors
};

// Rate limiting
const RATE_LIMITING = {
    REQUESTS_PER_MINUTE: 30,
    DELAY_BETWEEN_REQUESTS: 2000,
    BURST_LIMIT: 5
};

module.exports = {
    ZILLOW_BASE_URL,
    ZILLOW_SEARCH_URL,
    SELECTORS,
    ALTERNATIVE_SELECTORS,
    REQUEST_HEADERS,
    RETRY_OPTIONS,
    PERFORMANCE_THRESHOLDS,
    PROPERTY_STATUS,
    OUTPUT_FORMATS,
    ERROR_TYPES,
    SELF_MAINTENANCE_CONFIG,
    RATE_LIMITING
}; 