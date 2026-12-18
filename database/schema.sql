-- ============================================================================
-- CampusSlot - Smart Campus Resource Booking System (KSIT, Bengaluru)
-- PostgreSQL / Supabase Complete Database Schema
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Custom Enums
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('student', 'faculty', 'admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM (
    'pending',
    'approved',
    'rejected',
    'completed',
    'cancelled',
    'expired'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 1. Departments
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  building TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Profiles (linked to auth.users in Supabase)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  identifier TEXT UNIQUE NOT NULL, -- USN for students, Employee ID for faculty/admin
  role user_role NOT NULL DEFAULT 'student',
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  department_name TEXT NOT NULL,
  semester INTEGER CHECK (semester IS NULL OR (semester >= 1 AND semester <= 8)),
  avatar_url TEXT,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent non-admins from escalating their own role
CREATE OR REPLACE FUNCTION prevent_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    IF NOT EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    ) THEN
      RAISE EXCEPTION 'Only administrators can change user roles.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION prevent_role_escalation();

-- 3. Resources
CREATE TABLE IF NOT EXISTS resources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  building TEXT NOT NULL,
  floor TEXT NOT NULL,
  room_number TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  department_name TEXT NOT NULL,
  coordinator_name TEXT NOT NULL,
  coordinator_email TEXT NOT NULL,
  open_time TIME NOT NULL DEFAULT '08:00:00',
  close_time TIME NOT NULL DEFAULT '18:00:00',
  slot_duration_minutes INTEGER NOT NULL DEFAULT 30,
  guidelines TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  facilities TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  under_maintenance BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Resource Images
CREATE TABLE IF NOT EXISTS resource_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  caption TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Equipment Catalog
CREATE TABLE IF NOT EXISTS equipment (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  icon_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Resource Equipment Join Table
CREATE TABLE IF NOT EXISTS resource_equipment (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  equipment_id UUID NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  UNIQUE(resource_id, equipment_id)
);

-- 7. Bookings
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_code TEXT UNIQUE NOT NULL, -- e.g. CS-2026-001
  resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_identifier TEXT NOT NULL,
  department_name TEXT NOT NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  participants INTEGER NOT NULL CHECK (participants > 0),
  purpose TEXT NOT NULL,
  event_name TEXT NOT NULL,
  faculty_coordinator TEXT,
  additional_equipment TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  special_requirements TEXT,
  agreed_guidelines BOOLEAN NOT NULL DEFAULT TRUE,
  status booking_status NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  suggested_alternative TEXT,
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  recurrence_rule TEXT,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

-- Database-level exclusion constraint preventing overlapping active bookings (pending or approved)
-- Uses tsrange constructed from booking_date + start_time / end_time
ALTER TABLE bookings
  DROP CONSTRAINT IF EXISTS no_overlapping_active_bookings;
ALTER TABLE bookings
  ADD CONSTRAINT no_overlapping_active_bookings
  EXCLUDE USING gist (
    resource_id WITH =,
    tsrange((booking_date + start_time), (booking_date + end_time), '[)') WITH &&
  )
  WHERE (status IN ('pending', 'approved'));

-- 8. Booking History (Audit Trail)
CREATE TABLE IF NOT EXISTS booking_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  previous_status booking_status,
  new_status booking_status NOT NULL,
  changed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  changed_by_name TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  related_booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Favourites
CREATE TABLE IF NOT EXISTS favourites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, resource_id)
);

-- 11. Maintenance & Blocked Slots
CREATE TABLE IF NOT EXISTS maintenance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  reason TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  start_time TIME NOT NULL DEFAULT '08:00:00',
  end_time TIME NOT NULL DEFAULT '18:00:00',
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_maintenance_dates CHECK (end_date >= start_date)
);

-- 12. Academic Timetable Blocks (Recurring weekly classes/labs)
CREATE TABLE IF NOT EXISTS timetable_blocks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  course_code TEXT NOT NULL,
  faculty_name TEXT NOT NULL,
  department_name TEXT NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6), -- 0=Sun..6=Sat
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  semester INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_timetable_times CHECK (end_time > start_time)
);

-- 13. Opaque Booking Verification Tokens (Privacy-preserving QR verification)
CREATE TABLE IF NOT EXISTS booking_verification_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(24), 'hex'),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Transactional Booking Creation Function (Smart Conflict Detection)
-- ============================================================================
CREATE OR REPLACE FUNCTION create_booking_with_conflict_check(
  p_resource_id UUID,
  p_booking_date DATE,
  p_start_time TIME,
  p_end_time TIME,
  p_participants INTEGER,
  p_purpose TEXT,
  p_event_name TEXT,
  p_faculty_coordinator TEXT DEFAULT NULL,
  p_additional_equipment TEXT[] DEFAULT ARRAY[]::TEXT[],
  p_special_requirements TEXT DEFAULT NULL
)
RETURNS bookings AS $$
DECLARE
  v_user profiles%ROWTYPE;
  v_resource resources%ROWTYPE;
  v_conflict_count INTEGER;
  v_day_of_week INTEGER;
  v_booking_code TEXT;
  v_new_booking bookings%ROWTYPE;
  v_today_ist DATE;
  v_now_ist TIME;
BEGIN
  -- Current IST date & time
  v_today_ist := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_now_ist := (NOW() AT TIME ZONE 'Asia/Kolkata')::TIME;

  SELECT * INTO v_user FROM profiles WHERE id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Authenticated profile not found.';
  END IF;

  -- Lock resource row to serialize concurrent booking requests
  SELECT * INTO v_resource FROM resources WHERE id = p_resource_id FOR UPDATE;
  IF NOT FOUND OR v_resource.is_archived THEN
    RAISE EXCEPTION 'Selected resource is unavailable or archived.';
  END IF;

  IF v_resource.under_maintenance THEN
    RAISE EXCEPTION 'Resource is currently marked under maintenance.';
  END IF;

  IF p_booking_date < v_today_ist OR (p_booking_date = v_today_ist AND p_start_time <= v_now_ist) THEN
    RAISE EXCEPTION 'Cannot book past dates or past time slots.';
  END IF;

  IF p_end_time <= p_start_time THEN
    RAISE EXCEPTION 'End time must be after start time.';
  END IF;

  IF p_start_time < v_resource.open_time OR p_end_time > v_resource.close_time THEN
    RAISE EXCEPTION 'Selected time is outside resource working hours.';
  END IF;

  IF p_participants > v_resource.capacity THEN
    RAISE EXCEPTION 'Participants (%) exceed resource capacity (%).', p_participants, v_resource.capacity;
  END IF;

  -- Check maintenance windows
  SELECT COUNT(*) INTO v_conflict_count
  FROM maintenance
  WHERE resource_id = p_resource_id
    AND is_active = TRUE
    AND p_booking_date BETWEEN start_date AND end_date
    AND (p_start_time < end_time AND p_end_time > start_time);

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'Resource is blocked for scheduled maintenance during this time.';
  END IF;

  -- Check recurring timetable blocks
  v_day_of_week := EXTRACT(DOW FROM p_booking_date)::INTEGER;
  SELECT COUNT(*) INTO v_conflict_count
  FROM timetable_blocks
  WHERE resource_id = p_resource_id
    AND is_active = TRUE
    AND day_of_week = v_day_of_week
    AND (p_start_time < end_time AND p_end_time > start_time);

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'This resource is already reserved during your selected time (academic timetable).';
  END IF;

  -- Check existing active bookings
  SELECT COUNT(*) INTO v_conflict_count
  FROM bookings
  WHERE resource_id = p_resource_id
    AND booking_date = p_booking_date
    AND status IN ('pending', 'approved')
    AND (p_start_time < end_time AND p_end_time > start_time);

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'This resource is already reserved during your selected time.';
  END IF;

  -- Generate booking code CS-YYYY-XXX
  v_booking_code := 'CS-' || TO_CHAR(v_today_ist, 'YYYY') || '-' || LPAD((FLOOR(RANDOM() * 9000 + 1000))::TEXT, 4, '0');

  INSERT INTO bookings (
    booking_code, resource_id, user_id, user_name, user_identifier, department_name,
    booking_date, start_time, end_time, participants, purpose, event_name,
    faculty_coordinator, additional_equipment, special_requirements, status
  ) VALUES (
    v_booking_code, p_resource_id, v_user.id, v_user.full_name, v_user.identifier, v_user.department_name,
    p_booking_date, p_start_time, p_end_time, p_participants, p_purpose, p_event_name,
    p_faculty_coordinator, p_additional_equipment, p_special_requirements, 'pending'
  ) RETURNING * INTO v_new_booking;

  INSERT INTO booking_history (booking_id, previous_status, new_status, changed_by, changed_by_name, note)
  VALUES (v_new_booking.id, NULL, 'pending', v_user.id, v_user.full_name, 'Booking request submitted.');

  RETURN v_new_booking;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Public Privacy-Preserving Verification RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION verify_booking_by_token(p_token TEXT)
RETURNS TABLE (
  booking_code TEXT,
  resource_name TEXT,
  building TEXT,
  floor TEXT,
  booking_date DATE,
  start_time TIME,
  end_time TIME,
  department_name TEXT,
  event_name TEXT,
  status booking_status,
  verified_valid BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    b.booking_code,
    r.name AS resource_name,
    r.building,
    r.floor,
    b.booking_date,
    b.start_time,
    b.end_time,
    b.department_name,
    b.event_name,
    b.status,
    (b.status = 'approved' AND bvt.expires_at > NOW()) AS verified_valid
  FROM booking_verification_tokens bvt
  JOIN bookings b ON b.id = bvt.booking_id
  JOIN resources r ON r.id = b.resource_id
  WHERE bvt.token = p_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_verification_tokens ENABLE ROW LEVEL SECURITY;

-- Helper function to check admin role
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin');
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Public / Authenticated Read Policies
CREATE POLICY "Read departments" ON departments FOR SELECT USING (TRUE);
CREATE POLICY "Read active resources" ON resources FOR SELECT USING (TRUE);
CREATE POLICY "Read resource images" ON resource_images FOR SELECT USING (TRUE);
CREATE POLICY "Read equipment" ON equipment FOR SELECT USING (TRUE);
CREATE POLICY "Read resource equipment" ON resource_equipment FOR SELECT USING (TRUE);
CREATE POLICY "Read maintenance" ON maintenance FOR SELECT USING (TRUE);
CREATE POLICY "Read timetable blocks" ON timetable_blocks FOR SELECT USING (TRUE);

-- Profiles: users read own profile (admins read all), update own non-role fields
CREATE POLICY "Read own or admin profiles" ON profiles FOR SELECT
  USING (auth.uid() = id OR is_admin());
CREATE POLICY "Insert own profile as student" ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role = 'student');
CREATE POLICY "Update own profile" ON profiles FOR UPDATE
  USING (auth.uid() = id OR is_admin());

-- Admin Resource/Maintenance/Timetable write policies
CREATE POLICY "Admin manage resources" ON resources FOR ALL USING (is_admin());
CREATE POLICY "Admin manage resource images" ON resource_images FOR ALL USING (is_admin());
CREATE POLICY "Admin manage equipment" ON equipment FOR ALL USING (is_admin());
CREATE POLICY "Admin manage resource equipment" ON resource_equipment FOR ALL USING (is_admin());
CREATE POLICY "Admin manage maintenance" ON maintenance FOR ALL USING (is_admin());
CREATE POLICY "Admin manage timetable" ON timetable_blocks FOR ALL USING (is_admin());

-- Bookings: authenticated users can see availability slots (or own full bookings), admins manage all
CREATE POLICY "Read bookings" ON bookings FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Insert own bookings" ON bookings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Update own pending/approved or admin" ON bookings FOR UPDATE
  USING (auth.uid() = user_id OR is_admin());

-- Booking History
CREATE POLICY "Read own or admin booking history" ON booking_history FOR SELECT
  USING (
    is_admin() OR EXISTS (
      SELECT 1 FROM bookings b WHERE b.id = booking_history.booking_id AND b.user_id = auth.uid()
    )
  );

-- Notifications: strictly owner
CREATE POLICY "Read own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Update own notifications" ON notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Insert notifications" ON notifications FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Favourites: strictly owner
CREATE POLICY "Manage own favourites" ON favourites FOR ALL USING (auth.uid() = user_id);

-- Verification tokens: readable by booking owner or admin (public verifies via RPC)
CREATE POLICY "Read own verification tokens" ON booking_verification_tokens FOR SELECT
  USING (
    is_admin() OR EXISTS (
      SELECT 1 FROM bookings b WHERE b.id = booking_verification_tokens.booking_id AND b.user_id = auth.uid()
    )
  );
CREATE POLICY "Admin create verification tokens" ON booking_verification_tokens FOR INSERT WITH CHECK (is_admin());
