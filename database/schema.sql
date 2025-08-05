-- SOW Resource Tracker Database Schema

-- Users table for authentication and role management
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role TEXT CHECK(role IN ('consultant', 'line_manager', 'agency', 'admin')) NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Agencies table
CREATE TABLE IF NOT EXISTS agencies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL,
    contact_email VARCHAR(100) NOT NULL,
    contact_person VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Resources table
CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    resource_name VARCHAR(100) NOT NULL,
    employee_id VARCHAR(50),
    email VARCHAR(100),
    department VARCHAR(100),
    skill_set TEXT,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- SOWs table - main table for tracking SOW records
CREATE TABLE IF NOT EXISTS sows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    resource_id INTEGER NOT NULL,
    agency_id INTEGER NOT NULL,
    created_by INTEGER NOT NULL,
    sow_number VARCHAR(50) UNIQUE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    estimated_cost DECIMAL(10,2),
    status TEXT CHECK(status IN ('draft', 'submitted', 'approved', 'rejected', 'expired', 'renewed')) DEFAULT 'draft',
    priority TEXT CHECK(priority IN ('low', 'medium', 'high', 'critical')) DEFAULT 'medium',
    approved_by INTEGER,
    approved_at TIMESTAMP,
    submitted_at TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (resource_id) REFERENCES resources(id),
    FOREIGN KEY (agency_id) REFERENCES agencies(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (approved_by) REFERENCES users(id)
);

-- SOW Documents table for file attachments
CREATE TABLE IF NOT EXISTS sow_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sow_id INTEGER NOT NULL,
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INTEGER,
    mime_type VARCHAR(100),
    uploaded_by INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sow_id) REFERENCES sows(id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

-- Audit Trail table for tracking all changes and actions
CREATE TABLE IF NOT EXISTS audit_trail (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name VARCHAR(50) NOT NULL,
    record_id INTEGER NOT NULL,
    action TEXT CHECK(action IN ('create', 'update', 'delete', 'approve', 'reject', 'submit', 'email_sent', 'login', 'logout')) NOT NULL,
    old_values TEXT, -- JSON string of old values
    new_values TEXT, -- JSON string of new values
    changed_by INTEGER NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (changed_by) REFERENCES users(id)
);

-- Email Notifications table for tracking sent emails
CREATE TABLE IF NOT EXISTS email_notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sow_id INTEGER,
    recipient_email VARCHAR(100) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    email_type TEXT CHECK(email_type IN ('approval_request', 'sow_approved', 'sow_rejected', 'expiry_alert', 'renewal_reminder')) NOT NULL,
    status TEXT CHECK(status IN ('pending', 'sent', 'failed')) DEFAULT 'pending',
    sent_at TIMESTAMP,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sow_id) REFERENCES sows(id)
);

-- Alert Settings table for configurable alerts
CREATE TABLE IF NOT EXISTS alert_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    alert_type TEXT CHECK(alert_type IN ('sow_expiry', 'pending_approval', 'overdue_renewal')) NOT NULL,
    days_before INTEGER DEFAULT 30,
    is_active BOOLEAN DEFAULT 1,
    email_enabled BOOLEAN DEFAULT 1,
    dashboard_enabled BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, alert_type)
);

-- Sessions table for JWT token blacklisting
CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    is_revoked BOOLEAN DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_sows_end_date ON sows(end_date);
CREATE INDEX IF NOT EXISTS idx_sows_status ON sows(status);
CREATE INDEX IF NOT EXISTS idx_sows_created_by ON sows(created_by);
CREATE INDEX IF NOT EXISTS idx_sows_agency_id ON sows(agency_id);
CREATE INDEX IF NOT EXISTS idx_audit_trail_record ON audit_trail(table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_trail_created_at ON audit_trail(created_at);
CREATE INDEX IF NOT EXISTS idx_email_notifications_status ON email_notifications(status);
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);

-- Insert default admin user (password: admin123)
INSERT OR IGNORE INTO users (username, email, password_hash, role, first_name, last_name, department)
VALUES ('admin', 'admin@sowtracker.com', '$2a$10$rGnbZ5XovVk6UGCKvEjzKOxvYKMDdBSyOXzQGKnGNgGqKqPZSgM0e', 'admin', 'System', 'Administrator', 'IT');

-- Insert sample agencies
INSERT OR IGNORE INTO agencies (name, contact_email, contact_person, phone)
VALUES 
    ('TechCorp Solutions', 'contracts@techcorp.com', 'John Smith', '+1-555-0123'),
    ('Global Consulting Inc', 'sow@globalconsulting.com', 'Jane Doe', '+1-555-0456'),
    ('Innovation Partners', 'partnerships@innovation.com', 'Mike Johnson', '+1-555-0789');

-- Insert sample resources
INSERT OR IGNORE INTO resources (resource_name, employee_id, email, department, skill_set)
VALUES 
    ('Alice Johnson', 'EMP001', 'alice.johnson@company.com', 'Engineering', 'Java, React, DevOps'),
    ('Bob Wilson', 'EMP002', 'bob.wilson@company.com', 'Consulting', 'Project Management, Analytics'),
    ('Carol Davis', 'EMP003', 'carol.davis@company.com', 'Design', 'UI/UX, Frontend Development'); 