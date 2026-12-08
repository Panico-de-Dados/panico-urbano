import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { Link } from "react-router-dom";
import { LocateFixed, Crosshair, MapPin } from "lucide-react";
import { center, fieldConfirmation, statusClass } from "../domain";
import { Badge } from "./Common";
const icon = (status, selected = false) =>
  L.divIcon({
    className: "map-pin-wrap",
    html:
      '<div class="map-pin ' +
      statusClass(status) +
      (selected ? " selected" : "") +
      '"><span>' +
      (status === "Resolvido" ? "✓" : "!") +
      "</span></div>",
    iconSize: [32, 40],
    iconAnchor: [16, 38],
    popupAnchor: [0, -35],
  });
function Controller({ point, onPoint, selected, device, mapRef }) {
  const map = useMap();
  mapRef.current = map;
  useMapEvents({ click: (e) => onPoint?.([e.latlng.lat, e.latlng.lng]) });
  useEffect(() => {
    if (selected) map.flyTo(selected.point, 15, { duration: 0.6 });
  }, [selected, map]);
  useEffect(() => {
    if (device) map.flyTo(device.point, 16, { duration: 0.55 });
  }, [device, map]);
  return point ? (
    <Marker
      position={point}
      icon={icon("Registrado", true)}
      draggable={Boolean(onPoint)}
      eventHandlers={{
        dragend: (e) => {
          const p = e.target.getLatLng();
          onPoint?.([p.lat, p.lng]);
        },
      }}
    >
      <Popup>Local confirmado do problema</Popup>
    </Marker>
  ) : null;
}
export default function UrbanMap({
  rows = [],
  point,
  onPoint,
  pointText,
  selected,
  onSelect,
  onLocate,
  locateEnabled = false,
  detailsEnabled = true,
  height = 340,
}) {
  const [device, setDevice] = useState(null),
    [gps, setGps] = useState(""),
    [busy, setBusy] = useState(false),
    [mapRef] = useState({ current: null });
  function recenter() {
    mapRef.current?.setView(center, 13);
  }
  function locate() {
    if (!navigator.geolocation) {
      setGps("GPS indisponível. Marque o problema manualmente.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const position = [p.coords.latitude, p.coords.longitude];
        setDevice({ point: position, accuracy: p.coords.accuracy });
        onLocate?.(position);
        setGps(
          "Posição do dispositivo: precisão estimada de " +
            Math.round(p.coords.accuracy) +
            (onPoint ? " m. Confirme o pino do problema." : " m."),
        );
        setBusy(false);
      },
      (failure) => {
        const messages = {
          1: "O navegador não autorizou a localização. Você pode marcar o ponto no mapa.",
          2: "O aparelho não forneceu a localização. Tente novamente ou marque o ponto no mapa.",
          3: "A localização demorou a responder. Tente novamente ou marque o ponto no mapa.",
        };
        setGps(messages[failure.code] || messages[2]);
        setBusy(false);
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 15000 },
    );
  }
  return (
    <div className="map-component">
      {(onPoint || locateEnabled) && (
        <div className="map-tools">
          <button
            type="button"
            className="btn secondary small"
            onClick={locate}
            disabled={busy}
          >
            <LocateFixed size={17} />
            {busy ? "Localizando…" : "Usar minha localização"}
          </button>
          {onPoint && (
            <button
              type="button"
              className="btn secondary small"
              onClick={() => {
                const p = mapRef.current?.getCenter();
                if (p) onPoint([p.lat, p.lng]);
              }}
            >
              <Crosshair size={17} />
              Marcar centro do mapa
            </button>
          )}
          <button type="button" className="btn secondary small" onClick={recenter}>
            <MapPin size={17} />
            Centralizar em Sorocaba
          </button>
        </div>
      )}
      {gps && (
        <p className="map-notice" role="status">
          {gps}
        </p>
      )}
      <MapContainer
        center={point || center}
        zoom={13}
        style={{ height }}
        scrollWheelZoom={Boolean(onPoint || locateEnabled)}
        touchZoom
        keyboard
        className="urban-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Controller
          point={point}
          onPoint={onPoint}
          selected={selected}
          device={device}
          mapRef={mapRef}
        />
        {device && (
          <Circle
            center={device.point}
            radius={device.accuracy}
            pathOptions={{ color: "#3773ed", fillOpacity: 0.15 }}
          >
            <Popup>Posição do dispositivo (não é o pino do problema)</Popup>
          </Circle>
        )}
        {rows.map((r) => (
          <Marker
            key={r.id}
            position={r.point}
            icon={icon(r.status, selected?.id === r.id)}
            eventHandlers={{ click: () => onSelect?.(r) }}
          >
            <Popup>
              <strong>{r.category}</strong>
              <p>
                {r.neighborhood} · {r.status}
              </p>
              <Badge value={r.verified ? "Verificado" : "Não verificado"} />
              {r.field_confirmation != null && <Badge value={fieldConfirmation(r.field_confirmation)} />}
              {detailsEnabled && <p><Link to={"/ocorrencias/" + r.id}>Acompanhar ocorrência</Link></p>}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      {onPoint && (
        <p className="map-hint">
          Use a roda do mouse ou o gesto de pinça para ampliar. Clique, toque ou arraste o pino.{" "}
          {point ? (
            <span data-testid="point-address" aria-live="polite">{pointText}</span>
          ) : (
            "Nenhum ponto confirmado."
          )}
        </p>
      )}
    </div>
  );
}
