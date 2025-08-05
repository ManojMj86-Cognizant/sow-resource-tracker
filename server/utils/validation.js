const { body, param, query, validationResult } = require('express-validator');

// Validation error handler
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors.array()
        });
    }
    next();
};

// User validation rules
const userValidation = {
    register: [
        body('username')
            .isLength({ min: 3, max: 50 })
            .withMessage('Username must be 3-50 characters')
            .matches(/^[a-zA-Z0-9_]+$/)
            .withMessage('Username can only contain letters, numbers, and underscores'),
        
        body('email')
            .isEmail()
            .normalizeEmail()
            .withMessage('Valid email is required'),
        
        body('password')
            .isLength({ min: 6 })
            .withMessage('Password must be at least 6 characters')
            .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
            .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
        
        body('first_name')
            .isLength({ min: 1, max: 50 })
            .withMessage('First name is required (1-50 characters)'),
        
        body('last_name')
            .isLength({ min: 1, max: 50 })
            .withMessage('Last name is required (1-50 characters)'),
        
        body('role')
            .isIn(['consultant', 'line_manager', 'agency', 'admin'])
            .withMessage('Invalid role'),
        
        body('department')
            .optional()
            .isLength({ max: 100 })
            .withMessage('Department must be less than 100 characters')
    ],

    login: [
        body('username')
            .notEmpty()
            .withMessage('Username is required'),
        
        body('password')
            .notEmpty()
            .withMessage('Password is required')
    ]
};

// SOW validation rules
const sowValidation = {
    create: [
        body('resource_id')
            .isInt({ min: 1 })
            .withMessage('Valid resource ID is required'),
        
        body('agency_id')
            .isInt({ min: 1 })
            .withMessage('Valid agency ID is required'),
        
        body('title')
            .isLength({ min: 5, max: 200 })
            .withMessage('Title must be 5-200 characters'),
        
        body('description')
            .optional()
            .isLength({ max: 1000 })
            .withMessage('Description must be less than 1000 characters'),
        
        body('start_date')
            .isISO8601()
            .withMessage('Valid start date is required (YYYY-MM-DD)'),
        
        body('end_date')
            .isISO8601()
            .withMessage('Valid end date is required (YYYY-MM-DD)')
            .custom((value, { req }) => {
                if (new Date(value) <= new Date(req.body.start_date)) {
                    throw new Error('End date must be after start date');
                }
                return true;
            }),
        
        body('estimated_cost')
            .optional()
            .isFloat({ min: 0 })
            .withMessage('Estimated cost must be a positive number'),
        
        body('priority')
            .optional()
            .isIn(['low', 'medium', 'high', 'critical'])
            .withMessage('Invalid priority level'),
        
        body('notes')
            .optional()
            .isLength({ max: 500 })
            .withMessage('Notes must be less than 500 characters')
    ],

    update: [
        param('id')
            .isInt({ min: 1 })
            .withMessage('Valid SOW ID is required'),
        
        body('title')
            .optional()
            .isLength({ min: 5, max: 200 })
            .withMessage('Title must be 5-200 characters'),
        
        body('description')
            .optional()
            .isLength({ max: 1000 })
            .withMessage('Description must be less than 1000 characters'),
        
        body('start_date')
            .optional()
            .isISO8601()
            .withMessage('Valid start date is required (YYYY-MM-DD)'),
        
        body('end_date')
            .optional()
            .isISO8601()
            .withMessage('Valid end date is required (YYYY-MM-DD)'),
        
        body('estimated_cost')
            .optional()
            .isFloat({ min: 0 })
            .withMessage('Estimated cost must be a positive number'),
        
        body('priority')
            .optional()
            .isIn(['low', 'medium', 'high', 'critical'])
            .withMessage('Invalid priority level'),
        
        body('notes')
            .optional()
            .isLength({ max: 500 })
            .withMessage('Notes must be less than 500 characters')
    ]
};

// Agency validation rules
const agencyValidation = {
    create: [
        body('name')
            .isLength({ min: 2, max: 100 })
            .withMessage('Agency name must be 2-100 characters'),
        
        body('contact_email')
            .isEmail()
            .normalizeEmail()
            .withMessage('Valid contact email is required'),
        
        body('contact_person')
            .optional()
            .isLength({ max: 100 })
            .withMessage('Contact person name must be less than 100 characters'),
        
        body('phone')
            .optional()
            .matches(/^[\+]?[1-9][\d]{0,15}$/)
            .withMessage('Valid phone number is required'),
        
        body('address')
            .optional()
            .isLength({ max: 500 })
            .withMessage('Address must be less than 500 characters')
    ]
};

// Resource validation rules
const resourceValidation = {
    create: [
        body('resource_name')
            .isLength({ min: 2, max: 100 })
            .withMessage('Resource name must be 2-100 characters'),
        
        body('employee_id')
            .optional()
            .isLength({ max: 50 })
            .withMessage('Employee ID must be less than 50 characters'),
        
        body('email')
            .optional()
            .isEmail()
            .normalizeEmail()
            .withMessage('Valid email is required'),
        
        body('department')
            .optional()
            .isLength({ max: 100 })
            .withMessage('Department must be less than 100 characters'),
        
        body('skill_set')
            .optional()
            .isLength({ max: 500 })
            .withMessage('Skill set must be less than 500 characters')
    ]
};

// Common parameter validations
const commonValidation = {
    id: [
        param('id')
            .isInt({ min: 1 })
            .withMessage('Valid ID is required')
    ],
    
    pagination: [
        query('page')
            .optional()
            .isInt({ min: 1 })
            .withMessage('Page must be a positive integer'),
        
        query('limit')
            .optional()
            .isInt({ min: 1, max: 100 })
            .withMessage('Limit must be between 1 and 100'),
        
        query('sort')
            .optional()
            .isIn(['id', 'created_at', 'updated_at', 'end_date', 'status', 'title'])
            .withMessage('Invalid sort field'),
        
        query('order')
            .optional()
            .isIn(['asc', 'desc'])
            .withMessage('Order must be asc or desc')
    ]
};

// File upload validation
const fileValidation = {
    document: (req, res, next) => {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'File is required'
            });
        }

        // Check file type
        const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
        if (!allowedTypes.includes(req.file.mimetype)) {
            return res.status(400).json({
                success: false,
                message: 'Only PDF, DOC, DOCX, and TXT files are allowed'
            });
        }

        // Check file size (10MB max)
        const maxSize = 10 * 1024 * 1024; // 10MB
        if (req.file.size > maxSize) {
            return res.status(400).json({
                success: false,
                message: 'File size must be less than 10MB'
            });
        }

        next();
    }
};

// Sanitize input data
const sanitizeInput = (data) => {
    if (typeof data === 'string') {
        return data.trim();
    }
    if (typeof data === 'object' && data !== null) {
        const sanitized = {};
        for (const key in data) {
            sanitized[key] = sanitizeInput(data[key]);
        }
        return sanitized;
    }
    return data;
};

module.exports = {
    handleValidationErrors,
    userValidation,
    sowValidation,
    agencyValidation,
    resourceValidation,
    commonValidation,
    fileValidation,
    sanitizeInput
}; 