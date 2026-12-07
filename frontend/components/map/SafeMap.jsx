'use client';

import { useEffect, useRef } from 'react';
import { APIProvider, Map, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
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
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return poly;
}

function getVehicleSvg(vehicle) {
  if (vehicle === 'motorcycle') {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0A192F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h-5l-2 5h8l2.5 6.5"/><path d="M12 6l2-3h3"/></svg>`;
  }
  if (vehicle === 'walking') {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0A192F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2"/><path d="M13 8.5l-2.5 5 3 3.5V21"/><path d="M9.5 14l-2.5 6"/><path d="M10.5 8.5L7 12"/><path d="M13.5 8.5l3.5 3"/></svg>`;
  }
  // Car default
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0A192F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>`;
}

function createVehicleElement(vehicle) {
  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;pointer-events:none;';

  const cone = document.createElement('div');
  cone.dataset.role = 'cone';
  cone.style.cssText =
    'position:absolute;top:-6px;left:50%;width:0;height:0;margin-left:-7px;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:12px solid #64FFDA;transform-origin:7px 28px;transition:transform 250ms ease-out;';

  const badge = document.createElement('div');
  badge.style.cssText =
    'width:36px;height:36px;border-radius:9999px;background:#64FFDA;border:3px solid #0A192F;box-shadow:0 0 14px rgba(100,255,218,0.65);display:flex;align-items:center;justify-content:center;';
  badge.innerHTML = getVehicleSvg(vehicle);

  wrapper.appendChild(cone);
  wrapper.appendChild(badge);
  return wrapper;
}

function createPinElement(color, labelText) {
  const el = document.createElement('div');
  el.style.cssText = `min-width:24px;height:24px;padding:0 6px;border-radius:9999px;background:${color};border:2.5px solid #0A192F;color:#0A192F;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.45);`;
  el.textContent = labelText || '';
  return el;
}

const TRAFFIC_COLORS = {
  NORMAL: '#64FFDA',
  SLOW: '#FBBF24',
  TRAFFIC_JAM: '#EF4444',
};

function MapOverlays({
  routes = [],
  selectedIndex = 0,
  markers = [],
  vehicle = 'car',
  vehiclePos = null,
  navigationMode = false,
  followCamera = true,
  headingUp = true,
}) {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');
  const lastBoundsKeyRef = useRef('');
  const riderMarkerRef = useRef(null);
  const riderElRef = useRef(null);
  const riderVehicleRef = useRef(vehicle);

  // Draw route polylines (with traffic segments) & endpoint/stop pins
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
      const baseLine = new window.google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: isSelected ? '#64FFDA' : '#8892B0',
        strokeOpacity: isSelected ? 0.9 : 0.4,
        strokeWeight: isSelected ? 6 : 4,
        zIndex: isSelected ? 10 : 2,
        map,
      });
      polylines.push(baseLine);

      // Overlay traffic speed intervals on selected route
      if (isSelected && Array.isArray(r.speedReadingIntervals) && r.speedReadingIntervals.length > 0) {
        r.speedReadingIntervals.forEach((seg) => {
          const color = TRAFFIC_COLORS[seg.speed];
          if (!color || seg.speed === 'NORMAL') return;
          const start = seg.startPolylinePointIndex ?? 0;
          const end = seg.endPolylinePointIndex ?? path.length - 1;
          const slice = path.slice(start, end + 1);
          if (slice.length >= 2) {
            polylines.push(
              new window.google.maps.Polyline({
                path: slice,
                geodesic: true,
                strokeColor: color,
                strokeOpacity: 0.95,
                strokeWeight: 6,
                zIndex: 12,
                map,
              })
            );
          }
        });
      }

      if (isSelected || routes.length === 1) {
        path.forEach((p) => {
          bounds.extend(p);
          hasPoints = true;
        });
      }
    }

    const pinMarkers = [];
    markers.forEach((m, idx) => {
      if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return;
      bounds.extend({ lat: m.lat, lng: m.lng });
      hasPoints = true;

      if (markerLib?.AdvancedMarkerElement) {
        const adv = new markerLib.AdvancedMarkerElement({
          map,
          position: { lat: m.lat, lng: m.lng },
          title: m.label || '',
          content: createPinElement(m.color || '#64FFDA', m.badge || String(idx + 1)),
          zIndex: 15,
        });
        pinMarkers.push({ remove: () => { adv.map = null; } });
      } else {
        const mk = new window.google.maps.Marker({
          position: { lat: m.lat, lng: m.lng },
          map,
          title: m.label || '',
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: m.color || '#64FFDA',
            fillOpacity: 1,
            strokeColor: '#0A192F',
            strokeWeight: 2.5,
          },
          zIndex: 15,
        });
        pinMarkers.push({ remove: () => mk.setMap(null) });
      }
    });

    const boundsKey = `${routes.length}:${selectedIndex}:${markers.map((m) => `${m.lat},${m.lng}`).join('|')}`;
    if (!navigationMode && hasPoints && lastBoundsKeyRef.current !== boundsKey) {
      map.fitBounds(bounds, 48);
      lastBoundsKeyRef.current = boundsKey;
    }

    return () => {
      polylines.forEach((p) => p.setMap(null));
      pinMarkers.forEach((pm) => pm.remove());
    };
  }, [map, markerLib, routes, selectedIndex, markers, navigationMode]);

  // Persistent vehicle AdvancedMarkerElement (smooth, zero flicker, mode-aware)
  useEffect(() => {
    if (!map || !markerLib?.AdvancedMarkerElement || !vehiclePos) return;
    if (typeof vehiclePos.lat !== 'number' || typeof vehiclePos.lng !== 'number') return;

    if (!riderMarkerRef.current || riderVehicleRef.current !== vehicle) {
      if (riderMarkerRef.current) riderMarkerRef.current.map = null;
      const el = createVehicleElement(vehicle);
      riderElRef.current = el;
      riderVehicleRef.current = vehicle;
      riderMarkerRef.current = new markerLib.AdvancedMarkerElement({
        map,
        position: { lat: vehiclePos.lat, lng: vehiclePos.lng },
        content: el,
        zIndex: 30,
      });
    } else {
      riderMarkerRef.current.position = { lat: vehiclePos.lat, lng: vehiclePos.lng };
      riderMarkerRef.current.map = map;
    }

    const cone = riderElRef.current?.querySelector('[data-role="cone"]');
    if (cone && typeof vehiclePos.heading === 'number') {
      cone.style.transform = `rotate(${vehiclePos.heading}deg)`;
    }

    if (navigationMode && followCamera) {
      map.panTo({ lat: vehiclePos.lat, lng: vehiclePos.lng });
      if ((map.getZoom() || 0) < 15) {
        map.setZoom(17);
      }
      if (headingUp && typeof vehiclePos.heading === 'number') {
        map.setHeading?.(vehiclePos.heading);
        map.setTilt?.(45);
      }
    }
  }, [map, markerLib, vehicle, vehiclePos, navigationMode, followCamera, headingUp]);

  // Cleanup persistent rider marker on unmount
  useEffect(() => {
    return () => {
      if (riderMarkerRef.current) {
        riderMarkerRef.current.map = null;
        riderMarkerRef.current = null;
      }
    };
  }, []);

  return null;
}

export function SafeMap({
  center = PAKISTAN_CENTER,
  zoom = 7,
  routes = [],
  selectedIndex = 0,
  markers = [],
  vehicle = 'car',
  vehiclePos = null,
  navigationMode = false,
  followCamera = true,
  headingUp = true,
  onUserPan,
  onMapClick,
  className = '',
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
  const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || 'DEMO_MAP_ID';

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
          mapId={mapId}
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
            vehicle={vehicle}
            vehiclePos={vehiclePos}
            navigationMode={navigationMode}
            followCamera={followCamera}
            headingUp={headingUp}
          />
        </Map>
      </APIProvider>
    </div>
  );
}
