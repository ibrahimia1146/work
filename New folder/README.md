# Edu Hub QR Scanner System

A professional student attendance and management web application featuring QR code scanning, real-time dashboards, voice alerts, and comprehensive student profile management.

## Features

### 1. QR Code & Barcode Scanning
- **Multi-source Input Support**: Phone, tablet, laptop cameras, and USB/keyboard barcode scanners
- **Automatic Source Detection**: Intelligently detects input source (camera vs. hardware scanner)
- **Camera Controls**: Flashlight toggle, front/back camera switching, auto-focus
- **Duplicate Prevention**: 10-second cooldown to prevent accidental duplicate scans
- **Offline Support**: Scan logs cached locally with automatic sync when online

### 2. Student Profile Management
- **Comprehensive Profiles**: Display student photo, name, ID, grade, class, teacher, contact info
- **Subscription Badges**: Color-coded status (green=active, yellow=warning, red=expired)
- **Academic Summary**: Attendance %, homework %, average grade, exam scores
- **Homework Tracking**: View submitted, missing, pending, and late homework (missing highlighted in red)
- **Exam Records**: Display latest exam scores, subjects, dates, percentages, and rankings
- **Payment History**: Track subscription payments and outstanding balances

### 3. Attendance Registration
- **Real-time Registration**: Instant attendance marking upon scan
- **Duplicate Prevention**: Automatic detection of already-present students
- **Confirmation Messages**: Display time, operator, and device information
- **Status Tracking**: Clear indication of attendance status (present, already present, absent)

### 4. Voice Alerts
- **Status-Based Alerts**: Different sounds for success, errors, warnings
- **Bilingual Support**: Arabic and English voice messages
- **Alert Scenarios**: 
  - Successful attendance registration
  - Subscription expired
  - Outstanding balance
  - Missing homework
  - Low exam average
- **Mute & Volume Control**: User-friendly audio controls
- **Auto-Play**: Automatic alert playback after scan completion

### 5. Admin Dashboard
- **Real-time Statistics**: Today's attendance, absent, present, late, percentage
- **Live Monitoring**: Current students inside, checked in/out, expired subscriptions
- **Recent Scans**: Last 20 scans with color-coded status indicators
- **Search Functionality**: Find students by name, ID, phone, parent phone, or QR code
- **Alert Notifications**: Expired subscriptions, missing homework, low grades, overdue payments
- **5-Second Auto-Refresh**: Automatic updates without manual intervention

### 6. Monitor Mode (TV Display)
- **Full-Screen Display**: Optimized for TV/projector viewing
- **Live Clock**: Real-time clock and date display
- **Large Statistics**: Big, easy-to-read attendance counters
- **Recent Scans Feed**: Live-updating list of recent scans
- **Auto-Refresh**: 5-second automatic refresh for continuous monitoring

### 7. Reports & Exports
- **Report Generation**: Daily, weekly, monthly attendance reports
- **Date Range Filtering**: Custom date range selection
- **CSV Export**: Export attendance data to CSV format
- **Print Reports**: Print-friendly report layouts
- **Student Cards**: Print student ID cards with QR codes
- **Download Reports**: Save reports as text files

### 8. Professional UI/UX
- **Dark/Light Mode**: Theme toggle for user preference
- **Glass-Effect Cards**: Modern glassmorphism styling
- **Smooth Animations**: Polished transitions and micro-interactions
- **Loading States**: Skeleton loaders and spinners for data loading
- **Toast Notifications**: User-friendly feedback messages
- **Fully Responsive**: Mobile, tablet, and desktop support
- **Edu Hub Branding**: Consistent branding throughout

## Technology Stack

### Frontend
- **React 19**: Modern UI framework
- **TypeScript**: Type-safe development
- **Tailwind CSS 4**: Utility-first styling
- **tRPC**: Type-safe API communication
- **Wouter**: Lightweight routing
- **Shadcn/ui**: High-quality component library
- **Lucide React**: Icon library
- **jsQR**: QR code detection
- **Sonner**: Toast notifications

### Backend
- **Express 4**: Web server framework
- **tRPC 11**: Type-safe API
- **Drizzle ORM**: Database management
- **MySQL/TiDB**: Database
- **Node.js**: Runtime environment

### APIs & Integrations
- **Google Apps Script**: Student data synchronization
- **Manus OAuth**: Authentication
- **Manus Built-in APIs**: LLM, storage, notifications

## Installation & Setup

### Prerequisites
- Node.js 22+
- pnpm 10+
- MySQL or TiDB database

### Environment Variables

Create a `.env` file with the following variables:

```env
# Database
DATABASE_URL=mysql://user:password@localhost:3306/edu_hub

# Authentication
JWT_SECRET=your-secret-key
VITE_APP_ID=your-app-id
OAUTH_SERVER_URL=https://api.manus.im
VITE_OAUTH_PORTAL_URL=https://portal.manus.im

# Google Apps Script
GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec

# Owner Info
OWNER_OPEN_ID=your-open-id
OWNER_NAME=Your Name

# Analytics
VITE_ANALYTICS_ENDPOINT=https://analytics.example.com
VITE_ANALYTICS_WEBSITE_ID=your-website-id

# Manus APIs
BUILT_IN_FORGE_API_URL=https://api.manus.im
BUILT_IN_FORGE_API_KEY=your-api-key
VITE_FRONTEND_FORGE_API_URL=https://api.manus.im
VITE_FRONTEND_FORGE_API_KEY=your-frontend-key
```

### Development

```bash
# Install dependencies
pnpm install

# Run development server
pnpm dev

# Type checking
pnpm check

# Run tests
pnpm test

# Format code
pnpm format
```

### Production Build

```bash
# Build for production
pnpm build

# Start production server
pnpm start
```

## Project Structure

```
edu-hub-qr-system/
├── client/                 # React frontend
│   ├── src/
│   │   ├── pages/         # Page components
│   │   ├── components/    # Reusable components
│   │   ├── contexts/      # React contexts
│   │   ├── hooks/         # Custom hooks
│   │   ├── lib/           # Utilities
│   │   └── App.tsx        # Main app component
│   └── index.html         # HTML template
├── server/                # Express backend
│   ├── routers.ts         # tRPC procedures
│   ├── db.ts              # Database helpers
│   └── _core/             # Framework code
├── drizzle/               # Database schema
│   ├── schema.ts          # Table definitions
│   └── migrations/        # SQL migrations
├── shared/                # Shared types
└── package.json           # Dependencies
```

## Key Pages

### `/` - Home
Main landing page with navigation to Scanner, Dashboard, and Monitor Mode.

### `/scanner` - QR Scanner
QR code scanning interface with student profile display and attendance registration.

### `/dashboard` - Admin Dashboard
Real-time attendance statistics, recent scans, search functionality, and alerts.

### `/monitor` - Monitor Mode
Full-screen display optimized for TV/projector with live updates.

### `/student-profile` - Student Details
Comprehensive student information including homework, exams, and payments.

### `/attendance-history` - Attendance Records
Student attendance history with statistics and download options.

### `/search` - Student Search
Search students by name, ID, or phone number.

### `/reports` - Reports & Exports
Generate attendance reports and export data to CSV.

## Database Schema

### Students Table
- `id`: Primary key
- `studentId`: Unique student identifier
- `fullName`: Student full name
- `grade`: Grade level
- `class`: Class section
- `teacher`: Assigned teacher
- `phone`: Student phone
- `parentPhone`: Parent contact
- `email`: Email address
- `profilePhoto`: Photo URL
- `subscriptionStatus`: active/expiring_soon/expired
- `remainingBalance`: Subscription balance

### Attendance Table
- `id`: Primary key
- `studentId`: Foreign key to Students
- `date`: Attendance date
- `time`: Attendance time
- `status`: present/absent/late
- `device`: Device used for scanning
- `operator`: Operator name
- `notes`: Additional notes

### Homework Table
- `id`: Primary key
- `studentId`: Foreign key to Students
- `homeworkName`: Assignment name
- `subject`: Subject
- `status`: submitted/missing/pending/late
- `dueDate`: Due date
- `submissionDate`: Submission date

### Exams Table
- `id`: Primary key
- `studentId`: Foreign key to Students
- `examName`: Exam name
- `subject`: Subject
- `score`: Score obtained
- `maxScore`: Maximum score
- `percentage`: Percentage
- `examDate`: Exam date
- `average`: Class average
- `ranking`: Student ranking

### Payments Table
- `id`: Primary key
- `studentId`: Foreign key to Students
- `amount`: Payment amount
- `paymentMethod`: Payment method
- `reference`: Payment reference
- `paymentDate`: Payment date
- `status`: pending/completed/failed

### ScanLogs Table
- `id`: Primary key
- `studentId`: Foreign key to Students
- `studentName`: Student name
- `device`: Device name
- `browser`: Browser information
- `operatingSystem`: OS information
- `ipAddress`: IP address
- `location`: Location
- `attendanceStatus`: Attendance status
- `subscriptionStatus`: Subscription status
- `examAverage`: Exam average
- `homeworkStatus`: Homework status
- `scanTime`: Scan timestamp

## API Endpoints

All API endpoints are tRPC procedures under `/api/trpc`.

### Scanner Routes
- `scanner.getStudent`: Get student profile by ID
- `scanner.registerAttendance`: Register attendance
- `scanner.logScan`: Log scan event

### Dashboard Routes
- `dashboard.getTodayStats`: Get today's statistics
- `dashboard.getRecentScans`: Get recent scans

### Student Routes
- `student.getProfile`: Get student profile
- `student.getHomework`: Get homework records
- `student.getExams`: Get exam records
- `student.getPayments`: Get payment records

### Authentication Routes
- `auth.me`: Get current user
- `auth.logout`: Logout user

## Security Features

- **Type-Safe API**: tRPC ensures type safety end-to-end
- **Authentication**: Manus OAuth integration
- **Protected Procedures**: Role-based access control
- **Input Validation**: Zod schema validation
- **CORS Protection**: Configured CORS policy
- **Session Management**: Secure session cookies

## Performance Optimization

- **Lazy Loading**: Components and images loaded on demand
- **Query Optimization**: Efficient database queries
- **Pagination**: Large lists paginated for performance
- **Caching**: Frequently accessed data cached
- **Bundle Optimization**: Optimized bundle size

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Mobile Support

- iOS Safari
- Android Chrome
- Responsive design for all screen sizes

## Testing

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test --watch

# Run specific test file
pnpm test server/auth.logout.test.ts
```

## Deployment

The application is ready for deployment to Manus hosting or any Node.js compatible platform.

### Manus Deployment

1. Save a checkpoint in the Management UI
2. Click the "Publish" button
3. Configure custom domain (optional)
4. Application will be deployed automatically

### Environment Variables for Production

Ensure all environment variables are configured in the production environment before deployment.

## Troubleshooting

### QR Scanner Not Working
- Check camera permissions in browser
- Ensure adequate lighting for QR code
- Try keyboard input for barcode scanner

### Dashboard Not Updating
- Check browser console for errors
- Verify database connection
- Restart dev server with `pnpm dev`

### Attendance Not Registering
- Verify student ID exists in database
- Check Google Apps Script API endpoint
- Review scan logs for errors

## Support & Documentation

For detailed integration guides, see the `references/` folder:
- `llm-integration.md` - AI features
- `voice-transcription.md` - Speech-to-text
- `image-generation.md` - Image generation
- `file-storage.md` - File uploads
- `data-api.md` - External data access
- `owner-notifications.md` - Push notifications
- `manus-oauth.md` - OAuth configuration

## License

MIT

## Version

1.0.0

---

**Edu Hub QR Scanner System** - Professional student attendance management
