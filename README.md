# SOW Resource Tracker

A comprehensive application to manage and track the end dates of resource SOWs (Statements of Work) with their respective agencies, ensuring timely renewals and approvals.

## Features

- **SOW Management**: Create and manage SOW records with resource details, agency information, and documentation
- **Approval Workflow**: Streamlined approval process with Client Line Manager review
- **Automated Notifications**: Email alerts to agencies and stakeholders
- **Dashboard & Tracking**: Real-time tracking of active, pending, and expired SOWs
- **Role-Based Access**: Different permissions for Consultants, Line Managers, and Agencies
- **Audit Trail**: Complete history of approvals and communications
- **Alert System**: Automated alerts for upcoming SOW end dates

## Tech Stack

- **Frontend**: React.js with modern UI components
- **Backend**: Node.js with Express.js
- **Database**: SQLite (easily upgradeable to PostgreSQL/MySQL)
- **Authentication**: JWT-based with role-based authorization
- **Email**: Nodemailer for automated notifications
- **File Upload**: Multer for SOW document attachments

## Quick Start

1. **Install Dependencies**
   ```bash
   npm run install-all
   ```

2. **Environment Setup**
   Copy `.env.example` to `.env` and configure your settings
   ```bash
   Copy-Item env.example.local .env -Force
   ```

3. **Start Development**
   ```bash
   npm run dev
   ```

4. **Access Application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

## User Roles

- **Consultant**: Create and submit SOW records
- **Client Line Manager**: Review and approve SOW submissions
- **Agency**: Receive notifications and provide SOW documents
- **Admin**: Full system access and user management

## API Endpoints

- `POST /api/auth/login` - User authentication
- `GET /api/sows` - List SOW records
- `POST /api/sows` - Create new SOW
- `PUT /api/sows/:id/approve` - Approve SOW
- `GET /api/dashboard` - Dashboard statistics

## Development

```bash
# Install dependencies
npm run install-all

# Run in development mode
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

## Environment Variables

Copy `env.example.local` to `.env` and configure:

```
PORT=5000
JWT_SECRET=your_jwt_secret
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@domain.com
EMAIL_PASS=your_app_password
DATABASE_PATH=./database/sow_tracker.db
```

## Deployment

### GitHub Setup
1. Create new repository on GitHub
2. Push code:
   ```bash
   git remote add origin https://github.com/yourusername/sow-resource-tracker.git
   git branch -M main
   git push -u origin main
   ```

### Production Deployment
- Database will be created automatically on first run
- Default admin user: `admin` / `SecureAdmin2024!`
- Copy `env.example.local` to `.env` and configure production values
- Ensure Node.js 16+ is installed
- Run `npm run install-all` and `npm start`

### Test Users (Development)
- **Consultant**: `john.doe` / `password123`
- **Line Manager**: `jane.smith` / `password123`  
- **Agency**: `mike.wilson` / `password123`

## License

MIT License - see LICENSE file for details 