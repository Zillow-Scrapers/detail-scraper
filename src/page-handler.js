const { SELECTORS, PROPERTY_STATUS } = require('./constants');
const DataExtractor = require('./utils/data-extractor');
const ErrorHandler = require('./utils/error-handler');
const ProxyManager = require('./utils/proxy-manager');
const SelfUpdater = require('./utils/self-updater');

class PageHandler {
    constructor(input, debugMode = false) {
        this.input = input;
        this.debugMode = debugMode;
        this.dataExtractor = new DataExtractor(debugMode);
        this.errorHandler = new ErrorHandler(debugMode);
        this.proxyManager = new ProxyManager(input.proxyConfiguration, debugMode);
        this.selfUpdater = new SelfUpdater(debugMode);
    }

    /**
     * Main page handler function
     */
    async handlePage({ request, page, session }) {
        const startTime = Date.now();
        const requestId = request.uniqueKey;
        
        console.log(`🔄 Processing: ${request.url}`);
        
        try {
            // Configure browser for anti-detection
            await this.proxyManager.configureBrowser(page);
            
            // Navigate to page
            await this.navigateToPage(page, request);
            
            // Wait for page to load
            await this.waitForPageLoad(page);
            
            // Check for rate limiting
            const response = await page.goto(request.url, { waitUntil: 'networkidle2' });
            if (await this.proxyManager.handleRateLimit(page, response)) {
                throw new Error('Rate limited - retrying with backoff');
            }
            
            // Detect property status if auto-detect is enabled
            if (this.input.propertyStatus === PROPERTY_STATUS.AUTO_DETECT) {
                await this.detectPropertyStatus(page, request);
            }
            
            // Extract property data
            const propertyData = await this.extractPropertyData(page, request);
            
            // Handle building units if requested
            if (this.input.extractBuildingUnits && propertyData.propertyType === 'Building') {
                const buildingUnits = await this.extractBuildingUnits(page, propertyData);
                propertyData.buildingUnits = buildingUnits;
            }
            
            // Calculate response time
            const responseTime = Date.now() - startTime;
            
            // Update performance monitoring
            await this.selfUpdater.monitorPerformance({
                success: true,
                responseTime,
                page
            });
            
            // Track proxy usage
            this.proxyManager.trackProxyUsage({ success: true });
            
            console.log(`✅ Successfully extracted data for: ${propertyData.address || request.url}`);
            
            return {
                success: true,
                data: propertyData,
                responseTime,
                requestId
            };
            
        } catch (error) {
            // Handle errors
            const errorResult = await this.errorHandler.handleError(error, {
                requestId,
                url: request.url,
                responseTime: Date.now() - startTime
            });
            
            // Capture error screenshot in debug mode
            if (this.debugMode) {
                await this.errorHandler.captureErrorScreenshot(page, error, {
                    requestId,
                    url: request.url
                });
            }
            
            // Update performance monitoring
            await this.selfUpdater.monitorPerformance({
                success: false,
                responseTime: Date.now() - startTime,
                errorType: this.errorHandler.classifyError(error),
                page
            });
            
            // Track proxy usage
            this.proxyManager.trackProxyUsage({ success: false });
            
            console.error(`❌ Failed to process ${request.url}:`, error.message);
            
            return {
                success: false,
                error: error.message,
                errorType: this.errorHandler.classifyError(error),
                shouldRetry: errorResult.shouldRetry,
                requestId
            };
        }
    }

    /**
     * Navigate to page with error handling
     */
    async navigateToPage(page, request) {
        try {
            // Add random delay before navigation
            await this.proxyManager.addRandomDelay();
            
            // Check rate limiting
            await this.proxyManager.checkRateLimiting();
            
            // Navigate to page
            await page.goto(request.url, {
                waitUntil: 'networkidle2',
                timeout: this.input.requestTimeoutSecs * 1000
            });
            
        } catch (error) {
            if (error.name === 'TimeoutError') {
                throw new Error(`Page load timeout after ${this.input.requestTimeoutSecs} seconds`);
            }
            throw error;
        }
    }

    /**
     * Wait for page to load completely
     */
    async waitForPageLoad(page) {
        try {
            // Wait for content to load
            await page.waitForSelector(SELECTORS.CONTENT_LOADED, {
                timeout: 10000
            }).catch(() => {
                // If content loaded selector not found, wait for any content
                return page.waitForFunction(() => {
                    return document.body && document.body.innerHTML.length > 1000;
                }, { timeout: 10000 });
            });
            
            // Wait for loading to complete
            await page.waitForFunction(() => {
                return !document.querySelector(SELECTORS.LOADING);
            }, { timeout: 5000 }).catch(() => {
                // Loading indicator might not exist, continue
            });
            
            // Add small delay to ensure dynamic content loads
            await page.waitForTimeout(2000);
            
        } catch (error) {
            console.warn('Page load wait timeout, continuing anyway:', error.message);
        }
    }

    /**
     * Detect property status from page content
     */
    async detectPropertyStatus(page, request) {
        try {
            const status = await page.evaluate(() => {
                // Check for status indicators in the page
                if (document.querySelector('[data-test="for-sale"]')) return 'FOR_SALE';
                if (document.querySelector('[data-test="for-rent"]')) return 'FOR_RENT';
                if (document.querySelector('[data-test="recently-sold"]')) return 'RECENTLY_SOLD';
                
                // Check URL patterns
                const url = window.location.href;
                if (url.includes('/for_sale/')) return 'FOR_SALE';
                if (url.includes('/for_rent/')) return 'FOR_RENT';
                if (url.includes('/recently_sold/')) return 'RECENTLY_SOLD';
                
                return 'UNKNOWN';
            });
            
            // Update request user data with detected status
            request.userData.detectedPropertyStatus = status;
            
            console.log(`🏠 Detected property status: ${status}`);
            
        } catch (error) {
            console.warn('Failed to detect property status:', error.message);
        }
    }

    /**
     * Extract property data from page
     */
    async extractPropertyData(page, request) {
        try {
            // Extract basic property data
            const propertyData = await this.dataExtractor.extractPropertyData(page, {
                url: request.url,
                requestId: request.uniqueKey
            });
            
            // Add request metadata
            propertyData.requestMetadata = {
                source: request.userData.source,
                originalAddress: request.userData.originalAddress,
                propertyStatus: request.userData.propertyStatus || request.userData.detectedPropertyStatus,
                extractBuildingUnits: request.userData.extractBuildingUnits,
                scrapedAt: new Date().toISOString()
            };
            
            // Validate extracted data
            this.validateExtractedData(propertyData);
            
            return propertyData;
            
        } catch (error) {
            console.error('Failed to extract property data:', error.message);
            throw error;
        }
    }

    /**
     * Extract building units for multi-unit properties
     */
    async extractBuildingUnits(page, propertyData) {
        try {
            console.log('🏢 Extracting building units...');
            
            const units = await page.evaluate(() => {
                const unitElements = document.querySelectorAll('[data-test="building-units"] [data-test="unit-details"]');
                return Array.from(unitElements).map(unit => {
                    return {
                        unitNumber: unit.querySelector('[data-test="unit-number"]')?.textContent?.trim(),
                        bedrooms: unit.querySelector('[data-test="unit-beds"]')?.textContent?.trim(),
                        bathrooms: unit.querySelector('[data-test="unit-baths"]')?.textContent?.trim(),
                        squareFeet: unit.querySelector('[data-test="unit-sqft"]')?.textContent?.trim(),
                        price: unit.querySelector('[data-test="unit-price"]')?.textContent?.trim(),
                        status: unit.querySelector('[data-test="unit-status"]')?.textContent?.trim()
                    };
                });
            });
            
            console.log(`✅ Extracted ${units.length} building units`);
            return units;
            
        } catch (error) {
            console.warn('Failed to extract building units:', error.message);
            return [];
        }
    }

    /**
     * Validate extracted data
     */
    validateExtractedData(data) {
        const errors = [];
        
        // Check for required fields
        if (!data.address) {
            errors.push('Missing address');
        }
        
        if (!data.zpid && !data.url) {
            errors.push('Missing ZPID and URL');
        }
        
        // Check for reasonable values
        if (data.price && (data.price < 1000 || data.price > 100000000)) {
            console.warn('Suspicious price value:', data.price);
        }
        
        if (data.bedrooms && (data.bedrooms < 0 || data.bedrooms > 20)) {
            console.warn('Suspicious bedroom count:', data.bedrooms);
        }
        
        if (data.bathrooms && (data.bathrooms < 0 || data.bathrooms > 20)) {
            console.warn('Suspicious bathroom count:', data.bathrooms);
        }
        
        if (errors.length > 0) {
            console.warn('Data validation warnings:', errors);
        }
    }

    /**
     * Handle pagination for search results
     */
    async handlePagination(page, request) {
        try {
            // Check if this is a search results page
            if (request.userData.urlType === 'SEARCH_RESULTS') {
                const hasNextPage = await page.$(SELECTORS.NEXT_PAGE);
                
                if (hasNextPage) {
                    console.log('📄 Found next page, will process pagination');
                    // In a real implementation, you would add the next page to the queue
                    return true;
                }
            }
            
            return false;
            
        } catch (error) {
            console.warn('Failed to handle pagination:', error.message);
            return false;
        }
    }

    /**
     * Handle CAPTCHA or blocking
     */
    async handleBlocking(page) {
        try {
            // Check for common blocking indicators
            const isBlocked = await page.evaluate(() => {
                const blockedIndicators = [
                    'captcha',
                    'blocked',
                    'access denied',
                    'too many requests',
                    'rate limit'
                ];
                
                const pageText = document.body.textContent.toLowerCase();
                return blockedIndicators.some(indicator => pageText.includes(indicator));
            });
            
            if (isBlocked) {
                console.warn('🚫 Page appears to be blocked');
                return true;
            }
            
            return false;
            
        } catch (error) {
            console.warn('Failed to check for blocking:', error.message);
            return false;
        }
    }

    /**
     * Get page statistics
     */
    getPageStats() {
        return {
            dataExtractor: this.dataExtractor.getExtractionStats(),
            errorHandler: this.errorHandler.getErrorStats(),
            proxyManager: this.proxyManager.getProxyStats(),
            selfUpdater: this.selfUpdater.getMaintenanceStatus()
        };
    }

    /**
     * Reset all statistics
     */
    resetStats() {
        this.dataExtractor.resetStats();
        this.errorHandler.resetCounters();
        this.proxyManager.resetStats();
        this.selfUpdater.reset();
    }

    /**
     * Export maintenance data
     */
    exportMaintenanceData() {
        return {
            timestamp: new Date().toISOString(),
            pageHandler: {
                dataExtractor: this.dataExtractor.getExtractionStats(),
                errorHandler: this.errorHandler.getErrorSummary(),
                proxyManager: this.proxyManager.getProxyRecommendations(),
                selfUpdater: this.selfUpdater.exportMaintenanceData()
            }
        };
    }
}

module.exports = PageHandler; 