import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Shop } from '../demo/data'
import { rupees } from '../demo/speech'
import { formatDay } from '../demo/store'

/** Shows days up to today only; the lender cannot see the future. */
export function SalesChart({ shop, day }: { shop: Shop; day: number }) {
  const rows = shop.actual.slice(0, day + 1).map((actual, index) => ({
    label: formatDay(index),
    actual,
    normal: shop.normal[index] ?? null,
  }))
  const line = { strokeWidth: 2, isAnimationActive: false, type: 'linear' } as const
  return (
    <figure>
      <figcaption>Daily sales compared with normal, in rupees</figcaption>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e6e3ee" />
          <XAxis dataKey="label" tickLine={false} minTickGap={32} tick={{ fill: '#5d566d' }} />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={64}
            tick={{ fill: '#5d566d' }}
            tickFormatter={(value: number) => value.toLocaleString('en-IN')}
          />
          <Tooltip formatter={(value) => rupees(Number(value))} />
          <Legend formatter={(name) => <span className="legend-text">{name}</span>} />
          <Line {...line} dataKey="normal" name="Normal" stroke="#c96a00" dot={false} />
          <Line
            {...line}
            dataKey="actual"
            name="Actual"
            stroke="#5b3fa8"
            dot={{ r: 4, fill: '#5b3fa8', stroke: '#fff', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
      <details>
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th>Day</th>
              <th className="number">Actual</th>
              <th className="number">Normal</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                <td className="number">{row.actual === null ? 'Closed' : rupees(row.actual)}</td>
                <td className="number">
                  {row.normal === null ? 'Not enough history' : rupees(row.normal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
