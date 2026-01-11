/**
 * Simple password hashing utility for basic authentication
 * Note: This is for basic protection only, not cryptographically secure
 */
class CryptoUtils {
    /**
     * Simple hash function for passwords
     * @param {string} password - The password to hash
     * @returns {string} - The hashed password
     */
    static hashPassword(password) {
        let hash = 0;
        if (password.length === 0) return hash.toString();
        
        for (let i = 0; i < password.length; i++) {
            const char = password.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        
        // Add some salt-like behavior
        const salt = 'taskmanager2024';
        const saltedPassword = password + salt;
        
        let saltedHash = 0;
        for (let i = 0; i < saltedPassword.length; i++) {
            const char = saltedPassword.charCodeAt(i);
            saltedHash = ((saltedHash << 5) - saltedHash) + char;
            saltedHash = saltedHash & saltedHash;
        }
        
        return Math.abs(saltedHash).toString(16);
    }

    /**
     * Verify a password against a hash
     * @param {string} password - The password to verify
     * @param {string} hash - The hash to verify against
     * @returns {boolean} - True if password matches hash
     */
    static verifyPassword(password, hash) {
        return this.hashPassword(password) === hash;
    }

    /**
     * Generate a simple UUID for IDs
     * @returns {string} - A UUID string
     */
    static generateId() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }
}

// Global function definitions for browser compatibility
const hashPassword = CryptoUtils.hashPassword.bind(CryptoUtils);
const verifyPassword = CryptoUtils.verifyPassword.bind(CryptoUtils);
const generateId = CryptoUtils.generateId.bind(CryptoUtils);

// Export for Node.js compatibility
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CryptoUtils;
}