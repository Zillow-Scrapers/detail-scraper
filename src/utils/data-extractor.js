const { SELECTORS, ALTERNATIVE_SELECTORS } = require('../constants');

class DataExtractor {
    constructor(debugMode = false) {
        this.debugMode = debugMode;
        this.extractionStats = {
            successful: 0,
            failed: 0,
            missingFields: {}
        };
    }

    /**
     * Extract all property data from a page
     */
    async extractPropertyData(page, context = {}) {
        try {
            const data = {
                // Basic information
                zpid: await this.extractZpid(page),
                address: await this.extractAddress(page),
                price: await this.extractPrice(page),
                propertyType: await this.extractPropertyType(page),
                
                // Property details
                bedrooms: await this.extractBedrooms(page),
                bathrooms: await this.extractBathrooms(page),
                squareFeet: await this.extractSquareFeet(page),
                yearBuilt: await this.extractYearBuilt(page),
                lotSize: await this.extractLotSize(page),
                livingArea: await this.extractLivingArea(page),
                
                // Agent information
                listingAgent: await this.extractListingAgent(page),
                brokerName: await this.extractBrokerName(page),
                agentName: await this.extractAgentName(page),
                agentPhone: await this.extractAgentPhone(page),
                
                // Property features
                features: await this.extractFeatures(page),
                
                // Schools
                schools: await this.extractSchools(page),
                
                // Tax history
                taxHistory: await this.extractTaxHistory(page),
                
                // Images
                images: await this.extractImages(page),
                
                // Metadata
                scrapedAt: new Date().toISOString(),
                url: context.url || page.url(),
                propertyStatus: await this.detectPropertyStatus(page)
            };

            // Clean and validate data
            const cleanedData = this.cleanData(data);
            
            // Update statistics
            this.updateExtractionStats(cleanedData);
            
            return cleanedData;
        } catch (error) {
            console.error('Error extracting property data:', error.message);
            this.extractionStats.failed++;
            throw error;
        }
    }

    /**
     * Extract ZPID (Zillow Property ID)
     */
    async extractZpid(page) {
        try {
            // Try primary selector
            let zpid = await this.safeExtract(page, SELECTORS.ZPID);
            
            // Try alternative selectors if primary fails
            if (!zpid) {
                for (const selector of [
                    '[data-zpid]',
                    '.zpid',
                    '[class*="zpid"]'
                ]) {
                    zpid = await this.safeExtract(page, selector);
                    if (zpid) break;
                }
            }
            
            // Extract from URL if still not found
            if (!zpid) {
                const url = page.url();
                const match = url.match(/zpid[\/=](\d+)/i);
                if (match) {
                    zpid = match[1];
                }
            }
            
            return zpid;
        } catch (error) {
            console.warn('Failed to extract ZPID:', error.message);
            return null;
        }
    }

    /**
     * Extract property address
     */
    async extractAddress(page) {
        try {
            let address = await this.safeExtract(page, SELECTORS.ADDRESS);
            
            // Try alternative selectors
            if (!address) {
                for (const selector of ALTERNATIVE_SELECTORS.ADDRESS) {
                    address = await this.safeExtract(page, selector);
                    if (address) break;
                }
            }
            
            return this.cleanAddress(address);
        } catch (error) {
            console.warn('Failed to extract address:', error.message);
            return null;
        }
    }

    /**
     * Extract property price
     */
    async extractPrice(page) {
        try {
            let price = await this.safeExtract(page, SELECTORS.PRICE);
            
            // Try alternative selectors
            if (!price) {
                for (const selector of ALTERNATIVE_SELECTORS.PRICE) {
                    price = await this.safeExtract(page, selector);
                    if (price) break;
                }
            }
            
            return this.parsePrice(price);
        } catch (error) {
            console.warn('Failed to extract price:', error.message);
            return null;
        }
    }

    /**
     * Extract property type
     */
    async extractPropertyType(page) {
        try {
            return await this.safeExtract(page, SELECTORS.PROPERTY_TYPE);
        } catch (error) {
            console.warn('Failed to extract property type:', error.message);
            return null;
        }
    }

    /**
     * Extract number of bedrooms
     */
    async extractBedrooms(page) {
        try {
            let bedrooms = await this.safeExtract(page, SELECTORS.BEDROOMS);
            
            // Try alternative selectors
            if (!bedrooms) {
                for (const selector of ALTERNATIVE_SELECTORS.BEDROOMS) {
                    bedrooms = await this.safeExtract(page, selector);
                    if (bedrooms) break;
                }
            }
            
            return this.parseNumber(bedrooms);
        } catch (error) {
            console.warn('Failed to extract bedrooms:', error.message);
            return null;
        }
    }

    /**
     * Extract number of bathrooms
     */
    async extractBathrooms(page) {
        try {
            let bathrooms = await this.safeExtract(page, SELECTORS.BATHROOMS);
            
            // Try alternative selectors
            if (!bathrooms) {
                for (const selector of ALTERNATIVE_SELECTORS.BATHROOMS) {
                    bathrooms = await this.safeExtract(page, selector);
                    if (bathrooms) break;
                }
            }
            
            return this.parseNumber(bathrooms);
        } catch (error) {
            console.warn('Failed to extract bathrooms:', error.message);
            return null;
        }
    }

    /**
     * Extract square footage
     */
    async extractSquareFeet(page) {
        try {
            const sqft = await this.safeExtract(page, SELECTORS.SQUARE_FEET);
            return this.parseSquareFeet(sqft);
        } catch (error) {
            console.warn('Failed to extract square feet:', error.message);
            return null;
        }
    }

    /**
     * Extract year built
     */
    async extractYearBuilt(page) {
        try {
            const yearBuilt = await this.safeExtract(page, SELECTORS.YEAR_BUILT);
            return this.parseNumber(yearBuilt);
        } catch (error) {
            console.warn('Failed to extract year built:', error.message);
            return null;
        }
    }

    /**
     * Extract lot size
     */
    async extractLotSize(page) {
        try {
            const lotSize = await this.safeExtract(page, SELECTORS.LOT_SIZE);
            return this.parseLotSize(lotSize);
        } catch (error) {
            console.warn('Failed to extract lot size:', error.message);
            return null;
        }
    }

    /**
     * Extract living area
     */
    async extractLivingArea(page) {
        try {
            const livingArea = await this.safeExtract(page, SELECTORS.LIVING_AREA);
            return this.parseSquareFeet(livingArea);
        } catch (error) {
            console.warn('Failed to extract living area:', error.message);
            return null;
        }
    }

    /**
     * Extract listing agent information
     */
    async extractListingAgent(page) {
        try {
            const agentElement = await page.$(SELECTORS.LISTING_AGENT);
            if (!agentElement) return null;
            
            const agentData = await page.evaluate((element) => {
                return {
                    name: element.querySelector('[data-test="agent-name"]')?.textContent?.trim(),
                    phone: element.querySelector('[data-test="agent-phone"]')?.textContent?.trim(),
                    email: element.querySelector('[data-test="agent-email"]')?.textContent?.trim()
                };
            }, agentElement);
            
            return agentData;
        } catch (error) {
            console.warn('Failed to extract listing agent:', error.message);
            return null;
        }
    }

    /**
     * Extract broker name
     */
    async extractBrokerName(page) {
        try {
            return await this.safeExtract(page, SELECTORS.BROKER_NAME);
        } catch (error) {
            console.warn('Failed to extract broker name:', error.message);
            return null;
        }
    }

    /**
     * Extract agent name
     */
    async extractAgentName(page) {
        try {
            return await this.safeExtract(page, SELECTORS.AGENT_NAME);
        } catch (error) {
            console.warn('Failed to extract agent name:', error.message);
            return null;
        }
    }

    /**
     * Extract agent phone
     */
    async extractAgentPhone(page) {
        try {
            return await this.safeExtract(page, SELECTORS.AGENT_PHONE);
        } catch (error) {
            console.warn('Failed to extract agent phone:', error.message);
            return null;
        }
    }

    /**
     * Extract property features
     */
    async extractFeatures(page) {
        try {
            const features = await page.evaluate(() => {
                const featureElements = document.querySelectorAll('[data-test="property-feature"]');
                return Array.from(featureElements).map(el => el.textContent?.trim()).filter(Boolean);
            });
            
            return features;
        } catch (error) {
            console.warn('Failed to extract features:', error.message);
            return [];
        }
    }

    /**
     * Extract school information
     */
    async extractSchools(page) {
        try {
            const schools = await page.evaluate(() => {
                const schoolElements = document.querySelectorAll('[data-test="assigned-schools"] [data-test="school-item"]');
                return Array.from(schoolElements).map(school => {
                    return {
                        name: school.querySelector('[data-test="school-name"]')?.textContent?.trim(),
                        rating: school.querySelector('[data-test="school-rating"]')?.textContent?.trim(),
                        distance: school.querySelector('[data-test="school-distance"]')?.textContent?.trim()
                    };
                });
            });
            
            return schools;
        } catch (error) {
            console.warn('Failed to extract schools:', error.message);
            return [];
        }
    }

    /**
     * Extract tax history
     */
    async extractTaxHistory(page) {
        try {
            const taxHistory = await page.evaluate(() => {
                const taxElements = document.querySelectorAll('[data-test="tax-history"] [data-test="tax-year"]');
                return Array.from(taxElements).map(tax => {
                    return {
                        year: tax.querySelector('[data-test="tax-year"]')?.textContent?.trim(),
                        amount: tax.querySelector('[data-test="tax-amount"]')?.textContent?.trim(),
                        assessment: tax.querySelector('[data-test="tax-assessment"]')?.textContent?.trim()
                    };
                });
            });
            
            return taxHistory;
        } catch (error) {
            console.warn('Failed to extract tax history:', error.message);
            return [];
        }
    }

    /**
     * Extract property images
     */
    async extractImages(page) {
        try {
            const images = await page.evaluate(() => {
                const imageElements = document.querySelectorAll('[data-test="property-image"] img');
                return Array.from(imageElements).map(img => img.src).filter(Boolean);
            });
            
            return images;
        } catch (error) {
            console.warn('Failed to extract images:', error.message);
            return [];
        }
    }

    /**
     * Detect property status (for sale, for rent, recently sold)
     */
    async detectPropertyStatus(page) {
        try {
            const status = await page.evaluate(() => {
                if (document.querySelector('[data-test="for-sale"]')) return 'FOR_SALE';
                if (document.querySelector('[data-test="for-rent"]')) return 'FOR_RENT';
                if (document.querySelector('[data-test="recently-sold"]')) return 'RECENTLY_SOLD';
                return 'UNKNOWN';
            });
            
            return status;
        } catch (error) {
            console.warn('Failed to detect property status:', error.message);
            return 'UNKNOWN';
        }
    }

    /**
     * Safe extraction with error handling
     */
    async safeExtract(page, selector) {
        try {
            const element = await page.$(selector);
            if (!element) return null;
            
            const text = await page.evaluate(el => el.textContent?.trim(), element);
            return text || null;
        } catch (error) {
            return null;
        }
    }

    /**
     * Parse price string to number
     */
    parsePrice(priceStr) {
        if (!priceStr) return null;
        
        const match = priceStr.replace(/[^\d]/g, '');
        return match ? parseInt(match, 10) : null;
    }

    /**
     * Parse number from string
     */
    parseNumber(numStr) {
        if (!numStr) return null;
        
        const match = numStr.match(/(\d+(?:\.\d+)?)/);
        return match ? parseFloat(match[1]) : null;
    }

    /**
     * Parse square footage
     */
    parseSquareFeet(sqftStr) {
        if (!sqftStr) return null;
        
        const match = sqftStr.match(/(\d+(?:,\d+)?)/);
        if (match) {
            return parseInt(match[1].replace(/,/g, ''), 10);
        }
        
        return null;
    }

    /**
     * Parse lot size
     */
    parseLotSize(lotSizeStr) {
        if (!lotSizeStr) return null;
        
        const match = lotSizeStr.match(/(\d+(?:\.\d+)?)\s*(?:acres?|sq\s*ft)/i);
        return match ? parseFloat(match[1]) : null;
    }

    /**
     * Clean address string
     */
    cleanAddress(address) {
        if (!address) return null;
        
        return address
            .replace(/\s+/g, ' ')
            .trim();
    }

    /**
     * Clean and validate extracted data
     */
    cleanData(data) {
        const cleaned = {};
        
        for (const [key, value] of Object.entries(data)) {
            if (value !== null && value !== undefined && value !== '') {
                cleaned[key] = value;
            }
        }
        
        return cleaned;
    }

    /**
     * Update extraction statistics
     */
    updateExtractionStats(data) {
        this.extractionStats.successful++;
        
        // Track missing fields
        const requiredFields = ['zpid', 'address', 'price'];
        for (const field of requiredFields) {
            if (!data[field]) {
                this.extractionStats.missingFields[field] = 
                    (this.extractionStats.missingFields[field] || 0) + 1;
            }
        }
    }

    /**
     * Get extraction statistics
     */
    getExtractionStats() {
        return {
            ...this.extractionStats,
            successRate: this.extractionStats.successful / 
                (this.extractionStats.successful + this.extractionStats.failed)
        };
    }

    /**
     * Reset extraction statistics
     */
    resetStats() {
        this.extractionStats = {
            successful: 0,
            failed: 0,
            missingFields: {}
        };
    }
}

module.exports = DataExtractor; 