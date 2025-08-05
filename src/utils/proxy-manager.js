const { REQUEST_HEADERS, RATE_LIMITING } = require('../constants');

class ProxyManager {
    constructor(proxyConfiguration = {}, debugMode = false) {
        this.proxyConfiguration = proxyConfiguration;
        this.debugMode = debugMode;
        this.proxyUsage = {};
        this.rateLimitTracker = {
            requests: [],
            blockedIPs: new Set()
        };
    }

    /**
     * Configure proxy settings for the crawler
     */
    configureProxy() {
        const config = {
            useApifyProxy: this.proxyConfiguration.useApifyProxy !== false,
            apifyProxyGroups: this.proxyConfiguration.apifyProxyGroups || ['RESIDENTIAL'],
            apifyProxyCountry: this.proxyConfiguration.apifyProxyCountry || 'US'
        };

        if (this.debugMode) {
            console.log('🔧 Proxy Configuration:', config);
        }

        return config;
    }

    /**
     * Get proxy configuration for Puppeteer
     */
    getPuppeteerProxyConfig() {
        const proxyConfig = this.configureProxy();
        
        if (!proxyConfig.useApifyProxy) {
            return null;
        }

        return {
            proxyUrl: `http://proxy-server.apify.com/?session=${this.generateSessionId()}`,
            proxyGroups: proxyConfig.apifyProxyGroups,
            proxyCountry: proxyConfig.apifyProxyCountry
        };
    }

    /**
     * Generate unique session ID for proxy
     */
    generateSessionId() {
        return `zillow-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Configure browser for anti-detection
     */
    async configureBrowser(page) {
        try {
            // Set user agent
            await page.setUserAgent(this.getRandomUserAgent());
            
            // Set viewport
            await page.setViewport({
                width: 1920,
                height: 1080,
                deviceScaleFactor: 1,
            });

            // Set extra headers
            await page.setExtraHTTPHeaders(this.getRequestHeaders());

            // Enable stealth mode
            await this.enableStealthMode(page);

            if (this.debugMode) {
                console.log('🔧 Browser configured for anti-detection');
            }
        } catch (error) {
            console.warn('Failed to configure browser:', error.message);
        }
    }

    /**
     * Enable stealth mode to avoid detection
     */
    async enableStealthMode(page) {
        try {
            // Override navigator properties
            await page.evaluateOnNewDocument(() => {
                // Override webdriver property
                Object.defineProperty(navigator, 'webdriver', {
                    get: () => undefined,
                });

                // Override plugins
                Object.defineProperty(navigator, 'plugins', {
                    get: () => [1, 2, 3, 4, 5],
                });

                // Override languages
                Object.defineProperty(navigator, 'languages', {
                    get: () => ['en-US', 'en'],
                });

                // Override permissions
                const originalQuery = window.navigator.permissions.query;
                window.navigator.permissions.query = (parameters) => (
                    parameters.name === 'notifications' ?
                        Promise.resolve({ state: Notification.permission }) :
                        originalQuery(parameters)
                );
            });

            // Add random delays to simulate human behavior
            await this.addHumanBehavior(page);

        } catch (error) {
            console.warn('Failed to enable stealth mode:', error.message);
        }
    }

    /**
     * Add human-like behavior to avoid detection
     */
    async addHumanBehavior(page) {
        try {
            // Random mouse movements
            await page.evaluateOnNewDocument(() => {
                const originalMouseEvent = MouseEvent;
                window.MouseEvent = function(type, init) {
                    if (init) {
                        init.movementX = Math.random() * 10 - 5;
                        init.movementY = Math.random() * 10 - 5;
                    }
                    return new originalMouseEvent(type, init);
                };
            });

            // Random scroll behavior
            await page.evaluateOnNewDocument(() => {
                const originalScroll = window.scroll;
                window.scroll = function(x, y) {
                    // Add small random delay
                    setTimeout(() => {
                        originalScroll.call(this, x, y);
                    }, Math.random() * 100);
                };
            });

        } catch (error) {
            console.warn('Failed to add human behavior:', error.message);
        }
    }

    /**
     * Get random user agent
     */
    getRandomUserAgent() {
        const userAgents = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/92.0.4515.107 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0'
        ];

        return userAgents[Math.floor(Math.random() * userAgents.length)];
    }

    /**
     * Get request headers for anti-detection
     */
    getRequestHeaders() {
        const headers = { ...REQUEST_HEADERS };
        
        // Add random accept language
        const languages = ['en-US,en;q=0.9', 'en-US,en;q=0.8', 'en,en-US;q=0.9,en;q=0.8'];
        headers['Accept-Language'] = languages[Math.floor(Math.random() * languages.length)];
        
        // Add random accept encoding
        const encodings = ['gzip, deflate, br', 'gzip, deflate', 'br, gzip, deflate'];
        headers['Accept-Encoding'] = encodings[Math.floor(Math.random() * encodings.length)];
        
        return headers;
    }

    /**
     * Track proxy usage for monitoring
     */
    trackProxyUsage(proxyInfo) {
        const proxyId = proxyInfo?.proxyUrl || 'unknown';
        this.proxyUsage[proxyId] = {
            requests: (this.proxyUsage[proxyId]?.requests || 0) + 1,
            lastUsed: new Date().toISOString(),
            success: proxyInfo?.success || false
        };
    }

    /**
     * Check rate limiting and implement delays
     */
    async checkRateLimiting() {
        const now = Date.now();
        const windowMs = 60000; // 1 minute window
        
        // Clean old requests
        this.rateLimitTracker.requests = this.rateLimitTracker.requests.filter(
            timestamp => now - timestamp < windowMs
        );
        
        // Check if we're approaching rate limit
        const requestsInWindow = this.rateLimitTracker.requests.length;
        const maxRequests = RATE_LIMITING.REQUESTS_PER_MINUTE;
        
        if (requestsInWindow >= maxRequests) {
            const delay = this.calculateRateLimitDelay(requestsInWindow, maxRequests);
            console.log(`⚠️ Rate limit approaching. Delaying for ${delay}ms`);
            await this.sleep(delay);
        }
        
        // Add current request to tracker
        this.rateLimitTracker.requests.push(now);
    }

    /**
     * Calculate delay based on rate limiting
     */
    calculateRateLimitDelay(currentRequests, maxRequests) {
        const baseDelay = RATE_LIMITING.DELAY_BETWEEN_REQUESTS;
        const ratio = currentRequests / maxRequests;
        
        if (ratio >= 0.9) {
            return baseDelay * 3; // Triple delay when approaching limit
        } else if (ratio >= 0.7) {
            return baseDelay * 2; // Double delay when getting close
        }
        
        return baseDelay;
    }

    /**
     * Handle rate limiting response
     */
    async handleRateLimit(page, response) {
        if (response.status() === 429) {
            console.warn('🚫 Rate limited detected');
            
            // Add to blocked IPs
            const clientIP = await this.getClientIP(page);
            if (clientIP) {
                this.rateLimitTracker.blockedIPs.add(clientIP);
            }
            
            // Implement exponential backoff
            const delay = this.calculateBackoffDelay();
            console.log(`⏳ Waiting ${delay}ms before retry`);
            await this.sleep(delay);
            
            return true; // Indicates rate limit was handled
        }
        
        return false;
    }

    /**
     * Get client IP address
     */
    async getClientIP(page) {
        try {
            const response = await page.goto('https://api.ipify.org?format=json');
            const text = await response.text();
            const data = JSON.parse(text);
            return data.ip;
        } catch (error) {
            console.warn('Failed to get client IP:', error.message);
            return null;
        }
    }

    /**
     * Calculate exponential backoff delay
     */
    calculateBackoffDelay() {
        const baseDelay = 5000; // 5 seconds
        const maxDelay = 60000; // 1 minute
        const backoffFactor = 2;
        
        // Get current retry count (simplified)
        const retryCount = this.rateLimitTracker.blockedIPs.size;
        
        const delay = Math.min(
            baseDelay * Math.pow(backoffFactor, retryCount),
            maxDelay
        );
        
        // Add jitter
        const jitter = Math.random() * 0.1 * delay;
        return delay + jitter;
    }

    /**
     * Rotate proxy if needed
     */
    async rotateProxy(page) {
        try {
            // Close current page and create new one with different proxy
            await page.close();
            
            // In a real implementation, you would create a new page with rotated proxy
            console.log('🔄 Rotating proxy...');
            
            return true;
        } catch (error) {
            console.error('Failed to rotate proxy:', error.message);
            return false;
        }
    }

    /**
     * Add random delay between requests
     */
    async addRandomDelay() {
        const minDelay = 1000; // 1 second
        const maxDelay = 5000; // 5 seconds
        const delay = Math.random() * (maxDelay - minDelay) + minDelay;
        
        if (this.debugMode) {
            console.log(`⏳ Adding random delay: ${delay.toFixed(0)}ms`);
        }
        
        await this.sleep(delay);
    }

    /**
     * Sleep utility
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Get proxy usage statistics
     */
    getProxyStats() {
        const totalRequests = Object.values(this.proxyUsage).reduce(
            (sum, usage) => sum + usage.requests, 0
        );
        
        const successfulRequests = Object.values(this.proxyUsage).reduce(
            (sum, usage) => sum + (usage.success ? usage.requests : 0), 0
        );
        
        return {
            totalRequests,
            successfulRequests,
            successRate: totalRequests > 0 ? successfulRequests / totalRequests : 0,
            blockedIPs: this.rateLimitTracker.blockedIPs.size,
            proxyUsage: { ...this.proxyUsage }
        };
    }

    /**
     * Reset proxy statistics
     */
    resetStats() {
        this.proxyUsage = {};
        this.rateLimitTracker = {
            requests: [],
            blockedIPs: new Set()
        };
    }

    /**
     * Validate proxy configuration
     */
    validateProxyConfig() {
        const issues = [];
        
        if (!this.proxyConfiguration.useApifyProxy && !this.proxyConfiguration.customProxy) {
            issues.push('No proxy configuration provided - requests may be blocked');
        }
        
        if (this.proxyConfiguration.apifyProxyGroups && 
            !this.proxyConfiguration.apifyProxyGroups.includes('RESIDENTIAL')) {
            issues.push('Consider using RESIDENTIAL proxy group for better success rate');
        }
        
        return {
            valid: issues.length === 0,
            issues
        };
    }

    /**
     * Get proxy recommendations
     */
    getProxyRecommendations() {
        const recommendations = [];
        const stats = this.getProxyStats();
        
        if (stats.successRate < 0.8) {
            recommendations.push('Consider using RESIDENTIAL proxy group');
        }
        
        if (stats.blockedIPs > 0) {
            recommendations.push('Some IPs are blocked - consider rotating proxies more frequently');
        }
        
        if (stats.totalRequests > 100 && stats.successRate < 0.9) {
            recommendations.push('Success rate below 90% - consider adjusting proxy settings');
        }
        
        return recommendations;
    }
}

module.exports = ProxyManager; 