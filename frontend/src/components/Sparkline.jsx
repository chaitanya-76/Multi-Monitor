import { useId } from 'react'
import { smoothPathFromPoints } from '../chart'

const clampPercent = (value) => Math.min(100, Math.max(0, Number(value) || 0))

/**
 * Tiny responsive sparkline. Pass either a single `values` array or
 * `series` = [{ values, color }] to overlay multiple traces.
 */
const Sparkline = ({
    values,
    series,
    color = '#1c1b19',
    width = 160,
    height = 36,
    strokeWidth = 1.5,
    area = true,
    className = '',
}) => {
    const rawId = useId()
    const gradientId = `spark-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`
    const traces = (series && series.length ? series : [{ values, color }])
        .map((trace) => ({
            ...trace,
            points: (trace.values || []).map((value, index, list) => {
                const x = list.length <= 1 ? width / 2 : (index / (list.length - 1)) * width
                const y = height - 2 - (clampPercent(value) / 100) * (height - 4)
                return [x, y]
            }),
        }))
        .filter((trace) => trace.points.length > 0)

    const hasData = traces.some((trace) => trace.points.length > 1)

    if (!hasData) {
        return (
            <svg aria-hidden="true" className={className} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
                <line stroke="#c9c2b5" strokeDasharray="3 4" strokeWidth="1" x1="0" x2={width} y1={height / 2} y2={height / 2} />
            </svg>
        )
    }

    return (
        <svg aria-hidden="true" className={className} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
            <defs>
                {traces.map((trace, index) => (
                    <linearGradient id={`${gradientId}-${index}`} key={index} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor={trace.color} stopOpacity="0.28" />
                        <stop offset="100%" stopColor={trace.color} stopOpacity="0" />
                    </linearGradient>
                ))}
            </defs>
            {traces.map((trace, index) => {
                const line = trace.points.length > 1
                    ? smoothPathFromPoints(trace.points, 0, height)
                    : ''
                const first = trace.points[0]
                const last = trace.points[trace.points.length - 1]
                const areaPath = line
                    ? `${line} L ${last[0].toFixed(2)} ${height} L ${first[0].toFixed(2)} ${height} Z`
                    : ''
                return (
                    <g key={index}>
                        {area && areaPath && <path d={areaPath} fill={`url(#${gradientId}-${index})`} />}
                        {line ? (
                            <path
                                d={line}
                                fill="none"
                                stroke={trace.color}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={strokeWidth}
                                vectorEffect="non-scaling-stroke"
                            />
                        ) : (
                            <circle cx={first[0]} cy={first[1]} fill={trace.color} r={strokeWidth + 0.5} />
                        )}
                    </g>
                )
            })}
        </svg>
    )
}

export default Sparkline
