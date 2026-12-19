# CampusSlot — Smart Campus Resource Booking System

**K.S. Institute of Technology (KSIT), Bengaluru**

CampusSlot is a full-stack web application designed to centralize campus resource discovery, real-time availability checking, conflict-free reservation workflows, digital QR pass verification, and administrative approvals for students, faculty members, and campus administrators.

-----

## Key Features

- **Role-Based Access Control (RBAC)**: Separate experiences for **Students**, **Faculty** (including recurring weekly academic bookings), and **Administrators** (approval queue, resource CRUD, maintenance & timetable blocks, user management, and analytics). Students cannot self-assign faculty or admin roles.
- **Split-Screen Authentication + Instant Demo Mode**: Works immediately after installation with persistent `localStorage` and real-time cross-tab synchronization (`BroadcastChannel` + `storage` events) between Student, Faculty, and Admin views. Connects seamlessly to Supabase Auth/PostgreSQL when configured.
- **Interactive IST Availability Calendar**: Daily, Weekly, and Monthly views in `Asia/Kolkata` (IST) with 30-minute time slots (8:00 AM – 6:00 PM), consecutive slot selection, and color-coded availability.
- **Smart Conflict Detection & Recommendations**: Prevents double bookings, overlapping windows, maintenance conflicts, academic timetable collisions, past-date bookings, out-of-hours requests, and over-capacity reservations—automatically recommending the next 3 open slots, similar available resources, and alternative dates.
- **Smart Find (Rule-Based Matcher)**: Natural-language and structured constraint matching without any paid AI APIs.
- **Live Campus Availability Board**: Schematic building-and-floor view with live schedule-based counters and room statuses.
- **Digital Booking Pass (QR + PDF + `.ics`)**: Generates a scannable QR pass linked to a privacy-preserving verification route (`/verify/:token`) that never exposes personal user details, plus downloadable PDF and calendar invites.
- **Admin Analytics & Resource Governance**: Interactive Recharts dashboards (weekly trends, top resources, department breakdown, peak hours, approval stats), resource archiving, maintenance scheduling, and academic timetable blocking.

------

## Project Structure

```text
campusslot/
├── database/
│   ├── migrations/001_initial_schema.sql
│   ├── schema.sql          # Full PostgreSQL + RLS + GIST exclusion constraints + RPCs
│   └── seed.sql            # Sample departments, equipment, and 20 demonstration resources
├── public/images/          # Local campus & laboratory photographs
├── src/
│   ├── components/
│   │   ├── layout/         # Collapsible sidebar & top navigation bar
│   │   └── ui/             # Badges, animated counters, skeleton loaders, dialogs
│   ├── context/            # CampusContext (state + cross-tab sync), ThemeContext, ToastContext
│   ├── data/               # Demonstration inventory, profiles, relative-date bookings
│   ├── pages/              # Student, Faculty, Public Verify, and Admin pages
│   ├── services/           # Supabase client wrapper
│   ├── types/              # TypeScript domain models
│   └── utils/              # IST time helpers, conflict engine, Smart Find, PDF & ICS exporters
├── .env.example
└── package.json
```

---

## Local Installation & Running

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Start the development server**
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.
   - Use the **Development Demo Access** cards on the login screen to sign in immediately as:
     - **Student**: Divya Niranjan (`CSE (IoT, Cybersecurity and Blockchain)`)
     - **Faculty**: Dr. Ananya Rao
     - **Administrator**: Campus Administrator

---

## Supabase Production Setup (Optional)

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `database/schema.sql` followed by `database/seed.sql`.
3. Copy `.env.example` to `.env` and set your project credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
4. Never place `service_role` keys inside frontend `.env` variables.

-----

## GitHub & Vercel Deployment

1. **Push to GitHub**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: CampusSlot Smart Campus Resource Booking System"
   git branch -M main
   git remote add origin https://github.com/<your-username>/campusslot.git
   git push -u origin main
   ```
2. **Deploy to Vercel**
   - Import the GitHub repository in [vercel.com](https://vercel.com).
   - Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`.
   - Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Environment Variables (or omit to run in Demo Mode).
3. ## Contributors
   -bhargav0720
   -muhammedumer2214
   
   

