const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DATABASE_PATH = process.env.DATABASE_PATH || './database/sow_tracker.db';
const SCHEMA_PATH = './database/schema.sql';

class DatabaseManager {
    constructor() {
        this.db = null;
    }

    // Initialize database connection and create tables
    async initialize() {
        try {
            // Ensure database directory exists
            const dbDir = path.dirname(DATABASE_PATH);
            if (!fs.existsSync(dbDir)) {
                fs.mkdirSync(dbDir, { recursive: true });
            }

            // Create database connection
            this.db = new Database(DATABASE_PATH);
            console.log('Connected to SQLite database.');

            // Enable foreign keys
            this.db.pragma('foreign_keys = ON');

            // Create tables from schema file
            await this.createTables();

            console.log('Database initialized successfully.');
        } catch (error) {
            console.error('Database initialization failed:', error);
            throw error;
        }
    }

    // Create tables from schema file
    async createTables() {
        try {
            const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
            const statements = schema.split(';').filter(stmt => stmt.trim());

            for (const statement of statements) {
                if (statement.trim()) {
                    this.db.exec(statement);
                }
            }

            console.log('Database tables created/verified successfully.');
        } catch (error) {
            console.error('Error creating tables:', error);
            throw error;
        }
    }

    // Execute a SQL statement (INSERT, UPDATE, DELETE)
    run(sql, params = []) {
        try {
            const stmt = this.db.prepare(sql);
            const result = stmt.run(params);
            return { id: result.lastInsertRowid, changes: result.changes };
        } catch (error) {
            console.error('SQL Error:', error.message);
            console.error('SQL Statement:', sql);
            throw error;
        }
    }

    // Execute a SQL query that returns a single row
    get(sql, params = []) {
        try {
            const stmt = this.db.prepare(sql);
            return stmt.get(params);
        } catch (error) {
            console.error('SQL Error:', error.message);
            console.error('SQL Statement:', sql);
            throw error;
        }
    }

    // Execute a SQL query that returns multiple rows
    all(sql, params = []) {
        try {
            const stmt = this.db.prepare(sql);
            return stmt.all(params);
        } catch (error) {
            console.error('SQL Error:', error.message);
            console.error('SQL Statement:', sql);
            throw error;
        }
    }

    // Close database connection
    close() {
        if (this.db) {
            this.db.close();
            console.log('Database connection closed.');
        }
    }

    // Transaction support
    async transaction(callback) {
        const transaction = this.db.transaction(() => {
            return callback(this);
        });
        
        try {
            return transaction();
        } catch (error) {
            throw error;
        }
    }

    // Add audit trail entry
    async addAuditTrail(tableName, recordId, action, oldValues, newValues, changedBy, ipAddress = null, userAgent = null) {
        const sql = `
            INSERT INTO audit_trail (table_name, record_id, action, old_values, new_values, changed_by, ip_address, user_agent)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        const params = [
            tableName,
            recordId,
            action,
            oldValues ? JSON.stringify(oldValues) : null,
            newValues ? JSON.stringify(newValues) : null,
            changedBy,
            ipAddress,
            userAgent
        ];

        return this.run(sql, params);
    }
}

// Create and export singleton instance
const database = new DatabaseManager();

module.exports = database; 