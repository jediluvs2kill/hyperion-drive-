import { useState, useEffect, useRef } from 'react';
import { Coordinates } from '../types';

export const useGeolocation = (isDemoMode: boolean) => {
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);

  // Demo mode state
  const demoSpeedRef = useRef(0);
  const demoDirectionRef = useRef(1);
  const demoLatRef = useRef(37.7749); // Mock SF location
  const demoLonRef = useRef(-122.4194);
  const demoHeadingRef = useRef(90);

  useEffect(() => {
    if (isDemoMode) {
      if (watchId.current !== null) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }

      const interval = setInterval(() => {
        // Simulate acceleration and deceleration
        let change = Math.random() * 2;
        if (demoSpeedRef.current > 120) demoDirectionRef.current = -1;
        if (demoSpeedRef.current < 10) demoDirectionRef.current = 1;
        
        // Randomly cruise
        if (Math.random() > 0.9) change = 0;

        demoSpeedRef.current += change * demoDirectionRef.current;
        demoSpeedRef.current = Math.max(0, demoSpeedRef.current);

        // Simulate Heading Change slowly
        demoHeadingRef.current = (demoHeadingRef.current + (Math.random() - 0.5) * 2) % 360;

        // Calculate new position based on speed
        const speedMs = demoSpeedRef.current / 3.6;
        const timeStep = 0.1; // 100ms
        const distMeters = speedMs * timeStep;

        const dLat = (distMeters * Math.cos(demoHeadingRef.current * Math.PI / 180)) / 111132;
        const dLon = (distMeters * Math.sin(demoHeadingRef.current * Math.PI / 180)) / (111132 * Math.cos(demoLatRef.current * Math.PI / 180));

        demoLatRef.current += dLat;
        demoLonRef.current += dLon;

        setCoords({
          latitude: demoLatRef.current, 
          longitude: demoLonRef.current,
          accuracy: 10,
          speed: speedMs, // m/s
          heading: demoHeadingRef.current < 0 ? demoHeadingRef.current + 360 : demoHeadingRef.current,
          satellites: Math.floor(Math.random() * 4) + 9 // Simulate 9-13 satellites
        });
      }, 100);

      return () => clearInterval(interval);
    } else {
      if (!navigator.geolocation) {
        setError('Geolocation is not supported by your browser');
        return;
      }

      const success = (position: GeolocationPosition) => {
        const acc = position.coords.accuracy;
        let estimatedSats = 0;
        
        if (acc <= 5) estimatedSats = 12;      // Excellent
        else if (acc <= 10) estimatedSats = 9; // Good
        else if (acc <= 20) estimatedSats = 7; // Fair
        else if (acc <= 50) estimatedSats = 5; // Weak
        else estimatedSats = 3;                // Poor

        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed,
          heading: position.coords.heading,
          satellites: estimatedSats
        });
        setError(null);
      };

      const fail = (err: GeolocationPositionError) => {
        console.warn("High accuracy geolocation failed, trying low accuracy...", err.message);
        // Fallback to low accuracy if high accuracy fails
        navigator.geolocation.getCurrentPosition(success, (lowAccErr) => {
             setError(lowAccErr.message);
        }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 });
      };

      const options = {
        enableHighAccuracy: true,
        timeout: 5000, // Reduced timeout to fail faster to fallback
        maximumAge: 0
      };

      watchId.current = navigator.geolocation.watchPosition(success, fail, options);

      return () => {
        if (watchId.current !== null) {
          navigator.geolocation.clearWatch(watchId.current);
        }
      };
    }
  }, [isDemoMode]);

  return { coords, error };
};