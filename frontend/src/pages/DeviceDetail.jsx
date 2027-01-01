import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api'
import AnimatedNumber from '../components/AnimatedNumber'
import AppShell from '../components/AppShell'
import Sparkline from '../components/Sparkline'
import TelemetryChart from '../components/TelemetryChart'
import { formatLastSeen, formatTimestamp } from '../format'
import { METRICS } from '../metrics'

const clampPercent = (value) => Math.min(100, Math.max(0, Number(value) || 0))

const DeviceDetail = () => {
    const { id } = useParams()
    const [device, setDevice] = useState(null)
    const [telementry, setTelementry] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let cancelled = false

        const fetchData = async () => {
            try {
                const [deviceResponse, telemetryResponse] = await Promise.all([
                    api.get(`/devices/${id}/`),
                    api.get(`/devices/${id}/telementry/`),
                ])
                if (cancelled) return
                setDevice(deviceResponse.data)
                setTelementry(telemetryResponse.data)
                setError('')
            } catch (err) {
                if (cancelled) return
                const status = err.response?.status
                if (status === 403 || status === 404) {
                    setError('Device not found or you do not have access to it.')
                } else {
                    setError('Could not load this device. Is the backend running?')
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchData()
        const interval = setInterval(fetchData, 5000)
        return () => {
            cancelled = true
            clearInterval(interval)
        }
    }, [id])

    const context = device ? `Device / ${device.name}` : `Device / ${id}`

    if (loading) {
        return (
            <AppShell context={context}>
                <DeviceDetailSkeleton />
            </AppShell>
        )
    }

    if (error) {
        return (
            <AppShell context={context}>
                <main className="w-full px-4 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
                    <BackLink />
                    <PageMessage tone="error">{error}</PageMessage>
                </main>
            </AppShell>
        )
    }

    const latest = telementry[0]
    const chronological = [...telementry].reverse()

    const metricStats = (key) => {
        const values = telementry.map((reading) => clampPercent(reading[key]))
        if (values.length === 0) return { avg: 0, max: 0 }
        return {
            avg: values.reduce((sum, value) => sum + value, 0) / values.length,
            max: Math.max(...values),
        }
    }

    return (
        <AppShell context={context}>
            <main className="w-full px-4 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
                <BackLink />

                <div className="animate-rise mt-6 mb-9 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                    <div>
                        <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.22em] text-[#8a8378]">
                            <span className="h-px w-6 bg-[#1c1b19]" />
                            Device telemetry
                        </div>
                        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#1c1b19] sm:text-4xl lg:text-5xl">
                            {device?.name || `Device #${id}`}
                        </h1>
                        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6b655c]">
                            <span className={`inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.15em] ${device?.is_online ? 'text-emerald-700' : 'text-[#8a8378]'}`}>
                                <span className="relative flex size-1.5">
                                    {device?.is_online && <span className="pulse-ring absolute inline-flex size-full rounded-full bg-emerald-500" />}
                                    <span className={`relative inline-flex size-1.5 rounded-full ${device?.is_online ? 'bg-emerald-600' : 'bg-[#c9c2b5]'}`} />
                                </span>
                                {device?.is_online ? 'Online' : 'Offline'}
                            </span>
                            <span className="border-l border-[#d5cfc2] pl-4 font-mono text-[10px] uppercase tracking-[0.15em] text-[#6b655c]">{device?.os_type || 'unknown'}</span>
                            <span className="border-l border-[#d5cfc2] pl-4">Last seen {formatLastSeen(device?.last_seen)}</span>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {latest && (
                            <span className="border border-[#d5cfc2] bg-[#faf8f3] px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b655c]">
                                Sample {formatTimestamp(latest.timestamp)}
                            </span>
                        )}
                        <span className="flex items-center gap-2 border border-[#d5cfc2] bg-[#faf8f3] px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b655c]">
                            <span className="blink-dot size-1.5 rounded-full bg-emerald-600" />
                            Live · 5s
                        </span>
                    </div>
                </div>

                {latest ? (
                    <>
                        <div className="grid gap-4 md:grid-cols-3">
                            {METRICS.map((metric, index) => {
                                const { avg, max } = metricStats(metric.key)
                                const value = clampPercent(latest[metric.key])
                                const series = chronological.map((reading) => reading[metric.key])
                                return (
                                    <div
                                        className="animate-rise group relative overflow-hidden border border-[#d5cfc2] bg-[#faf8f3] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1c1b19] hover:shadow-[5px_5px_0_#1c1b19]"
                                        key={metric.key}
                                        style={{ animationDelay: `${index * 80}ms` }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6b655c]">{metric.title}</span>
                                            <span className="size-2 rounded-full" style={{ backgroundColor: metric.color }} />
                                        </div>
                                        <p className="mt-4 font-mono text-4xl font-semibold tracking-tight text-[#1c1b19]">
                                            <AnimatedNumber value={value} />
                                            <span className="ml-1 text-lg font-normal text-[#8a8378]">%</span>
                                        </p>

                                        <div className="mt-3 h-1.5 w-full overflow-hidden bg-[#e4ded2]">
                                            <div
                                                className="h-full transition-all duration-700 ease-out"
                                                style={{ backgroundColor: metric.color, width: `${value}%` }}
                                            />
                                        </div>

                                        <Sparkline
                                            area
                                            className="mt-4 h-11 w-full"
                                            color={metric.color}
                                            height={44}
                                            strokeWidth={1.6}
                                            values={series}
                                            width={240}
                                        />

                                        <div className="mt-3 flex items-center justify-between border-t border-[#e4ded2] pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a8378]">
                                            <span>avg <span className="text-[#4d483f]">{avg.toFixed(1)}%</span></span>
                                            <span>max <span className="text-[#4d483f]">{max.toFixed(1)}%</span></span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        <div className="mt-6">
                            <TelemetryChart readings={chronological} />
                        </div>

                        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#8a8378]">
                            Latest reading received at {formatTimestamp(latest.timestamp)}
                        </p>
                    </>
                ) : (
                    <PageMessage>No telemetry has been reported by this device yet. Start the agent on the machine to begin collecting readings.</PageMessage>
                )}
            </main>
        </AppShell>
    )
}

const BackLink = () => (
    <Link className="group inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6b655c] transition-colors hover:text-[#1c1b19]" to="/dashboard">
        <span className="inline-block transition-transform duration-200 group-hover:-translate-x-0.5">&larr;</span>
        All devices
    </Link>
)

const DeviceDetailSkeleton = () => (
    <main className="w-full px-4 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton mt-6 h-12 w-80 max-w-full" />
        <div className="skeleton mt-4 h-4 w-64 max-w-full" />
        <div className="mt-9 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((item) => (
                <div className="skeleton h-56 border border-[#e4ded2]" key={item} />
            ))}
        </div>
        <div className="skeleton mt-6 h-96 border border-[#e4ded2]" />
    </main>
)

const PageMessage = ({ children, tone = 'neutral' }) => (
    <div className={`mt-8 border border-dashed px-6 py-16 text-center text-sm ${tone === 'error' ? 'border-[#d9a89d] bg-[#f7e9e4] text-[#8f3520]' : 'border-[#c9c2b5] bg-[#faf8f3]/60 text-[#6b655c]'}`}>
        {children}
    </div>
)

export default DeviceDetail
