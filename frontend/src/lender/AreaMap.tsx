import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet'
import { AREAS, SHOPS } from '../demo/data'
import { dropOf } from '../demo/engine'
import { type AreaSummary, LOSS_STEPS, lossColour } from './areas'

export function AreaMap({ areas, day }: { areas: AreaSummary[]; day: number }) {
  return (
    <div>
      <MapContainer
        className="map"
        bounds={[
          [12.905, 77.585],
          [12.995, 77.77],
        ]}
        scrollWheelZoom={false}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {areas.map(({ pincode, loss }) => {
          const area = AREAS[pincode]!
          return (
            <CircleMarker
              key={pincode}
              center={[area.lat, area.lng]}
              radius={44}
              pathOptions={{ color: '#fff', weight: 2, fillColor: lossColour(loss), fillOpacity: 0.7 }}
            >
              <Tooltip permanent direction="top" offset={[0, -40]}>
                <strong>{area.name}</strong> {Math.round(loss * 100)}% down
              </Tooltip>
            </CircleMarker>
          )
        })}
        {SHOPS.map((shop) => {
          const drop = dropOf(shop, day)
          return (
            drop !== null && (
              <CircleMarker
                key={shop.id}
                center={[shop.lat, shop.lng]}
                radius={5}
                pathOptions={{
                  color: '#fff',
                  weight: 2,
                  fillColor: lossColour(drop),
                  fillOpacity: 1,
                }}
              >
                <Tooltip>
                  {shop.name}: {Math.round(drop * 100)}% below normal
                </Tooltip>
              </CircleMarker>
            )
          )
        })}
      </MapContainer>
      <ul className="map-legend" aria-label="Map colours: sales below normal">
        {LOSS_STEPS.map(({ label, colour }) => (
          <li key={label}>
            <span style={{ background: colour }} /> {label}
          </li>
        ))}
      </ul>
    </div>
  )
}
