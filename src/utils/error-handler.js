const { ERROR_TYPES, RETRY_OPTIONS } = require('../constants');

class ErrorHandler {
    constructor(debugMode = false) {
        this.debugMode = debugMode;
        this.errorCounts = {};
        this.retryCounts = {};
    }

    /**
     * Handle errors with appropriate retry logic and logging
     */
    async handleError(error, context = {}) {
        const errorType = this.classifyError(error);
        const requestId = context.requestId || 'unknown';
        
        // Log error details
        this.logError(error, errorType, context);
        
        // Update error counts
        this.errorCounts[errorType] = (this.errorCounts[errorType] || 0) + 1;
        
        // Determine if retry is appropriate
        const shouldRetry = this.shouldRetry(errorType, requestId);
        
        if (shouldRetry) {
            const delay = this.calculateRetryDelay(requestId);
            this.retryCounts[requestId] = (this.retryCounts[requestId] || 0) + 1;
            
            console.log(`Retrying request ${requestId} after ${delay}ms (attempt ${this.retryCounts[requestId]})`);
            
            await this.sleep(delay);
            return { shouldRetry: true, delay };
        }
        
        return { shouldRetry: false, errorType };
    }

    /**
     * Classify error type based on error message and context
     */
    classifyError(error) {
        const message = error.message || '';
        const stack = error.stack || '';
        
        if (message.includes('selector') || message.includes('element not found')) {
            return ERROR_TYPES.SELECTOR_NOT_FOUND;
        }
        
        if (message.includes('timeout') || message.includes('Navigation timeout')) {
            return ERROR_TYPES.PAGE_LOAD_TIMEOUT;
        }
        
        if (message.includes('rate limit') || message.includes('429') || message.includes('too many requests')) {
            return ERROR_TYPES.RATE_LIMITED;
        }
        
        if (message.includes('network') || message.includes('ECONNRESET') || message.includes('ENOTFOUND')) {
            return ERROR_TYPES.NETWORK_ERROR;
        }
        
        if (message.includes('parse') || message.includes('JSON') || message.includes('syntax')) {
            return ERROR_TYPES.PARSE_ERROR;
        }
        
        return ERROR_TYPES.NETWORK_ERROR;
    }

    /**
     * Determine if request should be retried based on error type and retry count
     */
    shouldRetry(errorType, requestId) {
        const currentRetries = this.retryCounts[requestId] || 0;
        const maxRetries = RETRY_OPTIONS.maxRetries;
        
        // Don't retry if max retries exceeded
        if (currentRetries >= maxRetries) {
            return false;
        }
        
        // Don't retry parse errors (data corruption)
        if (errorType === ERROR_TYPES.PARSE_ERROR) {
            return false;
        }
        
        // Retry all other error types
        return true;
    }

    /**
     * Calculate exponential backoff delay for retries
     */
    calculateRetryDelay(requestId) {
        const currentRetries = this.retryCounts[requestId] || 0;
        const baseDelay = RETRY_OPTIONS.minDelay;
        const maxDelay = RETRY_OPTIONS.maxDelay;
        const backoffFactor = RETRY_OPTIONS.backoffFactor;
        
        const delay = Math.min(
            baseDelay * Math.pow(backoffFactor, currentRetries),
            maxDelay
        );
        
        // Add jitter to prevent thundering herd
        const jitter = Math.random() * 0.1 * delay;
        return delay + jitter;
    }

    /**
     * Log error with detailed information
     */
    logError(error, errorType, context) {
        const timestamp = new Date().toISOString();
        const requestId = context.requestId || 'unknown';
        const url = context.url || 'unknown';
        
        console.error(`[${timestamp}] Error in request ${requestId}:`, {
            errorType,
            message: error.message,
            url,
            stack: this.debugMode ? error.stack : undefined,
            context: this.debugMode ? context : undefined
        });
    }

    /**
     * Capture screenshot on error in debug mode
     */
    async captureErrorScreenshot(page, error, context) {
        if (!this.debugMode || !page) {
            return;
        }
        
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const requestId = context.requestId || 'unknown';
            const filename = `error-${requestId}-${timestamp}.png`;
            
            await page.screenshot({
                path: filename,
                fullPage: true
            });
            
            console.log(`Error screenshot saved: ${filename}`);
        } catch (screenshotError) {
            console.error('Failed to capture error screenshot:', screenshotError.message);
        }
    }

    /**
     * Get error statistics for monitoring
     */
    getErrorStats() {
        return {
            totalErrors: Object.values(this.errorCounts).reduce((sum, count) => sum + count, 0),
            errorCounts: { ...this.errorCounts },
            retryCounts: { ...this.retryCounts },
            successRate: this.calculateSuccessRate()
        };
    }

    /**
     * Calculate success rate based on error counts
     */
    calculateSuccessRate() {
        const totalErrors = Object.values(this.errorCounts).reduce((sum, count) => sum + count, 0);
        const totalRetries = Object.values(this.retryCounts).reduce((sum, count) => sum + count, 0);
        
        // This is a simplified calculation - in practice you'd track total requests
        const estimatedTotalRequests = totalErrors + totalRetries;
        
        if (estimatedTotalRequests === 0) {
            return 1.0;
        }
        
        return Math.max(0, (estimatedTotalRequests - totalErrors) / estimatedTotalRequests);
    }

    /**
     * Reset error counters
     */
    resetCounters() {
        this.errorCounts = {};
        this.retryCounts = {};
    }

    /**
     * Sleep utility for delays
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Create a custom error with additional context
     */
    createError(message, type, context = {}) {
        const error = new Error(message);
        error.type = type;
        error.context = context;
        error.timestamp = new Date().toISOString();
        return error;
    }

    /**
     * Validate if error is recoverable
     */
    isRecoverableError(error) {
        const errorType = this.classifyError(error);
        return errorType !== ERROR_TYPES.PARSE_ERROR;
    }

    /**
     * Get error summary for reporting
     */
    getErrorSummary() {
        const stats = this.getErrorStats();
        return {
            successRate: stats.successRate,
            totalErrors: stats.totalErrors,
            mostCommonError: this.getMostCommonError(),
            recommendations: this.getRecommendations(stats)
        };
    }

    /**
     * Get most common error type
     */
    getMostCommonError() {
        if (Object.keys(this.errorCounts).length === 0) {
            return null;
        }
        
        return Object.entries(this.errorCounts)
            .sort(([,a], [,b]) => b - a)[0][0];
    }

    /**
     * Get recommendations based on error patterns
     */
    getRecommendations(stats) {
        const recommendations = [];
        
        if (stats.successRate < 0.8) {
            recommendations.push('Consider reducing concurrency or adding delays');
        }
        
        if (this.errorCounts[ERROR_TYPES.RATE_LIMITED] > 0) {
            recommendations.push('Rate limiting detected - increase delays between requests');
        }
        
        if (this.errorCounts[ERROR_TYPES.SELECTOR_NOT_FOUND] > 0) {
            recommendations.push('Selector errors detected - website structure may have changed');
        }
        
        return recommendations;
    }
}

module.exports = ErrorHandler; 