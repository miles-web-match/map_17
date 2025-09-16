export interface User {
  id: string;
  role: 'admin' | 'customer';
  name: string;
  email: string;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface Place {
  id: string;
  name: string;
  description: string;
  category: string;
  country: string;
  state: string;
  city: string;
  latitude: number;
  longitude: number;
  images: string[];
  created_by: string;
  published: boolean;
  created_at: string;
  favorites_count?: number;
}

export interface Favorite {
  id: string;
  user_id: string;
  place_id: string;
  created_at: string;
  place?: Place;
}

export interface NewsItem {
  id: string;
  region: string;
  category: string;
  top10_json: {
    rank: number;
    title: string;
    description: string;
  }[];
  generated_at: string;
  ttl: string;
}

export interface LocationData {
  countries: { code: string; name: string }[];
  states: { [country: string]: { code: string; name: string }[] };
  cities: { [state: string]: { code: string; name: string }[] };
}