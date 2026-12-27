import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type BasemapKind = 'satellite' | 'street'

export const BASEMAP_TILES: Record<
  BasemapKind,
  { url: string; attribution: string; maxZoom: number; label: string }
> = {
  satellite: {
    label: 'ดาวเทียม',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  },
  street: {
    label: 'แผนที่ถนน',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{y}/{x}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
}

export function createVertexIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: 'sf-vertex-pin',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:#047857;color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">${index + 1}</div>`,
  })
}

export function createPlotPinIcon(active = false): L.DivIcon {
  const bg = active ? '#047857' : '#059669'
  return L.divIcon({
    className: 'sf-plot-pin',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#fff;"></div></div>`,
  })
}
