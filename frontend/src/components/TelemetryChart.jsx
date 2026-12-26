import { useState } from 'react'
import { METRICS } from '../metrics'

const W = 800
const H = 300
const PAD = { top: 18, right: 18, bottom: 30, left: 42 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom
const Y_TICKS = [0, 25, 50, 75, 100]
const TOOLTIP_W = 150

const clampPercent = (value) => Math.min(100, Math.max(0, Number(value) || 0))

const formatClock = (iso) => {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
}

const xPosition = (index, count) => {
    if (count <= 1) return PAD.left + PLOT_W / 2
    return PAD.left + (index / (count - 1)) * PLOT_W
}

const yPosition = (value) => PAD.top + (1 - clampPercent(value) / 100) * PLOT_H

const buildLinePath = (readings, key) => readings.map((reading, index) => {
    const x = xPosition(index, readings.length).toFixed(2)
    const y = yPosition(reading[key]).toFixed(2)
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`
}).join(' ')

const buildAreaPath = (readings, key) => {
    if (readings.length === 0) return ''
    const line = buildLinePath(readings, key)
    const lastX = xPosition(readings.length - 1, readings.length).toFixed(2)
    const firstX = xPosition(0, readings.length).toFixed(2)
    return `${line} L ${lastX} ${PAD.top + PLOT_H} L ${firstX} ${PAD.top + PLOT_H} Z`
}

const getXTicks = (count) => {
    if (count <= 0) return []
    if (count <= 4) return Array.from({ length: count }, (_, index) => index)
    const indices = [0, Math.round((count - 1) / 3), Math.round(((count - 1) * 2) / 3), count - 1]
    return [...new Set(indices)]
}

const TelemetryChart = ({ readings }) => {
    const [hidden, setHidden] = useState({})
    const [hoverIndex, setHoverIndex] = useState(null)

    const visibleMetrics = METRICS.filter((metric) => !hidden[metric.key])
    const latest = readings[readings.length - 1]

    const toggleMetric = (key) => {
        setHidden((previous) => {
            const next = { ...previous, [key]: !previous[key] }
            const remaining = METRICS.filter((metric) => !next[metric.key]).length
            return remaining === 0 ? previous : next
        })
    }

    const handleMove = (event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.width === 0 || readings.length === 0) return
        const svgX = ((event.clientX - rect.left) / rect.width) * W
        const ratio = Math.min(1, Math.max(0, (svgX - PAD.left) / PLOT_W))
        setHoverIndex(Math.round(ratio * (readings.length - 1)))
    }

    const hovered = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < readings.length ? readings[hoverIndex] : null
    const tooltipHeight = 34 + visibleMetrics.length * 16
    const hoverX = hovered ? xPosition(hoverIndex, readings.length) : 0
    let tooltipX = hoverX + 12
    if (tooltipX + TOOLTIP_W > W - 8) tooltipX = hoverX - 12 - TOOLTIP_W
    const tooltipY = PAD.top + 4

    return (
        <section className="animate-rise border border-[#d5cfc2] bg-[#faf8f3]">
            <header className="flex flex-col gap-4 border-b border-[#e4ded2] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#6b655c]">Usage history</p>
                    <h2 className="mt-1 text-sm font-semibold tracking-tight">Last {readings.length} readings</h2>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    {METRICS.map((metric) => {
                        const isHidden = !!hidden[metric.key]
                        return (
                            <button
                                aria-pressed={!isHidden}
                                className={`flex cursor-pointer items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] transition-opacity ${isHidden ? 'opacity-35' : 'opacity-100'}`}
                                key={metric.key}
                                onClick={() => toggleMetric(metric.key)}
                                type="button"
                            >
                                <span className="inline-block h-[3px] w-3 rounded-full" style={{ backgroundColor: metric.color }} />
                                <span className={isHidden ? 'text-[#6b655c] line-through' : 'text-[#6b655c]'}>{metric.label}</span>
                                <span className="text-[#1c1b19]">{Number(latest[metric.key]).toFixed(1)}%</span>
                            </button>
                        )
                    })}
                </div>
            </header>

            <div className="px-2 py-4 sm:px-4">
                <svg
                    aria-label={`Telemetry chart for the last ${readings.length} readings`}
                    className="block w-full"
                    onMouseLeave={() => setHoverIndex(null)}
                    onMouseMove={handleMove}
                    role="img"
                    viewBox={`0 0 ${W} ${H}`}
                >
                    {Y_TICKS.map((tick) => (
                        <g key={tick}>
                            <line stroke="#e4ded2" strokeWidth="1" x1={PAD.left} x2={W - PAD.right} y1={yPosition(tick)} y2={yPosition(tick)} />
                            <text fill="#8a8378" fontFamily="ui-monospace, monospace" fontSize="9" textAnchor="end" x={PAD.left - 10} y={yPosition(tick) + 3}>{tick}</text>
                        </g>
                    ))}

                    {getXTicks(readings.length).map((index) => {
                        const x = xPosition(index, readings.length)
                        return (
                            <g key={index}>
                                <line opacity="0.7" stroke="#e4ded2" strokeDasharray="2 4" x1={x} x2={x} y1={PAD.top} y2={PAD.top + PLOT_H} />
                                <text
                                    fill="#8a8378"
                                    fontFamily="ui-monospace, monospace"
                                    fontSize="9"
                                    textAnchor={index === 0 ? 'start' : index === readings.length - 1 ? 'end' : 'middle'}
                                    x={x}
                                    y={H - 8}
                                >
                                    {formatClock(readings[index].timestamp)}
                                </text>
                            </g>
                        )
                    })}

                    {visibleMetrics.map((metric, metricIndex) => (
                        <g key={metric.key}>
                            <path
                                className="chart-area"
                                d={buildAreaPath(readings, metric.key)}
                                fill={metric.color}
                                fillOpacity="0.07"
                                style={{ animationDelay: `${200 + metricIndex * 90}ms` }}
                            />
                            {readings.length > 1 && (
                                <path
                                    className="chart-line"
                                    d={buildLinePath(readings, metric.key)}
                                    fill="none"
                                    pathLength="1"
                                    stroke={metric.color}
                                    strokeDasharray="1"
                                    strokeDashoffset="1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    style={{ animationDelay: `${metricIndex * 120}ms` }}
                                />
                            )}
                            {readings.length === 1 && (
                                <circle cx={xPosition(0, 1)} cy={yPosition(readings[0][metric.key])} fill={metric.color} r="4" />
                            )}
                        </g>
                    ))}

                    {hovered && (
                        <g pointerEvents="none">
                            <line stroke="#b8b0a2" strokeDasharray="3 3" x1={hoverX} x2={hoverX} y1={PAD.top} y2={PAD.top + PLOT_H} />
                            {visibleMetrics.map((metric) => (
                                <circle key={metric.key} cx={hoverX} cy={yPosition(hovered[metric.key])} fill="#faf8f3" r="4" stroke={metric.color} strokeWidth="2" />
                            ))}
                            <g transform={`translate(${tooltipX}, ${tooltipY})`}>
                                <rect fill="#faf8f3" height={tooltipHeight} stroke="#d5cfc2" width={TOOLTIP_W} />
                                <text fill="#6b655c" fontFamily="ui-monospace, monospace" fontSize="9" letterSpacing="0.8" x="10" y="17">{formatClock(hovered.timestamp)}</text>
                                {visibleMetrics.map((metric, index) => (
                                    <g key={metric.key} transform={`translate(10, ${27 + index * 16})`}>
                                        <rect fill={metric.color} height="7" width="7" y="1" />
                                        <text fill="#1c1b19" fontFamily="ui-monospace, monospace" fontSize="10" x="13" y="8">{metric.label} {Number(hovered[metric.key]).toFixed(1)}%</text>
                                    </g>
                                ))}
                            </g>
                        </g>
                    )}
                </svg>
            </div>
        </section>
    )
}

export default TelemetryChart
