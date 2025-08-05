const jwt = require('jsonwebtoken');
const database = require('../database');

// Middleware to verify JWT token
const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Access token is required'
            });
        }

        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // Check if token is blacklisted
        const session = await database.get(
            'SELECT * FROM sessions WHERE token_hash = ? AND is_revoked = 0 AND expires_at > datetime(\'now\')',
            [hashToken(token)]
        );

        if (!session) {
            return res.status(401).json({
                success: false,
                message: 'Token is invalid or expired'
            });
        }

        // Get user details
        const user = await database.get(
            'SELECT id, username, email, role, first_name, last_name, department, is_active FROM users WHERE id = ? AND is_active = 1',
            [decoded.userId]
        );

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not found or inactive'
            });
        }

        // Attach user to request
        req.user = user;
        req.token = token;
        next();

    } catch (error) {
        console.error('Authentication error:', error);
        return res.status(401).json({
            success: false,
            message: 'Invalid token'
        });
    }
};

// Middleware to check user roles
const requireRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required'
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: 'Insufficient permissions'
            });
        }

        next();
    };
};

// Middleware to check if user can access specific SOW
const requireSOWAccess = async (req, res, next) => {
    try {
        const sowId = req.params.id || req.body.sow_id;
        const userId = req.user.id;
        const userRole = req.user.role;

        // Get SOW details first
        const sow = await database.get(
            'SELECT * FROM sows WHERE id = ?',
            [sowId]
        );

        if (!sow) {
            return res.status(404).json({
                success: false,
                message: 'SOW not found'
            });
        }

        // Check access permissions
        let hasAccess = false;

        switch (userRole) {
            case 'admin':
                // Admin can access everything
                hasAccess = true;
                break;

            case 'consultant':
                // Consultants can only access SOWs they created
                hasAccess = sow.created_by === userId;
                break;

            case 'line_manager':
                // Line managers can access all SOWs for approval
                hasAccess = true;
                break;

            case 'agency':
                // Agencies can access SOWs related to their agency
                const resource = await database.get(
                    'SELECT * FROM resources WHERE id = ?',
                    [sow.resource_id]
                );
                // This would need additional logic to determine agency association
                hasAccess = true; // Simplified for now
                break;

            default:
                hasAccess = false;
        }

        if (!hasAccess) {
            return res.status(403).json({
                success: false,
                message: 'Access denied to this SOW'
            });
        }

        req.sow = sow;
        next();

    } catch (error) {
        console.error('SOW access check error:', error);
        return res.status(500).json({
            success: false,
            message: 'Error checking SOW access'
        });
    }
};

// Utility function to hash token for storage
function hashToken(token) {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(token).digest('hex');
}

// Optional middleware for request logging
const requestLogger = (req, res, next) => {
    const timestamp = new Date().toISOString();
    const method = req.method;
    const url = req.originalUrl;
    const userAgent = req.get('User-Agent') || 'Unknown';
    const ip = req.ip || req.connection.remoteAddress;
    
    console.log(`[${timestamp}] ${method} ${url} - ${ip} - ${userAgent}`);
    
    next();
};

module.exports = {
    authenticateToken,
    requireRole,
    requireSOWAccess,
    requestLogger,
    hashToken
}; 