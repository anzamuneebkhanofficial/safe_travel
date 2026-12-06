'use client';

import { useEffect, useRef } from 'react';
import { APIProvider, Map, useMap } from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';

const PAKISTAN_CENTER = { lat: 31.5204, lng: 74.3587 };

export function decodePolyline(encoded) {
  if (!encoded) return [];
  const poly = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return poly;
}

function MapOverlays({
  routes = [],
  selectedIndex = 0,
  markers = [],
  vehiclePos = null,
  navigationMode = false,
  followCamera = true,
}) {
  const map = useMap();
  const hasFittedRef = useRef(false);

  // Draw route polylines & crisp pixel-sized markers
  useEffect(() => {
    if (!map || typeof window === 'undefined' || !window.google?.maps) return;

    const polylines = [];
    const bounds = new window.google.maps.LatLngBounds();
    let hasPoints = false;

    const ordered = [...routes].sort((a, b) =>
      a.index === selectedIndex ? 1 : b.index === selectedIndex ? -1 : 0
    );

    for (const r of ordered) {
      const path = r.polyline ? decodePolyline(r.polyline) : r.samplePoints || [];
      if (path.length === 0) continue;

      const isSelected = r.index === selectedIndex;
      const line = new window.google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: isSelected ? '#64FFDA' : '#8892B0',
        strokeOpacity: isSelected ? 0.95 : 0.45,
        strokeWeight: isSelected ? 6 : 4,
        zIndex: isSelected ? 10 : 2,
        map,
      });
      polylines.push(line);

      if (isSelected || routes.length === 1) {
        path.forEach((p) => {
          bounds.extend(p);
          hasPoints = true;
        });
      }
    }

    // Crisp pixel-sized markers (never huge km-wide blobs)
    const mapMarkers = [];
    markers.forEach((m) => {
      if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return;
      bounds.extend({ lat: m.lat, lng: m.lng });
      hasPoints = true;

      const pin = new window.google.maps.Marker({
        position: { lat: m.lat, lng: m.lng },
        map,
        title: m.label || '',
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: m.color || '#64FFDA',
          fillOpacity: 1,
          strokeColor: '#0A192F',
          strokeWeight: 3,
        },
        zIndex: 15,
      });
      mapMarkers.push(pin);
    });

    if (!navigationMode && hasPoints && !hasFittedRef.current) {
      map.fitBounds(bounds, 48);
      hasFittedRef.current = true;
    }

    return () => {
      polylines.forEach((p) => p.setMap(null));
      mapMarkers.forEach((mk) => mk.setMap(null));
    };
  }, [map, routes, selectedIndex, markers, navigationMode]);

  // Live vehicle / rider puck & street-level navigation camera
  useEffect(() => {
    if (!map || typeof window === 'undefined' || !window.google?.maps || !vehiclePos) return;
    if (typeof vehiclePos.lat !== 'number' || typeof vehiclePos.lng !== 'number') return;

    const riderMarker = new window.google.maps.Marker({
      position: vehiclePos,
      map,
      zIndex: 30,
      icon: {
        path:
          typeof vehiclePos.heading === 'number'
            ? window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW
            : window.google.maps.SymbolPath.CIRCLE,
        scale: typeof vehiclePos.heading === 'number' ? 6 : 9,
        rotation: vehiclePos.heading || 0,
        fillColor: '#64FFDA',
        fillOpacity: 1,
        strokeColor: '#0A192F',
        strokeWeight: 2.5,
      },
    });

    if (navigationMode && followCamera) {
      map.panTo(vehiclePos);
      if ((map.getZoom() || 0) < 15) {
        map.setZoom(17);
      }
    }

    return () => {
      riderMarker.setMap(null);
    };
  }, [map, vehiclePos, navigationMode, followCamera]);

  return null;
}

export function SafeMap({
  center = PAKISTAN_CENTER,
  zoom = 7,
  routes = [],
  selectedIndex = 0,
  markers = [],
  vehiclePos = null,
  navigationMode = false,
  followCamera = true,
  onUserPan,
  onMapClick,
  className = '',
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
  const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID;

  if (!apiKey) {
    return (
      <div
        className={`bg-[#172A45] border border-[#8892B0]/20 rounded-[24px] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <MapPin className="w-8 h-8 text-[#64FFDA] mb-2" aria-hidden="true" />
        <p className="text-sm font-semibold text-[#E6F1FF]">Map preview</p>
        <p className="text-xs text-[#8892B0] mt-1 max-w-xs">
          Add <code className="text-[#64FFDA]">NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY</code> in{' '}
          <code>frontend/.env.local</code> to load Google Maps.
        </p>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-[24px] border border-[#8892B0]/20 ${className}`}>
      <APIProvider apiKey={apiKey}>
        <Map
          defaultCenter={vehiclePos || center}
          defaultZoom={navigationMode ? 17 : zoom}
          mapId={mapId || undefined}
          colorScheme="DARK"
          disableDefaultUI
          gestureHandling="greedy"
          onDragstart={() => onUserPan?.()}
          onClick={(e) => {
            if (onMapClick && e.detail?.latLng) {
              onMapClick(e.detail.latLng);
            }
          }}
        >
          <MapOverlays
            routes={routes}
            selectedIndex={selectedIndex}
            markers={markers}
            vehiclePos={vehiclePos}
            navigationMode={navigationMode}
            followCamera={followCamera}
          />
        </Map>
      </APIProvider>
    </div>
  );
}
