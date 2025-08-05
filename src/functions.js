const { ZILLOW_BASE_URL, ZILLOW_SEARCH_URL, PROPERTY_STATUS } = require('./constants');

/**
 * Parse and validate Zillow URL
 */
function parseZillowUrl(url) {
    try {
        const urlObj = new URL(url);
        
        // Validate it's a Zillow URL
        if (!urlObj.hostname.includes('zillow.com')) {
            throw new Error('Not a valid Zillow URL');
        }
        
        // Extract ZPID from URL if present
        const zpidMatch = url.match(/zpid[\/=](\d+)/i);
        const zpid = zpidMatch ? zpidMatch[1] : null;
        
        return {
            url: url,
            zpid: zpid,
            isValid: true,
            type: determineUrlType(url)
        };
    } catch (error) {
        return {
            url: url,
            zpid: null,
            isValid: false,
            error: error.message
        };
    }
}

/**
 * Determine the type of Zillow URL
 */
function determineUrlType(url) {
    if (url.includes('/homedetails/')) {
        return 'PROPERTY_DETAILS';
    } else if (url.includes('/homes/for_sale/')) {
        return 'SEARCH_RESULTS';
    } else if (url.includes('/homes/for_rent/')) {
        return 'RENTAL_SEARCH';
    } else if (url.includes('/homes/recently_sold/')) {
        return 'RECENTLY_SOLD';
    } else {
        return 'UNKNOWN';
    }
}

/**
 * Convert address to Zillow search URL
 */
function addressToSearchUrl(address, propertyStatus = 'FOR_SALE') {
    try {
        // Clean and encode address
        const cleanAddress = address.trim().replace(/\s+/g, ' ');
        const encodedAddress = encodeURIComponent(cleanAddress);
        
        // Determine search type based on property status
        let searchType = 'for_sale';
        switch (propertyStatus) {
            case PROPERTY_STATUS.FOR_RENT:
                searchType = 'for_rent';
                break;
            case PROPERTY_STATUS.RECENTLY_SOLD:
                searchType = 'recently_sold';
                break;
            default:
                searchType = 'for_sale';
        }
        
        return `${ZILLOW_SEARCH_URL}${searchType}/${encodedAddress}`;
    } catch (error) {
        console.error('Error converting address to URL:', error.message);
        return null;
    }
}

/**
 * Extract ZPID from various URL formats
 */
function extractZpidFromUrl(url) {
    const patterns = [
        /zpid[\/=](\d+)/i,
        /\/homedetails\/[^\/]+\/(\d+)/i,
        /property\/(\d+)/i
    ];
    
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) {
            return match[1];
        }
    }
    
    return null;
}

/**
 * Format price for display
 */
function formatPrice(price, currency = 'USD') {
    if (!price || isNaN(price)) {
        return null;
    }
    
    const formatter = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
    
    return formatter.format(price);
}

/**
 * Parse price from string
 */
function parsePrice(priceStr) {
    if (!priceStr) return null;
    
    // Remove currency symbols and commas
    const cleanPrice = priceStr.replace(/[$,€£¥]/g, '').replace(/,/g, '');
    
    // Extract numeric value
    const match = cleanPrice.match(/(\d+(?:\.\d+)?)/);
    return match ? parseInt(match[1], 10) : null;
}

/**
 * Parse number from string
 */
function parseNumber(numStr) {
    if (!numStr) return null;
    
    // Remove non-numeric characters except decimal point
    const cleanNum = numStr.replace(/[^\d.]/g, '');
    
    const match = cleanNum.match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : null;
}

/**
 * Parse square footage
 */
function parseSquareFeet(sqftStr) {
    if (!sqftStr) return null;
    
    // Handle various formats: "1,500 sq ft", "1500", "1.5k sq ft"
    const cleanStr = sqftStr.toLowerCase().replace(/\s+/g, '');
    
    // Handle "k" notation (e.g., "1.5k")
    if (cleanStr.includes('k')) {
        const match = cleanStr.match(/(\d+(?:\.\d+)?)k/);
        if (match) {
            return Math.round(parseFloat(match[1]) * 1000);
        }
    }
    
    // Handle regular numbers
    const match = cleanStr.match(/(\d+(?:,\d+)?)/);
    if (match) {
        return parseInt(match[1].replace(/,/g, ''), 10);
    }
    
    return null;
}

/**
 * Parse lot size
 */
function parseLotSize(lotSizeStr) {
    if (!lotSizeStr) return null;
    
    const cleanStr = lotSizeStr.toLowerCase();
    
    // Handle acres
    const acreMatch = cleanStr.match(/(\d+(?:\.\d+)?)\s*acres?/i);
    if (acreMatch) {
        return parseFloat(acreMatch[1]);
    }
    
    // Handle square feet
    const sqftMatch = cleanStr.match(/(\d+(?:,\d+)?)\s*sq\s*ft/i);
    if (sqftMatch) {
        return parseInt(sqftMatch[1].replace(/,/g, ''), 10);
    }
    
    // Handle just numbers (assume acres if small, sq ft if large)
    const numMatch = cleanStr.match(/(\d+(?:\.\d+)?)/);
    if (numMatch) {
        const num = parseFloat(numMatch[1]);
        return num < 100 ? num : num; // Could be either, return as is
    }
    
    return null;
}

/**
 * Clean and normalize address
 */
function cleanAddress(address) {
    if (!address) return null;
    
    return address
        .replace(/\s+/g, ' ')
        .replace(/,\s*,/g, ',')
        .replace(/^,\s*/, '')
        .replace(/\s*,$/, '')
        .trim();
}

/**
 * Extract state from address
 */
function extractState(address) {
    if (!address) return null;
    
    const statePattern = /,\s*([A-Z]{2})\s*(?:\d{5}|$)/;
    const match = address.match(statePattern);
    return match ? match[1] : null;
}

/**
 * Extract zip code from address
 */
function extractZipCode(address) {
    if (!address) return null;
    
    const zipPattern = /\b(\d{5}(?:-\d{4})?)\b/;
    const match = address.match(zipPattern);
    return match ? match[1] : null;
}

/**
 * Format date for display
 */
function formatDate(date, format = 'YYYY-MM-DD') {
    if (!date) return null;
    
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    
    return format
        .replace('YYYY', year)
        .replace('MM', month)
        .replace('DD', day);
}

/**
 * Calculate days between dates
 */
function daysBetween(date1, date2) {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) {
        return null;
    }
    
    const diffTime = Math.abs(d2 - d1);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Validate email format
 */
function isValidEmail(email) {
    if (!email) return false;
    
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailPattern.test(email);
}

/**
 * Validate phone number format
 */
function isValidPhone(phone) {
    if (!phone) return false;
    
    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');
    
    // Check if it's a valid US phone number (10 or 11 digits)
    return digits.length === 10 || digits.length === 11;
}

/**
 * Format phone number
 */
function formatPhone(phone) {
    if (!phone) return null;
    
    const digits = phone.replace(/\D/g, '');
    
    if (digits.length === 10) {
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    } else if (digits.length === 11 && digits[0] === '1') {
        return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
    }
    
    return phone; // Return original if can't format
}

/**
 * Generate unique ID
 */
function generateId(prefix = 'zillow') {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Deep clone object
 */
function deepClone(obj) {
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }
    
    if (obj instanceof Date) {
        return new Date(obj.getTime());
    }
    
    if (obj instanceof Array) {
        return obj.map(item => deepClone(item));
    }
    
    if (typeof obj === 'object') {
        const cloned = {};
        for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
                cloned[key] = deepClone(obj[key]);
            }
        }
        return cloned;
    }
    
    return obj;
}

/**
 * Remove null/undefined values from object
 */
function removeNullValues(obj) {
    const cleaned = {};
    
    for (const [key, value] of Object.entries(obj)) {
        if (value !== null && value !== undefined && value !== '') {
            if (typeof value === 'object' && !Array.isArray(value)) {
                const cleanedValue = removeNullValues(value);
                if (Object.keys(cleanedValue).length > 0) {
                    cleaned[key] = cleanedValue;
                }
            } else {
                cleaned[key] = value;
            }
        }
    }
    
    return cleaned;
}

/**
 * Convert object to CSV row
 */
function objectToCsvRow(obj, headers) {
    return headers.map(header => {
        const value = obj[header];
        if (value === null || value === undefined) {
            return '';
        }
        
        // Escape quotes and wrap in quotes if contains comma or quote
        const stringValue = String(value);
        if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
            return `"${stringValue.replace(/"/g, '""')}"`;
        }
        
        return stringValue;
    }).join(',');
}

/**
 * Convert array of objects to CSV
 */
function objectsToCsv(data, headers = null) {
    if (!data || data.length === 0) {
        return '';
    }
    
    // Auto-generate headers if not provided
    if (!headers) {
        headers = Object.keys(data[0]);
    }
    
    const csvRows = [
        headers.join(','), // Header row
        ...data.map(obj => objectToCsvRow(obj, headers))
    ];
    
    return csvRows.join('\n');
}

/**
 * Sleep utility
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry function with exponential backoff
 */
async function retry(fn, maxRetries = 3, baseDelay = 1000) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            if (attempt === maxRetries) {
                throw error;
            }
            
            const delay = baseDelay * Math.pow(2, attempt - 1);
            console.log(`Attempt ${attempt} failed, retrying in ${delay}ms...`);
            await sleep(delay);
        }
    }
}

/**
 * Debounce function
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Throttle function
 */
function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

module.exports = {
    parseZillowUrl,
    determineUrlType,
    addressToSearchUrl,
    extractZpidFromUrl,
    formatPrice,
    parsePrice,
    parseNumber,
    parseSquareFeet,
    parseLotSize,
    cleanAddress,
    extractState,
    extractZipCode,
    formatDate,
    daysBetween,
    isValidEmail,
    isValidPhone,
    formatPhone,
    generateId,
    deepClone,
    removeNullValues,
    objectToCsvRow,
    objectsToCsv,
    sleep,
    retry,
    debounce,
    throttle
}; 