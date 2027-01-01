import { useId, useState } from 'react'
import { METRICS } from '../metrics'
import { smoothPathFromPoints } from '../chart'
import AnimatedNumber from './AnimatedNumber'

const W = 920
const H = 340
const PAD = { top: 28, right: 24, bottom: 36, left: 46 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom
const Y_TICKS = [0, 25, 50, 75, 100]
const TOOLTIP_W = 176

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

const getXTicks = (count) => {
    if (count <= 0) return []
    if (count === 1) return [0]
    if (count <= 4) return Array.from({ length: count }, (_, index) => index)
    const indices = [0, Math.round((count - 1) / 4), Math.round(((count - 1) * 2) / 4), Math.round(((count - 1) * 3) / 4), count - 1]
    return [...new Set(indices)]
}

const TelemetryChart = ({ readings }) => {
    const [selectedKey, setSelectedKey] = useState(METRICS[0].key)
    const [hoverIndex, setHoverIndex] = useState(null)
    const rawId = useId()
    const gradientId = `chart-fill-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`

    const metric = METRICS.find((item) => item.key === selectedKey) || METRICS[0]
    const latest = readings[readings.length - 1]
    const values = readings.map((reading) => Number(reading[metric.key]) || 0)

    const points = readings.map((reading, index) => [xPosition(index, readings.length), yPosition(reading[metric.key])])
    const linePath = smoothPathFromPoints(points, PAD.top, PAD.top + PLOT_H)
    const firstPoint = points[0]
    const lastPoint = points[points.length - 1]
    const areaPath = linePath && lastPoint && firstPoint
        ? `${linePath} L ${lastPoint[0].toFixed(2)} ${PAD.top + PLOT_H} L ${firstPoint[0].toFixed(2)} ${PAD.top + PLOT_H} Z`
        : ''

    const stats = values.length
        ? {
            current: values[values.length - 1],
            average: values.reduce((sum, value) => sum + value, 0) / values.length,
            peak: Math.max(...values),
            minimum: Math.min(...values),
        }
        : { current: 0, average: 0, peak: 0, minimum: 0 }

    const handleMove = (event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.width === 0 || readings.length === 0) return
        const svgX = ((event.clientX - rect.left) / rect.width) * W
        const ratio = Math.min(1, Math.max(0, (svgX - PAD.left) / PLOT_W))
        setHoverIndex(Math.round(ratio * (readings.length - 1)))
    }

    const hovered = hoverIndex !== null && hoverIndex < readings.length ? readings[hoverIndex] : null
    const tooltipHeight = 34 + METRICS.length * 18
    const hoverX = hovered ? xPosition(hoverIndex, readings.length) : 0
    let tooltipX = hoverX + 14
    if (tooltipX + TOOLTIP_W > W - 8) tooltipX = hoverX - 14 - TOOLTIP_W
    tooltipX = Math.max(8, tooltipX)
    const tooltipY = PAD.top + 6

    return (
        <section className="animate-rise relative overflow-hidden border border-[#1c1b19] bg-[#1c1b19] text-[#f2efe8] shadow-[6px_6px_0_rgba(28,27,25,0.14)]">
            <div className="dot-grid-dark pointer-events-none absolute inset-0 opacity-40" />
            <header className="relative flex flex-col gap-5 border-b border-[#f2efe8]/10 px-5 py-5 sm:px-7 lg:flex-row lg:items-end lg:justify-between">
                <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#a39b8f]">Signal log</p>
                    <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#f2efe8] sm:text-2xl">Telemetry history</h2>
                    <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f897e]">
                        {readings.length ? `${readings.length} sample${readings.length === 1 ? '' : 's'} · 5s cadence` : 'Waiting for samples'}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Select telemetry metric">
                    {METRICS.map((item) => {
                        const active = item.key === selectedKey
                        return (
                            <button
                                aria-selected={active}
                                className={`flex cursor-pointer items-center gap-2 border px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] transition-all ${
                                    active
                                        ? 'border-[#f2efe8] bg-[#f2efe8] text-[#1c1b19]'
                                        : 'border-[#f2efe8]/15 text-[#c9c2b5] hover:border-[#f2efe8]/50 hover:text-[#f2efe8]'
                                }`}
                                key={item.key}
                                onClick={() => setSelectedKey(item.key)}
                                role="tab"
                                type="button"
                            >
                                <span className="inline-block size-1.5 rounded-full" style={{ backgroundColor: active ? item.color : item.chartColor }} />
                                {item.label}
                                <span className={active ? 'text-[#6b655c]' : 'text-[#f2efe8]'}>
                                    {latest ? `${Number(latest[item.key]).toFixed(0)}%` : '--'}
                                </span>
                            </button>
                        )
                    })}
                </div>
            </header>

            {readings.length === 0 ? (
                <div className="relative px-6 py-20 text-center">
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#a39b8f]">No telemetry yet</p>
                    <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#c9c2b5]">Once the agent sends its first reading, the live chart will appear here.</p>
                </div>
            ) : (
                <>
                    <div className="relative px-1 py-4 sm:px-4 sm:py-6">
                        <svg
                            aria-label={`${metric.title} chart for the last ${readings.length} readings`}
                            className="block w-full cursor-crosshair select-none"
                            onMouseLeave={() => setHoverIndex(null)}
                            onMouseMove={handleMove}
                            role="img"
                            viewBox={`0 0 ${W} ${H}`}
                        >
                            <defs>
                                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                                    <stop offset="0%" stopColor={metric.chartColor} stopOpacity="0.42" />
                                    <stop offset="65%" stopColor={metric.chartColor} stopOpacity="0.10" />
                                    <stop offset="100%" stopColor={metric.chartColor} stopOpacity="0" />
                                </linearGradient>
                            </defs>

                            {Y_TICKS.map((tick) => (
                                <g key={tick}>
                                    <line
                                        stroke={tick === 0 ? 'rgba(242,239,232,0.22)' : 'rgba(242,239,232,0.09)'}
                                        strokeWidth="1"
                                        x1={PAD.left}
                                        x2={W - PAD.right}
                                        y1={yPosition(tick)}
                                        y2={yPosition(tick)}
                                    />
                                    <text
                                        fill="#8f897e"
                                        fontFamily="ui-monospace, monospace"
                                        fontSize="9"
                                        textAnchor="end"
                                        x={PAD.left - 12}
                                        y={yPosition(tick) + 3}
                                    >
                                        {tick}
                                    </text>
                                </g>
                            ))}

                            {/* High-usage reference line */}
                            <line
                                stroke="#e07055"
                                strokeDasharray="3 5"
                                strokeOpacity="0.5"
                                strokeWidth="1"
                                x1={PAD.left}
                                x2={W - PAD.right}
                                y1={yPosition(80)}
                                y2={yPosition(80)}
                            />
                            <text
                                fill="#e07055"
                                fillOpacity="0.8"
                                fontFamily="ui-monospace, monospace"
                                fontSize="8.5"
                                letterSpacing="0.8"
                                textAnchor="end"
                                x={W - PAD.right}
                                y={yPosition(80) - 6}
                            >
                                HIGH 80%
                            </text>

                            {getXTicks(readings.length).map((index) => {
                                const x = xPosition(index, readings.length)
                                return (
                                    <g key={index}>
                                        <line
                                            stroke="rgba(242,239,232,0.06)"
                                            strokeDasharray="2 5"
                                            x1={x}
                                            x2={x}
                                            y1={PAD.top}
                                            y2={PAD.top + PLOT_H}
                                        />
                                        <text
                                            fill="#8f897e"
                                            fontFamily="ui-monospace, monospace"
                                            fontSize="9"
                                            textAnchor={index === 0 ? 'start' : index === readings.length - 1 ? 'end' : 'middle'}
                                            x={x}
                                            y={H - 10}
                                        >
                                            {formatClock(readings[index].timestamp)}
                                        </text>
                                    </g>
                                )
                            })}

                            {areaPath && (
                                <path className="chart-area" d={areaPath} fill={`url(#${gradientId})`} key={`area-${metric.key}`} />
                            )}

                            {readings.length > 1 ? (
                                <path
                                    className="chart-line"
                                    d={linePath}
                                    fill="none"
                                    key={`line-${metric.key}`}
                                    pathLength="1"
                                    stroke={metric.chartColor}
                                    strokeDasharray="1"
                                    strokeDashoffset="1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2.4"
                                />
                            ) : (
                                <circle cx={lastPoint[0]} cy={lastPoint[1]} fill={metric.chartColor} r="4.5" />
                            )}

                            {/* Live endpoint marker */}
                            <g>
                                <circle
                                    className="pulse-ring"
                                    cx={lastPoint[0]}
                                    cy={lastPoint[1]}
                                    fill="none"
                                    r="5"
                                    stroke={metric.chartColor}
                                    strokeWidth="1.5"
                                />
                                <circle
                                    cx={lastPoint[0]}
                                    cy={lastPoint[1]}
                                    fill={metric.chartColor}
                                    r="3.6"
                                    stroke="#1c1b19"
                                    strokeWidth="2"
                                />
                            </g>

                            {hovered && (
                                <g pointerEvents="none">
                                    <line
                                        stroke="rgba(242,239,232,0.4)"
                                        strokeDasharray="3 4"
                                        x1={hoverX}
                                        x2={hoverX}
                                        y1={PAD.top}
                                        y2={PAD.top + PLOT_H}
                                    />
                                    <circle
                                        cx={hoverX}
                                        cy={yPosition(hovered[metric.key])}
                                        fill="#1c1b19"
                                        r="4.5"
                                        stroke={metric.chartColor}
                                        strokeWidth="2.4"
                                    />
                                    <g transform={`translate(${tooltipX}, ${tooltipY})`}>
                                        <rect fill="#faf8f3" height={tooltipHeight} stroke="#d5cfc2" width={TOOLTIP_W} />
                                        <text
                                            fill="#6b655c"
                                            fontFamily="ui-monospace, monospace"
                                            fontSize="9"
                                            letterSpacing="0.8"
                                            x="12"
                                            y="20"
                                        >
                                            {formatClock(hovered.timestamp)}
                                        </text>
                                        {METRICS.map((item, index) => (
                                            <g key={item.key} transform={`translate(12, ${32 + index * 18})`}>
                                                <rect fill={item.color} height="7" width="7" y="-6" />
                                                <text fill="#6b655c" fontFamily="ui-monospace, monospace" fontSize="9.5" x="14" y="1">
                                                    {item.label}
                                                </text>
                                                <text
                                                    fill="#1c1b19"
                                                    fontFamily="ui-monospace, monospace"
                                                    fontSize="10.5"
                                                    fontWeight="600"
                                                    textAnchor="end"
                                                    x={TOOLTIP_W - 24}
                                                    y="1"
                                                >
                                                    {Number(hovered[item.key]).toFixed(1)}%
                                                </text>
                                            </g>
                                        ))}
                                    </g>
                                </g>
                            )}
                        </svg>
                    </div>

                    <footer className="relative grid grid-cols-2 border-t border-[#f2efe8]/10 sm:grid-cols-4">
                        {[
                            { label: 'Current', value: stats.current },
                            { label: 'Average', value: stats.average },
                            { label: 'Peak', value: stats.peak },
                            { label: 'Minimum', value: stats.minimum },
                        ].map((stat, index) => (
                            <div
                                className={`px-5 py-4 ${index > 0 ? 'border-l border-[#f2efe8]/10' : ''} ${index >= 2 ? 'border-t border-[#f2efe8]/10 sm:border-t-0' : ''}`}
                                key={stat.label}
                            >
                                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#8f897e]">{stat.label}</p>
                                <p className="mt-1.5 font-mono text-lg font-semibold tracking-tight text-[#f2efe8]">
                                    <AnimatedNumber decimals={1} value={stat.value} />
                                    <span className="ml-1 text-xs font-normal text-[#a39b8f]">%</span>
                                </p>
                            </div>
                        ))}
                    </footer>
                </>
            )}
        </section>
    )
}

export default TelemetryChart
