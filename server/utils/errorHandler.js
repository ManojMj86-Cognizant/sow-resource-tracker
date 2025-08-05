const isDevelopment = process.env.NODE_ENV !== 'production';

/**
 * Centralized error handler for consistent error responses
 */
class AppError extends Error {
    constructor(message, statusCode = 500, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
        
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Handle async errors in routes
 */
const catchAsync = (fn) => {
    return (req, res, next) => {
        fn(req, res, next).catch(next);
    };
};

/**
 * Global error handling middleware
 */
const globalErrorHandler = (err, req, res, next) => {
    err.statusCode = err.statusCode || 500;
    err.status = err.status || 'error';

    if (isDevelopment) {
        sendErrorDev(err, res);
    } else {
        sendErrorProd(err, res);
    }
};

/**
 * Send detailed error in development
 */
const sendErrorDev = (err, res) => {
    res.status(err.statusCode).json({
        success: false,
        error: err,
        message: err.message,
        stack: err.stack
    });
};

/**
 * Send limited error info in production
 */
const sendErrorProd = (err, res) => {
    // Operational, trusted error: send message to client
    if (err.isOperational) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message
        });
    } else {
        // Programming or other unknown error: don't leak error details
        console.error('ERROR 💥', err);
        
        res.status(500).json({
            success: false,
            message: 'Something went wrong!'
        });
    }
};

/**
 * Handle specific database errors
 */
const handleDatabaseError = (err) => {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return new AppError('A record with this information already exists', 400);
    }
    if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
        return new AppError('Referenced record does not exist', 400);
    }
    return new AppError('Database operation failed', 500);
};

/**
 * Standard success response
 */
const sendSuccess = (res, data, message = 'Success', statusCode = 200) => {
    res.status(statusCode).json({
        success: true,
        message,
        data
    });
};

module.exports = {
    AppError,
    catchAsync,
    globalErrorHandler,
    handleDatabaseError,
    sendSuccess
}; 