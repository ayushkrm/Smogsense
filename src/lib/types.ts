export interface Place {
  name: string;
  lat: number;
  lon: number;
  country?: string;
  admin?: string;
}

export interface Pollutants {
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  so2: number;
  co: number;
}

export interface Weather {
  tempC: number;
  humidity: number;
  windKmh: number;
}

export interface HourPoint {
  time: string; // ISO local time
  aqi: number | null;
  pm25: number | null;
}

export interface AirSnapshot {
  place: Place;
  fetchedAt: string;
  current: Pollutants;
  weather: Weather;
  hourly: HourPoint[]; // next ~24h starting now
}

export type CommuteMode = 'petrol_car' | 'diesel_car' | 'two_wheeler' | 'auto_cng' | 'bus' | 'metro' | 'cycle_walk' | 'wfh';
export type CookingFuel = 'lpg_png' | 'electric' | 'biomass_kerosene';
export type Heating = 'none' | 'electric' | 'gas' | 'wood_coal';

export interface Profile {
  householdSize: number;
  hasChildren: boolean;
  hasElderly: boolean;
  hasSensitive: boolean; // asthma / heart / lung condition
  commuteMode: CommuteMode;
  commuteKm: number; // one way
  commuteDays: number; // per week
  cookingFuel: CookingFuel;
  heating: Heating;
  hasPurifier: boolean;
  exercise: 'morning' | 'evening' | 'none';
}

export interface RoutineItem { time: string; activity: string; why: string }
export interface Hack { title: string; detail: string; impact: string }
export interface Alternative { current: string; swap: string; impact: string }

export interface Plan {
  summary: string;
  riskLevel: 'low' | 'moderate' | 'high' | 'severe';
  routine: RoutineItem[];
  indoorHacks: Hack[];
  alternatives: Alternative[];
  healthAlerts: string[];
  source: 'gemini' | 'offline';
}
