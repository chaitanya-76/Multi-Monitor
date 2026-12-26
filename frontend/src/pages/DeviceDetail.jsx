import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api'
import AnimatedNumber from '../components/AnimatedNumber'
import AppShell from '../components/AppShell'
import TelemetryChart from '../components/TelemetryChart'
import { formatLastSeen, formatTimestamp } from '../format'
import { METRICS } from '../metrics'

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

    if (loading) return <AppShell context={context}><PageMessage>Loading telemetry...</PageMessage></AppShell>

    if (error) {
        return (
            <AppShell context={context}>
                <main className="w-full px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
                    <BackLink />
                    <PageMessage tone="error">{error}</PageMessage>
                </main>
            </AppShell>
        )
    }

    const latest = telementry[0]
    const chronological = [...telementry].reverse()

    const metricStats = (key) => {
        const values = telementry.map((reading) => Number(reading[key]) || 0)
        if (values.length === 0) return { avg: 0, max: 0 }
        return {
            avg: values.reduce((sum, value) => sum + value, 0) / values.length,
            max: Math.max(...values),
        }
    }

    return (
        <AppShell context={context}>
            <main className="w-full px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
                <BackLink />

                <div className="animate-rise mt-8 mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8a8378]">Telemetry</p>
                        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1c1b19] sm:text-4xl">{device?.name || `Device #${id}`}</h1>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6b655c]">
                            <span className={`inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] ${device?.is_online ? 'text-emerald-700' : 'text-[#8a8378]'}`}>
                                <span className={`size-1.5 rounded-full ${device?.is_online ? 'animate-pulse bg-emerald-600' : 'bg-[#c9c2b5]'}`} />
                                {device?.is_online ? 'Online' : 'Offline'}
                            </span>
                            <span className="border-l border-[#d5cfc2] pl-4 font-mono text-[11px] uppercase tracking-[0.15em] text-[#8a8378]">{device?.os_type || 'unknown'}</span>
                            <span className="border-l border-[#d5cfc2] pl-4">Last seen {formatLastSeen(device?.last_seen)}</span>
                        </div>
                    </div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#8a8378]">Updated every 5 seconds</span>
                </div>

                {latest ? (
                    <>
                        <div className="grid gap-4 sm:grid-cols-3">
                            {METRICS.map((metric, index) => {
                                const { avg, max } = metricStats(metric.key)
                                const value = Math.min(100, Math.max(0, Number(latest[metric.key]) || 0))
                                return (
                                    <div
                                        className="animate-rise border border-[#d5cfc2] bg-[#faf8f3] p-5 transition-colors hover:border-[#1c1b19]"
                                        key={metric.key}
                                        style={{ animationDelay: `${index * 80}ms` }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#6b655c]">{metric.title}</span>
                                            <span className="size-2 rounded-full" style={{ backgroundColor: metric.color }} />
                                        </div>
                                        <p className="mt-5 font-mono text-4xl font-semibold tracking-tight text-[#1c1b19]">
                                            <AnimatedNumber value={value} />
                                            <span className="ml-1 text-lg font-normal text-[#8a8378]">%</span>
                                        </p>
                                        <div className="mt-4 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a8378]">
                                            <span>avg {avg.toFixed(1)}%</span>
                                            <span>max {max.toFixed(1)}%</span>
                                        </div>
                                        <div className="mt-4 h-[3px] w-full bg-[#e4ded2]">
                                            <div
                                                className="h-full transition-all duration-700 ease-out"
                                                style={{ width: `${value}%`, backgroundColor: metric.color }}
                                            />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        <div className="mt-6">
                            <TelemetryChart readings={chronological} />
                        </div>

                        <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#8a8378]">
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
    <Link className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#6b655c] transition-colors hover:text-[#1c1b19]" to="/dashboard">
        &larr; All devices
    </Link>
)

const PageMessage = ({ children, tone = 'neutral' }) => (
    <div className={`mt-8 border border-dashed px-6 py-16 text-center text-sm ${tone === 'error' ? 'border-[#d9a89d] bg-[#f7e9e4] text-[#8f3520]' : 'border-[#c9c2b5] bg-[#faf8f3]/60 text-[#6b655c]'}`}>
        {children}
    </div>
)

export default DeviceDetail
