const Apify = require('apify');
const { PuppeteerCrawler } = require('apify');
const Initialization = require('./initialization');
const PageHandler = require('./page-handler');
const { objectsToCsv } = require('./functions');

class ZillowDetailScraper {
    constructor() {
        this.initialization = new Initialization();
        this.pageHandler = null;
        this.dataset = null;
        this.keyValueStore = null;
        this.stats = {
            startTime: null,
            endTime: null,
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            totalDataItems: 0
        };
    }

    /**
     * Main execution function
     */
    async run() {
        try {
            console.log('🏠 Starting Zillow Detail Scraper...');
            this.stats.startTime = new Date();
            
            // Initialize the actor
            const initResult = await this.initialization.initialize();
            this.dataset = initResult.dataset;
            this.keyValueStore = await Apify.openKeyValueStore();
            
            // Create page handler
            this.pageHandler = new PageHandler(initResult.input, initResult.input.debugMode);
            
            // Save configuration
            await this.initialization.saveConfiguration();
            
            // Configure and run the crawler
            await this.runCrawler(initResult);
            
            // Generate final report
            await this.generateFinalReport();
            
            console.log('✅ Zillow Detail Scraper completed successfully');
            
        } catch (error) {
            console.error('❌ Zillow Detail Scraper failed:', error.message);
            await this.handleFatalError(error);
            throw error;
        }
    }

    /**
     * Configure and run the PuppeteerCrawler
     */
    async runCrawler(initResult) {
        const { input, requestQueue } = initResult;
        
        // Configure proxy
        const proxyConfig = this.pageHandler.proxyManager.getPuppeteerProxyConfig();
        
        // Create crawler
        const crawler = new PuppeteerCrawler({
            requestQueue,
            maxConcurrency: input.maxConcurrency,
            maxRequestRetries: input.maxRequestRetries,
            requestHandlerTimeoutSecs: input.requestTimeoutSecs,
            
            // Proxy configuration
            proxyConfiguration: proxyConfig,
            
            // Browser configuration
            launchContext: {
                launchOptions: {
                    headless: true,
                    args: [
                        '--no-sandbox',
                        '--disable-setuid-sandbox',
                        '--disable-dev-shm-usage',
                        '--disable-accelerated-2d-canvas',
                        '--no-first-run',
                        '--no-zygote',
                        '--disable-gpu',
                        '--disable-background-timer-throttling',
                        '--disable-backgrounding-occluded-windows',
                        '--disable-renderer-backgrounding',
                        '--disable-features=TranslateUI',
                        '--disable-ipc-flooding-protection'
                    ]
                }
            },
            
            // Request handler
            requestHandler: async ({ request, page, session }) => {
                this.stats.totalRequests++;
                
                const result = await this.pageHandler.handlePage({ request, page, session });
                
                if (result.success) {
                    this.stats.successfulRequests++;
                    await this.saveData(result.data);
                } else {
                    this.stats.failedRequests++;
                    console.error(`Request failed: ${result.error}`);
                }
                
                return result;
            },
            
            // Failed request handler
            failedRequestHandler: async ({ request, error }) => {
                console.error(`Request failed permanently: ${request.url}`, error.message);
                this.stats.failedRequests++;
            },
            
            // Session pool configuration
            sessionPoolOptions: {
                maxPoolSize: input.maxConcurrency * 2,
                sessionOptions: {
                    maxUsageCount: 50,
                    maxAgeSecs: 300
                }
            }
        });
        
        console.log('🤖 Starting crawler...');
        await crawler.run();
    }

    /**
     * Save extracted data to dataset
     */
    async saveData(data) {
        try {
            // Clean the data
            const cleanedData = this.cleanDataForOutput(data);
            
            // Save to dataset
            await this.dataset.pushData(cleanedData);
            this.stats.totalDataItems++;
            
            console.log(`💾 Saved data for: ${cleanedData.address || 'Unknown address'}`);
            
        } catch (error) {
            console.error('Failed to save data:', error.message);
        }
    }

    /**
     * Clean data for output
     */
    cleanDataForOutput(data) {
        // Remove null/undefined values
        const cleaned = {};
        
        for (const [key, value] of Object.entries(data)) {
            if (value !== null && value !== undefined && value !== '') {
                if (typeof value === 'object' && !Array.isArray(value)) {
                    const cleanedValue = this.cleanDataForOutput(value);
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
     * Generate final report and statistics
     */
    async generateFinalReport() {
        this.stats.endTime = new Date();
        const duration = this.stats.endTime - this.stats.startTime;
        
        // Get component statistics
        const pageStats = this.pageHandler.getPageStats();
        const maintenanceData = this.pageHandler.exportMaintenanceData();
        
        // Create final report
        const report = {
            timestamp: new Date().toISOString(),
            duration: {
                startTime: this.stats.startTime.toISOString(),
                endTime: this.stats.endTime.toISOString(),
                durationMs: duration,
                durationMinutes: Math.round(duration / 60000 * 100) / 100
            },
            statistics: {
                totalRequests: this.stats.totalRequests,
                successfulRequests: this.stats.successfulRequests,
                failedRequests: this.stats.failedRequests,
                successRate: this.stats.totalRequests > 0 ? 
                    (this.stats.successfulRequests / this.stats.totalRequests * 100).toFixed(2) + '%' : '0%',
                totalDataItems: this.stats.totalDataItems
            },
            components: pageStats,
            maintenance: maintenanceData,
            recommendations: this.generateRecommendations(pageStats)
        };
        
        // Save report to key-value store
        await this.keyValueStore.setValue('FINAL_REPORT', report);
        
        // Log summary
        console.log('\n📊 Final Report:');
        console.log(`⏱️  Duration: ${report.duration.durationMinutes} minutes`);
        console.log(`📈 Success Rate: ${report.statistics.successRate}`);
        console.log(`📊 Total Data Items: ${report.statistics.totalDataItems}`);
        console.log(`✅ Successful Requests: ${report.statistics.successfulRequests}`);
        console.log(`❌ Failed Requests: ${report.statistics.failedRequests}`);
        
        // Log recommendations
        if (report.recommendations.length > 0) {
            console.log('\n💡 Recommendations:');
            report.recommendations.forEach(rec => console.log(`- ${rec}`));
        }
    }

    /**
     * Generate recommendations based on performance
     */
    generateRecommendations(pageStats) {
        const recommendations = [];
        
        // Check success rate
        if (pageStats.errorHandler.successRate < 0.8) {
            recommendations.push('Success rate below 80% - consider reducing concurrency or adding delays');
        }
        
        // Check error patterns
        if (pageStats.errorHandler.errorCounts.SELECTOR_NOT_FOUND > 0) {
            recommendations.push('Selector errors detected - website structure may have changed');
        }
        
        if (pageStats.errorHandler.errorCounts.RATE_LIMITED > 0) {
            recommendations.push('Rate limiting detected - increase delays between requests');
        }
        
        // Check proxy performance
        if (pageStats.proxyManager.successRate < 0.8) {
            recommendations.push('Proxy success rate below 80% - consider using RESIDENTIAL proxy group');
        }
        
        // Check maintenance status
        if (pageStats.selfUpdater.needsMaintenance) {
            recommendations.push('Maintenance required - check selector updates and performance metrics');
        }
        
        return recommendations;
    }

    /**
     * Handle fatal errors
     */
    async handleFatalError(error) {
        try {
            const errorReport = {
                timestamp: new Date().toISOString(),
                error: {
                    message: error.message,
                    stack: error.stack,
                    name: error.name
                },
                statistics: this.stats,
                pageStats: this.pageHandler ? this.pageHandler.getPageStats() : null
            };
            
            await this.keyValueStore.setValue('ERROR_REPORT', errorReport);
            console.error('💾 Error report saved to key-value store');
            
        } catch (saveError) {
            console.error('Failed to save error report:', saveError.message);
        }
    }

    /**
     * Export data in different formats
     */
    async exportData(format = 'JSON') {
        try {
            const data = await this.dataset.getData();
            
            switch (format.toUpperCase()) {
                case 'CSV':
                    return this.exportAsCSV(data.items);
                case 'EXCEL':
                    return this.exportAsExcel(data.items);
                case 'XML':
                    return this.exportAsXML(data.items);
                default:
                    return data.items;
            }
            
        } catch (error) {
            console.error('Failed to export data:', error.message);
            throw error;
        }
    }

    /**
     * Export data as CSV
     */
    exportAsCSV(data) {
        if (!data || data.length === 0) {
            return '';
        }
        
        // Get all unique keys from all objects
        const allKeys = new Set();
        data.forEach(item => {
            Object.keys(item).forEach(key => allKeys.add(key));
        });
        
        const headers = Array.from(allKeys);
        return objectsToCsv(data, headers);
    }

    /**
     * Export data as Excel (simplified - would need xlsx library)
     */
    exportAsExcel(data) {
        // This would require the xlsx library
        console.warn('Excel export not implemented - returning JSON instead');
        return data;
    }

    /**
     * Export data as XML
     */
    exportAsXML(data) {
        if (!data || data.length === 0) {
            return '<?xml version="1.0" encoding="UTF-8"?><properties></properties>';
        }
        
        let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<properties>\n';
        
        data.forEach(item => {
            xml += '  <property>\n';
            for (const [key, value] of Object.entries(item)) {
                if (value !== null && value !== undefined) {
                    const safeKey = key.replace(/[^a-zA-Z0-9_]/g, '_');
                    const safeValue = String(value).replace(/[<>&]/g, char => {
                        const entities = { '<': '&lt;', '>': '&gt;', '&': '&amp;' };
                        return entities[char];
                    });
                    xml += `    <${safeKey}>${safeValue}</${safeKey}>\n`;
                }
            }
            xml += '  </property>\n';
        });
        
        xml += '</properties>';
        return xml;
    }
}

// Main execution
Apify.main(async () => {
    const scraper = new ZillowDetailScraper();
    await scraper.run();
});

module.exports = ZillowDetailScraper; 