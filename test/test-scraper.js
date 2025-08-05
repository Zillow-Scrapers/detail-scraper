const ZillowDetailScraper = require('../src/main');

/**
 * Test the Zillow Detail Scraper locally
 */
async function testScraper() {
    console.log('🧪 Testing Zillow Detail Scraper...');
    
    try {
        // Create test input
        const testInput = {
            startUrls: [
                'https://www.zillow.com/homedetails/123-Main-St-Anytown-CA-12345_zpid/'
            ],
            addresses: [
                '123 Main St, Anytown, CA 12345'
            ],
            propertyStatus: 'FOR_SALE',
            extractBuildingUnits: false,
            proxyConfiguration: {
                useApifyProxy: false, // Disable proxy for local testing
                apifyProxyGroups: ['RESIDENTIAL'],
                apifyProxyCountry: 'US'
            },
            maxRequestRetries: 2,
            debugMode: true,
            maxConcurrency: 1,
            requestTimeoutSecs: 30,
            outputFormat: 'JSON'
        };
        
        // Mock Apify environment for local testing
        global.Apify = {
            getInput: async () => testInput,
            openDataset: async () => ({
                pushData: async (data) => {
                    console.log('📊 Data saved:', JSON.stringify(data, null, 2));
                },
                getData: async () => ({ items: [] })
            }),
            openKeyValueStore: async () => ({
                setValue: async (key, value) => {
                    console.log(`💾 Saved to KV store (${key}):`, JSON.stringify(value, null, 2));
                },
                getValue: async (key) => null
            }),
            openRequestQueue: async () => ({
                addRequest: async (request) => {
                    console.log('📋 Request added to queue:', request.url);
                }
            }),
            main: async (fn) => {
                await fn();
            }
        };
        
        // Create and run scraper
        const scraper = new ZillowDetailScraper();
        await scraper.run();
        
        console.log('✅ Test completed successfully');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        process.exit(1);
    }
}

/**
 * Test individual components
 */
async function testComponents() {
    console.log('🔧 Testing individual components...');
    
    try {
        // Test URL parsing
        const { parseZillowUrl, addressToSearchUrl } = require('../src/functions');
        
        const testUrl = 'https://www.zillow.com/homedetails/123-Main-St-Anytown-CA-12345_zpid/';
        const parsed = parseZillowUrl(testUrl);
        console.log('URL parsing test:', parsed);
        
        const searchUrl = addressToSearchUrl('123 Main St, Anytown, CA 12345');
        console.log('Address to URL test:', searchUrl);
        
        // Test data extraction utilities
        const { formatPrice, parsePrice, cleanAddress } = require('../src/functions');
        
        console.log('Price formatting test:', formatPrice(500000));
        console.log('Price parsing test:', parsePrice('$500,000'));
        console.log('Address cleaning test:', cleanAddress('  123 Main St, Anytown, CA 12345  '));
        
        console.log('✅ Component tests completed');
        
    } catch (error) {
        console.error('❌ Component test failed:', error.message);
    }
}

/**
 * Test error handling
 */
async function testErrorHandling() {
    console.log('🚨 Testing error handling...');
    
    try {
        const ErrorHandler = require('../src/utils/error-handler');
        const errorHandler = new ErrorHandler(true);
        
        // Test error classification
        const testError = new Error('Selector not found');
        const errorType = errorHandler.classifyError(testError);
        console.log('Error classification test:', errorType);
        
        // Test error handling
        const result = await errorHandler.handleError(testError, {
            requestId: 'test-123',
            url: 'https://example.com'
        });
        console.log('Error handling test:', result);
        
        console.log('✅ Error handling tests completed');
        
    } catch (error) {
        console.error('❌ Error handling test failed:', error.message);
    }
}

/**
 * Run all tests
 */
async function runAllTests() {
    console.log('🚀 Starting comprehensive tests...\n');
    
    await testComponents();
    console.log('');
    
    await testErrorHandling();
    console.log('');
    
    await testScraper();
    console.log('');
    
    console.log('🎉 All tests completed!');
}

// Run tests if this file is executed directly
if (require.main === module) {
    runAllTests().catch(error => {
        console.error('Test suite failed:', error);
        process.exit(1);
    });
}

module.exports = {
    testScraper,
    testComponents,
    testErrorHandling,
    runAllTests
}; 