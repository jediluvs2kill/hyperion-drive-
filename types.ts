export interface Coordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
  speed: number | null;
  heading: number | null;
  satellites?: number;
}

export interface DriveStats {
  maxSpeed: number;
  avgSpeed: number;
  distance: number; // in km
  duration: number; // in seconds
}

export enum DriveMode {
  ECO = 'ECO',
  SPORT = 'SPORT',
  CRUISE = 'CRUISE'
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  groundingLinks?: Array<{uri: string; title: string}>;
}