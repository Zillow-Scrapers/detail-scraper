const Apify = require('apify');
const { addressToSearchUrl, parseZillowUrl, generateId } = require('./functions');

class Initialization {
    constructor() {
        this.requestQueue = null;
        this.dataset = null;
        this.input = null;
    }

    /**
     * Initialize the actor with input validation and setup
     */
    async initialize() {
        try {
            console.log('🚀 Initializing Zillow Detail Scraper...');
            
            // Get input
            this.input = await this.getInput();
            
            // Validate input
            const validationResult = this.validateInput(this.input);
            if (!validationResult.valid) {
                throw new Error(`Input validation failed: ${validationResult.errors.join(', ')}`);
            }
            
            // Setup storage
            await this.setupStorage();
            
            // Setup request queue
            await this.setupRequestQueue();
            
            // Process input sources
            await this.processInputSources();
            
            console.log('✅ Initialization completed successfully');
            
            return {
                input: this.input,
                requestQueue: this.requestQueue,
                dataset: this.dataset
            };
            
        } catch (error) {
            console.error('❌ Initialization failed:', error.message);
            throw error;
        }
    }

    /**
     * Get and validate input
     */
    async getInput() {
        const input = await Apify.getInput();
        
        // Set defaults
        const defaultInput = {
            startUrls: [],
            addresses: [],
            searchResultsDatasetId: null,
            propertyStatus: 'AUTO_DETECT',
            extractBuildingUnits: false,
            proxyConfiguration: {
                useApifyProxy: true,
                apifyProxyGroups: ['RESIDENTIAL'],
                apifyProxyCountry: 'US'
            },
            maxRequestRetries: 3,
            debugMode: false,
            maxConcurrency: 5,
            requestTimeoutSecs: 60,
            outputFormat: 'JSON'
        };
        
        return { ...defaultInput, ...input };
    }

    /**
     * Validate input parameters
     */
    validateInput(input) {
        const errors = [];
        
        // Check if at least one input source is provided
        const hasStartUrls = input.startUrls && input.startUrls.length > 0;
        const hasAddresses = input.addresses && input.addresses.length > 0;
        const hasDatasetId = input.searchResultsDatasetId;
        
        if (!hasStartUrls && !hasAddresses && !hasDatasetId) {
            errors.push('At least one input source must be provided (startUrls, addresses, or searchResultsDatasetId)');
        }
        
        // Validate start URLs
        if (hasStartUrls) {
            for (let i = 0; i < input.startUrls.length; i++) {
                const url = input.startUrls[i];
                const parsed = parseZillowUrl(url);
                if (!parsed.isValid) {
                    errors.push(`Invalid Zillow URL at index ${i}: ${parsed.error}`);
                }
            }
        }
        
        // Validate addresses
        if (hasAddresses) {
            for (let i = 0; i < input.addresses.length; i++) {
                const address = input.addresses[i];
                if (!address || typeof address !== 'string' || address.trim().length === 0) {
                    errors.push(`Invalid address at index ${i}: must be a non-empty string`);
                }
            }
        }
        
        // Validate property status
        const validStatuses = ['FOR_SALE', 'FOR_RENT', 'RECENTLY_SOLD', 'AUTO_DETECT'];
        if (!validStatuses.includes(input.propertyStatus)) {
            errors.push(`Invalid propertyStatus: must be one of ${validStatuses.join(', ')}`);
        }
        
        // Validate numeric parameters
        if (input.maxRequestRetries < 0 || input.maxRequestRetries > 10) {
            errors.push('maxRequestRetries must be between 0 and 10');
        }
        
        if (input.maxConcurrency < 1 || input.maxConcurrency > 20) {
            errors.push('maxConcurrency must be between 1 and 20');
        }
        
        if (input.requestTimeoutSecs < 30 || input.requestTimeoutSecs > 300) {
            errors.push('requestTimeoutSecs must be between 30 and 300');
        }
        
        // Validate output format
        const validFormats = ['JSON', 'CSV', 'EXCEL', 'XML'];
        if (!validFormats.includes(input.outputFormat)) {
            errors.push(`Invalid outputFormat: must be one of ${validFormats.join(', ')}`);
        }
        
        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * Setup storage components
     */
    async setupStorage() {
        try {
            // Get dataset for output
            this.dataset = await Apify.openDataset();
            
            // Get key-value store for configuration
            this.keyValueStore = await Apify.openKeyValueStore();
            
            console.log('📦 Storage components initialized');
        } catch (error) {
            console.error('Failed to setup storage:', error.message);
            throw error;
        }
    }

    /**
     * Setup request queue
     */
    async setupRequestQueue() {
        try {
            this.requestQueue = await Apify.openRequestQueue();
            console.log('📋 Request queue initialized');
        } catch (error) {
            console.error('Failed to setup request queue:', error.message);
            throw error;
        }
    }

    /**
     * Process all input sources and add to request queue
     */
    async processInputSources() {
        let totalRequests = 0;
        
        // Process start URLs
        if (this.input.startUrls && this.input.startUrls.length > 0) {
            const urlCount = await this.processStartUrls();
            totalRequests += urlCount;
        }
        
        // Process addresses
        if (this.input.addresses && this.input.addresses.length > 0) {
            const addressCount = await this.processAddresses();
            totalRequests += addressCount;
        }
        
        // Process dataset
        if (this.input.searchResultsDatasetId) {
            const datasetCount = await this.processDataset();
            totalRequests += datasetCount;
        }
        
        console.log(`📊 Total requests added to queue: ${totalRequests}`);
        
        if (totalRequests === 0) {
            throw new Error('No valid requests were added to the queue');
        }
    }

    /**
     * Process start URLs
     */
    async processStartUrls() {
        console.log(`🔗 Processing ${this.input.startUrls.length} start URLs...`);
        
        let addedCount = 0;
        
        for (const url of this.input.startUrls) {
            try {
                const parsed = parseZillowUrl(url);
                if (!parsed.isValid) {
                    console.warn(`Skipping invalid URL: ${url}`);
                    continue;
                }
                
                const request = {
                    url: url,
                    uniqueKey: generateId('url'),
                    userData: {
                        source: 'startUrl',
                        zpid: parsed.zpid,
                        urlType: parsed.type,
                        propertyStatus: this.input.propertyStatus,
                        extractBuildingUnits: this.input.extractBuildingUnits
                    }
                };
                
                await this.requestQueue.addRequest(request);
                addedCount++;
                
            } catch (error) {
                console.error(`Failed to add URL ${url}:`, error.message);
            }
        }
        
        console.log(`✅ Added ${addedCount} URLs to request queue`);
        return addedCount;
    }

    /**
     * Process addresses
     */
    async processAddresses() {
        console.log(`🏠 Processing ${this.input.addresses.length} addresses...`);
        
        let addedCount = 0;
        
        for (const address of this.input.addresses) {
            try {
                const cleanAddress = address.trim();
                if (!cleanAddress) {
                    console.warn('Skipping empty address');
                    continue;
                }
                
                const searchUrl = addressToSearchUrl(cleanAddress, this.input.propertyStatus);
                if (!searchUrl) {
                    console.warn(`Failed to convert address to URL: ${address}`);
                    continue;
                }
                
                const request = {
                    url: searchUrl,
                    uniqueKey: generateId('address'),
                    userData: {
                        source: 'address',
                        originalAddress: cleanAddress,
                        propertyStatus: this.input.propertyStatus,
                        extractBuildingUnits: this.input.extractBuildingUnits
                    }
                };
                
                await this.requestQueue.addRequest(request);
                addedCount++;
                
            } catch (error) {
                console.error(`Failed to add address ${address}:`, error.message);
            }
        }
        
        console.log(`✅ Added ${addedCount} addresses to request queue`);
        return addedCount;
    }

    /**
     * Process dataset from previous search results
     */
    async processDataset() {
        console.log(`📊 Processing dataset: ${this.input.searchResultsDatasetId}`);
        
        try {
            // Open the source dataset
            const sourceDataset = await Apify.openDataset(this.input.searchResultsDatasetId);
            
            // Get dataset info
            const datasetInfo = await sourceDataset.getInfo();
            console.log(`📈 Dataset contains ${datasetInfo.itemCount} items`);
            
            let addedCount = 0;
            let processedCount = 0;
            
            // Process dataset items in batches
            const batchSize = 100;
            let offset = 0;
            
            while (true) {
                const items = await sourceDataset.getData({ offset, limit: batchSize });
                
                if (items.items.length === 0) {
                    break;
                }
                
                for (const item of items.items) {
                    try {
                        // Extract URL from dataset item
                        const url = this.extractUrlFromDatasetItem(item);
                        if (!url) {
                            console.warn('No URL found in dataset item:', item);
                            continue;
                        }
                        
                        const parsed = parseZillowUrl(url);
                        if (!parsed.isValid) {
                            console.warn(`Invalid URL in dataset: ${url}`);
                            continue;
                        }
                        
                        const request = {
                            url: url,
                            uniqueKey: generateId('dataset'),
                            userData: {
                                source: 'dataset',
                                datasetId: this.input.searchResultsDatasetId,
                                zpid: parsed.zpid,
                                urlType: parsed.type,
                                propertyStatus: this.input.propertyStatus,
                                extractBuildingUnits: this.input.extractBuildingUnits,
                                originalData: item
                            }
                        };
                        
                        await this.requestQueue.addRequest(request);
                        addedCount++;
                        
                    } catch (error) {
                        console.error('Failed to process dataset item:', error.message);
                    }
                }
                
                processedCount += items.items.length;
                offset += batchSize;
                
                console.log(`📊 Processed ${processedCount}/${datasetInfo.itemCount} dataset items`);
            }
            
            console.log(`✅ Added ${addedCount} URLs from dataset to request queue`);
            return addedCount;
            
        } catch (error) {
            console.error('Failed to process dataset:', error.message);
            throw error;
        }
    }

    /**
     * Extract URL from dataset item
     */
    extractUrlFromDatasetItem(item) {
        // Try common URL fields
        const urlFields = ['url', 'link', 'href', 'propertyUrl', 'zillowUrl'];
        
        for (const field of urlFields) {
            if (item[field] && typeof item[field] === 'string') {
                return item[field];
            }
        }
        
        // Try nested objects
        if (item.data && typeof item.data === 'object') {
            for (const field of urlFields) {
                if (item.data[field] && typeof item.data[field] === 'string') {
                    return item.data[field];
                }
            }
        }
        
        return null;
    }

    /**
     * Get initialization summary
     */
    getInitializationSummary() {
        return {
            input: {
                startUrls: this.input.startUrls?.length || 0,
                addresses: this.input.addresses?.length || 0,
                searchResultsDatasetId: this.input.searchResultsDatasetId,
                propertyStatus: this.input.propertyStatus,
                extractBuildingUnits: this.input.extractBuildingUnits,
                debugMode: this.input.debugMode,
                maxConcurrency: this.input.maxConcurrency,
                outputFormat: this.input.outputFormat
            },
            storage: {
                datasetId: this.dataset?.id,
                keyValueStoreId: this.keyValueStore?.id,
                requestQueueId: this.requestQueue?.id
            }
        };
    }

    /**
     * Save configuration to key-value store
     */
    async saveConfiguration() {
        try {
            const config = {
                timestamp: new Date().toISOString(),
                input: this.input,
                summary: this.getInitializationSummary()
            };
            
            await this.keyValueStore.setValue('CONFIG', config);
            console.log('💾 Configuration saved to key-value store');
        } catch (error) {
            console.warn('Failed to save configuration:', error.message);
        }
    }

    /**
     * Get configuration from key-value store
     */
    async getConfiguration() {
        try {
            return await this.keyValueStore.getValue('CONFIG');
        } catch (error) {
            console.warn('Failed to get configuration:', error.message);
            return null;
        }
    }
}

module.exports = Initialization; 