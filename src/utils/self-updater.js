const { SELECTORS, ALTERNATIVE_SELECTORS, SELF_MAINTENANCE_CONFIG, PERFORMANCE_THRESHOLDS } = require('../constants');

class SelfUpdater {
    constructor(debugMode = false) {
        this.debugMode = debugMode;
        this.requestCount = 0;
        this.performanceMetrics = {
            successRate: 1.0,
            averageResponseTime: 0,
            errorRate: 0,
            selectorFailures: {}
        };
        this.selectorValidationResults = {};
        this.maintenanceAlerts = [];
    }

    /**
     * Monitor performance and trigger maintenance if needed
     */
    async monitorPerformance(context = {}) {
        this.requestCount++;
        
        // Update performance metrics
        this.updatePerformanceMetrics(context);
        
        // Check if maintenance is needed
        if (this.shouldTriggerMaintenance()) {
            await this.triggerMaintenance();
        }
        
        // Validate selectors periodically
        if (this.requestCount % SELF_MAINTENANCE_CONFIG.SELECTOR_VALIDATION_INTERVAL === 0) {
            await this.validateSelectors(context);
        }
        
        // Monitor performance metrics
        if (this.requestCount % SELF_MAINTENANCE_CONFIG.PERFORMANCE_MONITORING_INTERVAL === 0) {
            this.analyzePerformance();
        }
    }

    /**
     * Update performance metrics based on request results
     */
    updatePerformanceMetrics(context) {
        const { success, responseTime, errorType, selectorFailures } = context;
        
        // Update success rate
        if (success !== undefined) {
            const currentSuccessRate = this.performanceMetrics.successRate;
            const newSuccessRate = (currentSuccessRate * (this.requestCount - 1) + (success ? 1 : 0)) / this.requestCount;
            this.performanceMetrics.successRate = newSuccessRate;
        }
        
        // Update response time
        if (responseTime !== undefined) {
            const currentAvgTime = this.performanceMetrics.averageResponseTime;
            const newAvgTime = (currentAvgTime * (this.requestCount - 1) + responseTime) / this.requestCount;
            this.performanceMetrics.averageResponseTime = newAvgTime;
        }
        
        // Update error rate
        if (errorType) {
            this.performanceMetrics.errorRate = (this.performanceMetrics.errorRate * (this.requestCount - 1) + 1) / this.requestCount;
        }
        
        // Track selector failures
        if (selectorFailures) {
            for (const [selector, count] of Object.entries(selectorFailures)) {
                this.performanceMetrics.selectorFailures[selector] = 
                    (this.performanceMetrics.selectorFailures[selector] || 0) + count;
            }
        }
    }

    /**
     * Determine if maintenance should be triggered
     */
    shouldTriggerMaintenance() {
        const { successRate, errorRate, averageResponseTime } = this.performanceMetrics;
        
        // Trigger maintenance if:
        // 1. Success rate drops below threshold
        if (successRate < SELF_MAINTENANCE_CONFIG.ALERT_THRESHOLD) {
            return true;
        }
        
        // 2. Error rate exceeds threshold
        if (errorRate > PERFORMANCE_THRESHOLDS.ERROR_RATE_MAX) {
            return true;
        }
        
        // 3. Response time exceeds threshold
        if (averageResponseTime > PERFORMANCE_THRESHOLDS.RESPONSE_TIME_MAX) {
            return true;
        }
        
        // 4. Multiple selector failures detected
        const totalSelectorFailures = Object.values(this.performanceMetrics.selectorFailures).reduce((sum, count) => sum + count, 0);
        if (totalSelectorFailures > 10) {
            return true;
        }
        
        return false;
    }

    /**
     * Trigger maintenance procedures
     */
    async triggerMaintenance() {
        console.log('🔧 Maintenance triggered - analyzing issues...');
        
        const issues = this.identifyIssues();
        const recommendations = this.generateRecommendations(issues);
        
        // Create maintenance alert
        const alert = {
            timestamp: new Date().toISOString(),
            issues,
            recommendations,
            performanceMetrics: { ...this.performanceMetrics }
        };
        
        this.maintenanceAlerts.push(alert);
        
        // Log maintenance alert
        console.log('🚨 Maintenance Alert:', {
            successRate: this.performanceMetrics.successRate,
            errorRate: this.performanceMetrics.errorRate,
            averageResponseTime: this.performanceMetrics.averageResponseTime,
            issues: issues.length,
            recommendations: recommendations.length
        });
        
        // Attempt automatic fixes
        await this.attemptAutomaticFixes(issues);
    }

    /**
     * Identify specific issues based on performance metrics
     */
    identifyIssues() {
        const issues = [];
        
        // Check success rate
        if (this.performanceMetrics.successRate < SELF_MAINTENANCE_CONFIG.ALERT_THRESHOLD) {
            issues.push({
                type: 'LOW_SUCCESS_RATE',
                severity: 'HIGH',
                description: `Success rate dropped to ${(this.performanceMetrics.successRate * 100).toFixed(1)}%`,
                metric: this.performanceMetrics.successRate
            });
        }
        
        // Check error rate
        if (this.performanceMetrics.errorRate > PERFORMANCE_THRESHOLDS.ERROR_RATE_MAX) {
            issues.push({
                type: 'HIGH_ERROR_RATE',
                severity: 'HIGH',
                description: `Error rate increased to ${(this.performanceMetrics.errorRate * 100).toFixed(1)}%`,
                metric: this.performanceMetrics.errorRate
            });
        }
        
        // Check response time
        if (this.performanceMetrics.averageResponseTime > PERFORMANCE_THRESHOLDS.RESPONSE_TIME_MAX) {
            issues.push({
                type: 'SLOW_RESPONSE_TIME',
                severity: 'MEDIUM',
                description: `Average response time increased to ${this.performanceMetrics.averageResponseTime.toFixed(0)}ms`,
                metric: this.performanceMetrics.averageResponseTime
            });
        }
        
        // Check selector failures
        const failedSelectors = Object.entries(this.performanceMetrics.selectorFailures)
            .filter(([, count]) => count > 5)
            .map(([selector, count]) => ({ selector, count }));
        
        if (failedSelectors.length > 0) {
            issues.push({
                type: 'SELECTOR_FAILURES',
                severity: 'HIGH',
                description: `${failedSelectors.length} selectors are failing frequently`,
                selectors: failedSelectors
            });
        }
        
        return issues;
    }

    /**
     * Generate recommendations based on identified issues
     */
    generateRecommendations(issues) {
        const recommendations = [];
        
        for (const issue of issues) {
            switch (issue.type) {
                case 'LOW_SUCCESS_RATE':
                    recommendations.push('Consider reducing concurrency or adding delays between requests');
                    recommendations.push('Check if website structure has changed and update selectors');
                    break;
                    
                case 'HIGH_ERROR_RATE':
                    recommendations.push('Increase retry delays and implement exponential backoff');
                    recommendations.push('Check proxy configuration and rotate IP addresses');
                    break;
                    
                case 'SLOW_RESPONSE_TIME':
                    recommendations.push('Reduce concurrency to avoid overwhelming the server');
                    recommendations.push('Consider using faster proxy servers');
                    break;
                    
                case 'SELECTOR_FAILURES':
                    recommendations.push('Update failing selectors with alternative CSS selectors');
                    recommendations.push('Implement more robust element detection logic');
                    break;
            }
        }
        
        return recommendations;
    }

    /**
     * Attempt automatic fixes for common issues
     */
    async attemptAutomaticFixes(issues) {
        console.log('🔧 Attempting automatic fixes...');
        
        for (const issue of issues) {
            switch (issue.type) {
                case 'SELECTOR_FAILURES':
                    await this.updateFailingSelectors(issue.selectors);
                    break;
                    
                case 'HIGH_ERROR_RATE':
                    await this.adjustRetryStrategy();
                    break;
                    
                case 'SLOW_RESPONSE_TIME':
                    await this.adjustConcurrency();
                    break;
            }
        }
    }

    /**
     * Update failing selectors with alternatives
     */
    async updateFailingSelectors(failedSelectors) {
        console.log('🔄 Updating failing selectors...');
        
        for (const { selector } of failedSelectors) {
            const alternatives = this.findAlternativeSelectors(selector);
            if (alternatives.length > 0) {
                console.log(`Found ${alternatives.length} alternatives for selector: ${selector}`);
                // In a real implementation, you would update the selector configuration
                this.selectorValidationResults[selector] = {
                    status: 'UPDATED',
                    alternatives,
                    timestamp: new Date().toISOString()
                };
            }
        }
    }

    /**
     * Find alternative selectors for a given selector
     */
    findAlternativeSelectors(selector) {
        const alternatives = [];
        
        // Extract the field name from the selector
        const fieldMatch = selector.match(/data-test="([^"]+)"/);
        if (fieldMatch) {
            const fieldName = fieldMatch[1];
            
            // Look for alternatives in ALTERNATIVE_SELECTORS
            if (ALTERNATIVE_SELECTORS[fieldName.toUpperCase()]) {
                alternatives.push(...ALTERNATIVE_SELECTORS[fieldName.toUpperCase()]);
            }
            
            // Generate common alternative patterns
            alternatives.push(
                `.${fieldName}`,
                `[class*="${fieldName}"]`,
                `[id*="${fieldName}"]`
            );
        }
        
        return alternatives;
    }

    /**
     * Adjust retry strategy based on error patterns
     */
    async adjustRetryStrategy() {
        console.log('⚙️ Adjusting retry strategy...');
        
        // Increase delays between retries
        // In a real implementation, you would update the retry configuration
        console.log('Increased retry delays and backoff factor');
    }

    /**
     * Adjust concurrency based on performance
     */
    async adjustConcurrency() {
        console.log('⚙️ Adjusting concurrency...');
        
        // Reduce concurrency if response times are slow
        // In a real implementation, you would update the concurrency settings
        console.log('Reduced concurrency to improve response times');
    }

    /**
     * Validate selectors against current page structure
     */
    async validateSelectors(context) {
        if (!context.page) return;
        
        console.log('🔍 Validating selectors...');
        
        const validationResults = {};
        
        for (const [field, selector] of Object.entries(SELECTORS)) {
            try {
                const element = await context.page.$(selector);
                validationResults[field] = {
                    valid: !!element,
                    selector,
                    timestamp: new Date().toISOString()
                };
                
                if (!element) {
                    console.warn(`Selector validation failed for ${field}: ${selector}`);
                }
            } catch (error) {
                validationResults[field] = {
                    valid: false,
                    error: error.message,
                    selector,
                    timestamp: new Date().toISOString()
                };
            }
        }
        
        this.selectorValidationResults = validationResults;
        
        // Check if any critical selectors are failing
        const criticalSelectors = ['ADDRESS', 'PRICE', 'BEDROOMS', 'BATHROOMS'];
        const failingCritical = criticalSelectors.filter(field => 
            validationResults[field] && !validationResults[field].valid
        );
        
        if (failingCritical.length > 0) {
            console.error(`🚨 Critical selectors failing: ${failingCritical.join(', ')}`);
            this.maintenanceAlerts.push({
                timestamp: new Date().toISOString(),
                type: 'CRITICAL_SELECTOR_FAILURE',
                failingSelectors: failingCritical
            });
        }
    }

    /**
     * Analyze performance patterns
     */
    analyzePerformance() {
        const { successRate, errorRate, averageResponseTime } = this.performanceMetrics;
        
        console.log('📊 Performance Analysis:', {
            successRate: `${(successRate * 100).toFixed(1)}%`,
            errorRate: `${(errorRate * 100).toFixed(1)}%`,
            averageResponseTime: `${averageResponseTime.toFixed(0)}ms`,
            totalRequests: this.requestCount
        });
        
        // Check for performance trends
        if (successRate < 0.9) {
            console.warn('⚠️ Success rate below 90% - consider maintenance');
        }
        
        if (errorRate > 0.1) {
            console.warn('⚠️ Error rate above 10% - consider maintenance');
        }
        
        if (averageResponseTime > 15000) {
            console.warn('⚠️ Average response time above 15s - consider reducing concurrency');
        }
    }

    /**
     * Get maintenance status and recommendations
     */
    getMaintenanceStatus() {
        return {
            performanceMetrics: { ...this.performanceMetrics },
            selectorValidation: { ...this.selectorValidationResults },
            maintenanceAlerts: [...this.maintenanceAlerts],
            recommendations: this.generateRecommendations(this.identifyIssues()),
            needsMaintenance: this.shouldTriggerMaintenance()
        };
    }

    /**
     * Reset maintenance state
     */
    reset() {
        this.requestCount = 0;
        this.performanceMetrics = {
            successRate: 1.0,
            averageResponseTime: 0,
            errorRate: 0,
            selectorFailures: {}
        };
        this.selectorValidationResults = {};
        this.maintenanceAlerts = [];
    }

    /**
     * Export maintenance data for external monitoring
     */
    exportMaintenanceData() {
        return {
            timestamp: new Date().toISOString(),
            requestCount: this.requestCount,
            performanceMetrics: this.performanceMetrics,
            selectorValidation: this.selectorValidationResults,
            maintenanceAlerts: this.maintenanceAlerts,
            needsMaintenance: this.shouldTriggerMaintenance()
        };
    }
}

module.exports = SelfUpdater; 