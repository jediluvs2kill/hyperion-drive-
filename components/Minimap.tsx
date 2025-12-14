import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

interface MinimapProps {
    latitude: number;
    longitude: number;
    heading: number;
    zoom: number;
    mapType: 'dark' | 'satellite';
}

const Minimap: React.FC<MinimapProps> = ({ latitude, longitude, heading, zoom, mapType }) => {
    const mapRef = useRef<HTMLDivElement>(null);
    const mapInstanceRef = useRef<L.Map | null>(null);
    const tileLayerRef = useRef<L.TileLayer | null>(null);
    
    // Smooth Rotation Logic
    const [smoothHeading, setSmoothHeading] = useState(heading);
    const prevHeadingRef = useRef(heading);

    useEffect(() => {
        let current = heading;
        const prev = prevHeadingRef.current;
        const diff = current - prev;
        const adjustedDiff = ((diff + 180) % 360 + 360) % 360 - 180;
        setSmoothHeading(prevSmooth => prevSmooth + adjustedDiff);
        prevHeadingRef.current = current;
    }, [heading]);

    useEffect(() => {
        if (!mapRef.current) return;
        if (mapInstanceRef.current) return;

        // Initialize Map
        const map = L.map(mapRef.current, {
            zoomControl: false,
            attributionControl: false,
            dragging: false,
            scrollWheelZoom: false,
            boxZoom: false,
            keyboard: false,
            doubleClickZoom: false,
            touchZoom: false,
            zoomAnimation: true,
            fadeAnimation: true,
            inertia: false,
            zoom: zoom,
            zoomSnap: 0.1 // Allow fractional zooming
        });

        mapInstanceRef.current = map;
        map.setView([latitude, longitude], zoom);

        // Force a resize calculation after mount
        setTimeout(() => {
            map.invalidateSize();
        }, 100);

        return () => {
            map.remove();
            mapInstanceRef.current = null;
        };
    }, []);

    // Handle Map Type Changes
    useEffect(() => {
        if (!mapInstanceRef.current) return;
        
        if (tileLayerRef.current) {
            tileLayerRef.current.remove();
        }

        const url = mapType === 'satellite'
            ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

        const attribution = mapType === 'satellite'
             ? 'Tiles &copy; Esri'
             : '&copy; OpenStreetMap &copy; CARTO';

        tileLayerRef.current = L.tileLayer(url, {
            maxZoom: 20,
            subdomains: 'abcd',
            attribution
        }).addTo(mapInstanceRef.current);

    }, [mapType]);

    // Update View (Lat/Lon/Zoom)
    useEffect(() => {
        if (mapInstanceRef.current) {
            mapInstanceRef.current.setView([latitude, longitude], zoom, { animate: true, duration: 0.5 });
        }
    }, [latitude, longitude, zoom]);

    // Conditional Styles based on map type
    const filterStyle = mapType === 'satellite' 
        ? "brightness-[1.2] contrast-[1.1] saturate-[0.8]" // Satellite: Clean, slightly desaturated
        : "grayscale contrast-[0.7] brightness-[2.5]"; // Dark: Cyberpunk style

    return (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
             <div 
                className="absolute left-1/2 top-1/2 w-[150%] h-[150%] -translate-x-1/2 -translate-y-1/2 transition-transform duration-500 ease-out will-change-transform"
                style={{ transform: `translate(-50%, -50%) rotate(${-smoothHeading}deg)` }}
             >
                <div ref={mapRef} className={`w-full h-full transition-all duration-700 ${filterStyle}`} />
             </div>
        </div>
    );
};

export default Minimap;