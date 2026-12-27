import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type BasemapKind = 'satellite' | 'street'

export const BASEMAP_TILES: Record<
  BasemapKind,
  {
    url: string
    attribution: string
    maxNativeZoom: number
    maxZoom: number
    label: string
  }
> = {
  satellite: {
    label: 'ดาวเทียม',
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxNativeZoom: 18,
    maxZoom: 20,
  },
  street: {
    label: 'แผนที่ถนน',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{y}/{x}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxNativeZoom: 19,
    maxZoom: 20,
  },
}

const HYBRID_REFERENCE_OVERLAYS = [
  {
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Roads &copy; Esri',
  },
  {
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Places &copy; Esri',
  },
] as const

export function ensureLabelPane(map: L.Map): string {
  const paneName = 'sfLabelPane'
  if (!map.getPane(paneName)) {
    const pane = map.createPane(paneName)
    pane.style.zIndex = '450'
    pane.style.pointerEvents = 'none'
  }
  return paneName
}

export function createBasemapLayers(
  map: L.Map,
  basemap: BasemapKind,
  showHybridLabels: boolean,
): L.TileLayer[] {
  const cfg = BASEMAP_TILES[basemap]
  const layers: L.TileLayer[] = []

  const base = L.tileLayer(cfg.url, {
    attribution: cfg.attribution,
    maxNativeZoom: cfg.maxNativeZoom,
    maxZoom: cfg.maxZoom,
  }).addTo(map)
  layers.push(base)

  if (basemap === 'satellite' && showHybridLabels) {
    const pane = ensureLabelPane(map)
    for (const ref of HYBRID_REFERENCE_OVERLAYS) {
      const overlay = L.tileLayer(ref.url, {
        pane,
        attribution: ref.attribution,
        maxNativeZoom: 18,
        maxZoom: 20,
      }).addTo(map)
      layers.push(overlay)
    }
  }

  return layers
}

export function createVertexIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: 'sf-vertex-pin',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:#047857;color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">${index + 1}</div>`,
  })
}

export function createPlotPinIcon(active = false, customColor?: string): L.DivIcon {
  const bg = customColor ?? (active ? '#047857' : '#059669')
  return L.divIcon({
    className: 'sf-plot-pin',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#fff;"></div></div>`,
  })
}

export function createLiveGpsIcon(): L.DivIcon {
  return L.divIcon({
    className: 'sf-live-gps-dot',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: `<div style="width:20px;height:20px;border-radius:9999px;background:rgba(2,132,199,0.28);display:flex;align-items:center;justify-content:center;"><div style="width:12px;height:12px;border-radius:9999px;background:#0284c7;border:2.5px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.45);"></div></div>`,
  })
}
