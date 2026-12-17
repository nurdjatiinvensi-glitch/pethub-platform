"use client";

import { useEffect } from "react";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { divIcon } from "leaflet";

export type MapPosition = {
  latitude: number;
  longitude: number;
};

const markerIcon = divIcon({
  className: "",
  html: '<span class="marketplace-address-marker"></span>',
  iconSize: [24, 34],
  iconAnchor: [12, 31],
});

function MapClickHandler({
  onChange,
}: {
  onChange: (position: MapPosition) => void;
}) {
  useMapEvents({
    click(event) {
      onChange({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng,
      });
    },
  });
  return null;
}

function RecenterMap({ position }: { position: MapPosition }) {
  const map = useMap();
  useEffect(() => {
    map.setView([position.latitude, position.longitude], Math.max(map.getZoom(), 16));
  }, [map, position]);
  return null;
}

export default function AddressMap({
  position,
  onChange,
}: {
  position: MapPosition;
  onChange: (position: MapPosition) => void;
}) {
  const center: [number, number] = [position.latitude, position.longitude];
  return (
    <MapContainer
      center={center}
      zoom={16}
      scrollWheelZoom
      className="h-64 w-full rounded-xl"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <RecenterMap position={position} />
      <MapClickHandler onChange={onChange} />
      <Marker position={center} icon={markerIcon} />
    </MapContainer>
  );
}
