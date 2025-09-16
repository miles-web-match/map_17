/*
  # Complete Boltnews Database Schema

  This migration creates the complete database schema for the Boltnews mobile application.
  
  ## Tables Created:
  
  1. **users** - User profiles with role-based access (admin/customer)
     - id (uuid, primary key)
     - role (text, admin/customer)
     - name (text)
     - email (text, unique)
     - status (text, active/inactive)
     - created_at (timestamptz)

  2. **places** - Tourist places/locations registered by admins
     - id (uuid, primary key)
     - name (text)
     - description (text)
     - category (text)
     - country, state, city (text)
     - latitude, longitude (numeric)
     - images (text array)
     - created_by (uuid, foreign key)
     - published (boolean)
     - created_at (timestamptz)

  3. **favorites** - User favorites relationship
     - id (uuid, primary key)
     - user_id (uuid, foreign key)
     - place_id (uuid, foreign key)
     - created_at (timestamptz)
     - Unique constraint on (user_id, place_id)

  4. **news** - AI-generated news content with caching
     - id (uuid, primary key)
     - region (text)
     - category (text)
     - top10_json (jsonb)
     - generated_at (timestamptz)
     - ttl (timestamptz)

  ## Security:
  - Row Level Security (RLS) enabled on all tables
  - Policies for authenticated users based on roles
  - Admin-only access for user management
  - User-specific access for favorites

  ## Extensions:
  - PostGIS for geographic data (latitude/longitude)
  - UUID extension for primary keys
*/

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Create users table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS users (
  id uuid REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'customer')),
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz DEFAULT now()
);

-- Create places table
CREATE TABLE IF NOT EXISTS places (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL,
  category text NOT NULL DEFAULT 'General',
  country text NOT NULL,
  state text,
  city text,
  latitude numeric NOT NULL,
  longitude numeric NOT NULL,
  images text[] DEFAULT '{}',
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  published boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create favorites table
CREATE TABLE IF NOT EXISTS favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  place_id uuid REFERENCES places(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, place_id)
);

-- Create news table for AI-generated content
CREATE TABLE IF NOT EXISTS news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  top10_json jsonb NOT NULL,
  generated_at timestamptz DEFAULT now(),
  ttl timestamptz NOT NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_places_location ON places(country, state, city);
CREATE INDEX IF NOT EXISTS idx_places_category ON places(category);
CREATE INDEX IF NOT EXISTS idx_places_published ON places(published);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_place ON favorites(place_id);
CREATE INDEX IF NOT EXISTS idx_news_region_category ON news(region, category);
CREATE INDEX IF NOT EXISTS idx_news_ttl ON news(ttl);

-- Enable Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE places ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE news ENABLE ROW LEVEL SECURITY;

-- Users policies
CREATE POLICY "Users can read own profile" ON users
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Admins can read all users" ON users
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can manage all users" ON users
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Places policies
CREATE POLICY "Anyone can read published places" ON places
  FOR SELECT TO authenticated
  USING (published = true);

CREATE POLICY "Admins can manage all places" ON places
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Favorites policies
CREATE POLICY "Users can read own favorites" ON favorites
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can manage own favorites" ON favorites
  FOR ALL TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can read all favorites" ON favorites
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- News policies
CREATE POLICY "Anyone can read news" ON news
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Admins can manage news" ON news
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Function to automatically create user profile
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO users (id, name, email, role, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'customer'),
    'active'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create user profile on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Insert sample data for development
INSERT INTO users (id, name, email, role, status) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Admin User', 'admin@boltnews.com', 'admin', 'active'),
  ('00000000-0000-0000-0000-000000000002', 'John Customer', 'john@example.com', 'customer', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO places (name, description, category, country, state, city, latitude, longitude, created_by) VALUES
  ('Golden Gate Bridge', 'Iconic suspension bridge connecting San Francisco and Marin County', 'Landmark', 'US', 'CA', 'SF', 37.8199, -122.4783, '00000000-0000-0000-0000-000000000001'),
  ('Times Square', 'Commercial intersection and entertainment center in Manhattan', 'Entertainment', 'US', 'NY', 'NYC', 40.7580, -73.9855, '00000000-0000-0000-0000-000000000001'),
  ('Hollywood Walk of Fame', 'Series of permanent public monuments to achievement in entertainment', 'Entertainment', 'US', 'CA', 'LA', 34.1022, -118.2437, '00000000-0000-0000-0000-000000000001')
ON CONFLICT DO NOTHING;