import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api'
import AgentDownload from '../components/AgentDownload'
import AnimatedNumber from '../components/AnimatedNumber'
import AppShell from '../components/AppShell'
import Sparkline from '../components/Sparkline'
import { formatLastSeen } from '../format'

const clampPercent = (value) => Math.min(100, Math.max(0, Number(value) || 0))

const METRIC_ROWS = [
    { key: 'cpu_percent', label: 'CPU', color: '#1c1b19' },
    { key: 'memory_percent', label: 'RAM', color: '#b5482f' },
]

const FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'online', label: 'Online' },
    { key: 'offline', label: 'Offline' },
]

const formatRemaining = (ms) => {
    const total = Math.max(0, Math.ceil(ms / 1000))
    const minutes = String(Math.floor(total / 60)).padStart(2, '0')
    const seconds = String(total % 60).padStart(2, '0')
    return `${minutes}:${seconds}`
}

const Dashboard = () => {
    const [devices, setDevices] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [enrollOpen, setEnrollOpen] = useState(false)
    const [enrollCode, setEnrollCode] = useState(null)
    const [enrollError, setEnrollError] = useState('')
    const [enrollLoading, setEnrollLoading] = useState(false)
    const [now, setNow] = useState(0)

    const [confirmDeleteId, setConfirmDeleteId] = useState(null)
    const [deletingId, setDeletingId] = useState(null)
    const [deleteError, setDeleteError] = useState('')
    const [filter, setFilter] = useState('all')

    useEffect(() => {
        const fetchDevices = async () => {
            try {
                const response = await api.get('/devices/');
                setDevices(response.data)
                setError('')
            } catch {
                setError('Failed to load devices. Is the backend running?')
            } finally {
                setLoading(false)
            }
        }

        fetchDevices();

        const interval = setInterval(fetchDevices, 5000)

        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (!enrollOpen) return
        const interval = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(interval)
    }, [enrollOpen])

    const requestEnrollmentCode = async () => {
        setEnrollError('')
        setEnrollLoading(true)
        setEnrollCode(null)
        try {
            const response = await api.post('/devices/enrollment-code/')
            setEnrollCode(response.data)
            setNow(Date.now())
        } catch {
            setEnrollError('Could not generate a code. Make sure the backend is running and you are signed in.')
        } finally {
            setEnrollLoading(false)
        }
    }

    const openEnrollDialog = () => {
        setEnrollOpen(true)
        requestEnrollmentCode()
    }

    const closeEnrollDialog = () => {
        setEnrollOpen(false)
        setEnrollCode(null)
        setEnrollError('')
    }

    const deleteDevice = async (device) => {
        setDeletingId(device.id)
        setDeleteError('')
        try {
            await api.delete(`/devices/${device.id}/`)
            setDevices((current) => current.filter((item) => item.id !== device.id))
            setConfirmDeleteId(null)
        } catch {
            setDeleteError(`Could not delete "${device.name}". Please try again.`)
        } finally {
            setDeletingId(null)
        }
    }

    if (loading) {
        return (
            <DashboardShell>
                <DashboardSkeleton />
            </DashboardShell>
        )
    }

    if (error) return <DashboardShell><PageMessage tone="error">{error}</PageMessage></DashboardShell>

    const onlineCount = devices.filter((device) => device.is_online).length
    const offlineCount = devices.length - onlineCount
    const reporting = devices.filter((device) => device.latest_telemetry)
    const avgCpu = reporting.length
        ? reporting.reduce((sum, device) => sum + clampPercent(device.latest_telemetry.cpu_percent), 0) / reporting.length
        : null

    const visibleDevices = devices.filter((device) => {
        if (filter === 'online') return device.is_online
        if (filter === 'offline') return !device.is_online
        return true
    })

    const remainingMs = enrollCode ? new Date(enrollCode.expires_at).getTime() - now : 0
    const expired = enrollCode ? remainingMs <= 0 : false
    const serverUrl = typeof window !== 'undefined' ? window.location.origin : ''

    return (
        <DashboardShell>
            <main className="w-full px-4 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
                <div className="animate-rise flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.22em] text-[#8a8378]">
                            <span className="h-px w-6 bg-[#1c1b19]" />
                            Fleet overview
                        </div>
                        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-[#1c1b19] sm:text-5xl">
                            Your devices, <span className="text-[#8a8378]">live.</span>
                        </h1>
                        <p className="mt-3 max-w-md text-sm leading-6 text-[#6b655c]">
                            CPU, memory and disk usage from every paired machine, refreshed every five seconds.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="flex items-center gap-2 border border-[#d5cfc2] bg-[#faf8f3] px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b655c]">
                            <span className="blink-dot size-1.5 rounded-full bg-emerald-600" />
                            Live · 5s
                        </span>
                        <AgentDownload label="Download agent" />
                        <button
                            className="group inline-flex cursor-pointer items-center gap-2 bg-[#1c1b19] px-4 py-2.5 text-xs font-medium text-[#f2efe8] transition-all hover:bg-[#33302c] active:translate-y-px"
                            onClick={openEnrollDialog}
                            type="button"
                        >
                            <span className="grid size-4 place-items-center border border-[#f2efe8]/40 text-[11px] leading-none transition-transform duration-200 group-hover:rotate-90">+</span>
                            Add device
                        </button>
                    </div>
                </div>

                <div className="mt-9 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <SummaryCard
                        delay={60}
                        dotClass="bg-[#b5482f]"
                        hint="Paired machines"
                        highlight
                        label="Total devices"
                        value={String(devices.length).padStart(2, '0')}
                    />
                    <SummaryCard
                        delay={120}
                        dotClass="bg-emerald-600"
                        hint={devices.length ? `${Math.round((onlineCount / devices.length) * 100)}% of fleet reporting` : 'No devices yet'}
                        label="Online now"
                        progress={devices.length ? (onlineCount / devices.length) * 100 : 0}
                        progressClass="bg-emerald-600"
                        value={String(onlineCount).padStart(2, '0')}
                    />
                    <SummaryCard
                        delay={180}
                        dotClass="bg-[#c9c2b5]"
                        hint="No heartbeat in 30s"
                        label="Offline"
                        progress={devices.length ? (offlineCount / devices.length) * 100 : 0}
                        progressClass="bg-[#b8b0a2]"
                        value={String(offlineCount).padStart(2, '0')}
                    />
                    <SummaryCard
                        delay={240}
                        dotClass="bg-[#b5482f]"
                        hint={avgCpu === null ? 'Waiting for telemetry' : `Across ${reporting.length} reporting device${reporting.length === 1 ? '' : 's'}`}
                        label="Avg CPU load"
                        progress={avgCpu ?? 0}
                        progressClass="bg-[#1c1b19]"
                        suffix="%"
                        value={avgCpu === null ? '--' : Math.round(avgCpu)}
                    />
                </div>

                <div className="mt-11 mb-4 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight text-[#1c1b19]">All devices</h2>
                        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#8a8378]">
                            {devices.length ? `${devices.length} registered` : 'No devices registered'}
                        </p>
                    </div>
                    {devices.length > 0 && (
                        <div className="flex items-center gap-1 border border-[#d5cfc2] bg-[#faf8f3] p-1">
                            {FILTERS.map((item) => {
                                const count = item.key === 'online' ? onlineCount : item.key === 'offline' ? offlineCount : devices.length
                                const active = filter === item.key
                                return (
                                    <button
                                        aria-pressed={active}
                                        className={`cursor-pointer px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${
                                            active
                                                ? 'bg-[#1c1b19] text-[#f2efe8]'
                                                : 'text-[#6b655c] hover:bg-[#f2efe8] hover:text-[#1c1b19]'
                                        }`}
                                        key={item.key}
                                        onClick={() => setFilter(item.key)}
                                        type="button"
                                    >
                                        {item.label}
                                        <span className={`ml-1.5 ${active ? 'text-[#a39b8f]' : 'text-[#a8a195]'}`}>{count}</span>
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </div>

                {deleteError && (
                    <p className="mb-4 border-l-2 border-[#b5482f] bg-[#f7e9e4] px-3 py-2.5 text-xs text-[#8f3520]" role="alert">{deleteError}</p>
                )}

                {devices.length === 0 ? (
                    <div className="animate-rise relative overflow-hidden border border-dashed border-[#c9c2b5] bg-[#faf8f3]/70 px-6 py-16 text-center">
                        <div className="dot-grid-dark pointer-events-none absolute inset-x-0 top-0 h-16 opacity-[0.12]" />
                        <p className="relative font-mono text-[10px] uppercase tracking-[0.22em] text-[#8a8378]">No devices</p>
                        <h3 className="relative mt-3 text-2xl font-semibold tracking-tight text-[#1c1b19]">Nothing is reporting yet.</h3>
                        <p className="relative mx-auto mt-2 max-w-sm text-sm leading-6 text-[#6b655c]">
                            Add your first machine with a one-time code and its live CPU, memory and disk usage will show up here.
                        </p>
                        <div className="relative mt-6 flex flex-wrap items-center justify-center gap-3">
                            <button
                                className="cursor-pointer bg-[#1c1b19] px-4 py-2.5 text-xs font-medium text-[#f2efe8] transition-colors hover:bg-[#33302c]"
                                onClick={openEnrollDialog}
                                type="button"
                            >
                                + Add device
                            </button>
                            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a8378]">or run the agent below</span>
                        </div>
                        <code className="relative mt-5 inline-block border border-[#e4ded2] bg-[#f2efe8] px-3 py-2 font-mono text-[11px] text-[#4d483f]">
                            python agent.py --server http://&lt;this-server&gt;
                        </code>
                    </div>
                ) : visibleDevices.length === 0 ? (
                    <div className="animate-fade border border-dashed border-[#c9c2b5] bg-[#faf8f3]/70 px-6 py-12 text-center">
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8a8378]">Nothing here</p>
                        <p className="mt-2 text-sm text-[#6b655c]">No {filter} devices right now.</p>
                        <button
                            className="mt-4 cursor-pointer border border-[#d5cfc2] px-3 py-2 text-xs font-medium transition-colors hover:border-[#1c1b19]"
                            onClick={() => setFilter('all')}
                            type="button"
                        >
                            Show all devices
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {visibleDevices.map((device, index) => (
                            <DeviceCard
                                confirming={confirmDeleteId === device.id}
                                deleting={deletingId === device.id}
                                device={device}
                                index={index}
                                key={device.id}
                                onAskDelete={() => { setDeleteError(''); setConfirmDeleteId(device.id) }}
                                onCancelDelete={() => setConfirmDeleteId(null)}
                                onConfirmDelete={() => deleteDevice(device)}
                            />
                        ))}
                    </div>
                )}
            </main>

            {enrollOpen && (
                <EnrollDialog
                    code={enrollCode}
                    expired={expired}
                    loading={enrollLoading}
                    error={enrollError}
                    remainingMs={remainingMs}
                    serverUrl={serverUrl}
                    onClose={closeEnrollDialog}
                    onRetry={requestEnrollmentCode}
                />
            )}
        </DashboardShell>
    )
}

const DeviceCard = ({ device, index, confirming, deleting, onAskDelete, onCancelDelete, onConfirmDelete }) => {
    const telemetry = device.latest_telemetry
    const preview = device.telemetry_preview || []
    const sparkSeries = preview.length > 1
        ? [
            { values: preview.map((reading) => reading.cpu_percent), color: '#1c1b19' },
            { values: preview.map((reading) => reading.memory_percent), color: '#b5482f' },
        ]
        : []

    return (
        <article
            className="animate-rise group flex flex-col border border-[#d5cfc2] bg-[#faf8f3] p-5 transition-all duration-200 hover:-translate-y-1 hover:border-[#1c1b19] hover:shadow-[6px_6px_0_#1c1b19]"
            style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
        >
            <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.15em] ${device.is_online ? 'text-emerald-700' : 'text-[#8a8378]'}`}>
                    <span className="relative flex size-1.5">
                        {device.is_online && <span className="pulse-ring absolute inline-flex size-full rounded-full bg-emerald-500" />}
                        <span className={`relative inline-flex size-1.5 rounded-full ${device.is_online ? 'bg-emerald-600' : 'bg-[#c9c2b5]'}`} />
                    </span>
                    {device.is_online ? 'Online' : 'Offline'}
                </span>
                <span className="border border-[#d5cfc2] bg-[#f2efe8] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.15em] text-[#6b655c]">{device.os_type}</span>
            </div>

            <Link className="mt-4 flex items-start justify-between gap-3" to={`/devices/${device.id}`}>
                <div className="min-w-0">
                    <h3 className="truncate text-lg font-semibold tracking-tight text-[#1c1b19] decoration-[#b8b0a2] underline-offset-4 group-hover:underline">{device.name}</h3>
                    <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#8a8378]">Last seen {formatLastSeen(device.last_seen)}</p>
                </div>
                <span className="grid size-8 shrink-0 place-items-center border border-[#d5cfc2] bg-[#f2efe8] text-sm text-[#1c1b19] transition-all duration-200 group-hover:border-[#1c1b19] group-hover:bg-[#1c1b19] group-hover:text-[#f2efe8]">
                    &rarr;
                </span>
            </Link>

            <div className="mt-5 border border-[#e4ded2] bg-[#f2efe8]/70 p-3.5">
                {telemetry ? (
                    <>
                        <div className="flex items-center justify-between">
                            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#8a8378]">Live telemetry</span>
                            <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#8a8378]">
                                <span className="size-1 rounded-full bg-[#6c7d5c]" />
                                Disk {clampPercent(telemetry.disk_percent).toFixed(0)}%
                            </span>
                        </div>

                        {sparkSeries.length > 0 && (
                            <Sparkline
                                area={false}
                                className="mt-2 h-9 w-full"
                                height={36}
                                series={sparkSeries}
                                strokeWidth={1.6}
                                width={220}
                            />
                        )}

                        <div className="mt-2.5 space-y-2.5">
                            {METRIC_ROWS.map((metric) => {
                                const value = clampPercent(telemetry[metric.key])
                                return (
                                    <div key={metric.key}>
                                        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em]">
                                            <span className="flex items-center gap-1.5 text-[#4d483f]">
                                                <span className="size-1.5 rounded-full" style={{ backgroundColor: metric.color }} />
                                                {metric.label}
                                            </span>
                                            <span className="font-medium text-[#1c1b19]">
                                                <AnimatedNumber decimals={0} value={value} />%
                                            </span>
                                        </div>
                                        <div className="mt-1.5 h-1 w-full overflow-hidden bg-[#e0d9cc]">
                                            <div
                                                className="h-full transition-all duration-700 ease-out"
                                                style={{ backgroundColor: metric.color, width: `${value}%` }}
                                            />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </>
                ) : (
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#8a8378]">Telemetry</p>
                            <p className="mt-1 text-xs text-[#6b655c]">Waiting for the first sample...</p>
                        </div>
                        <div className="flex items-end gap-1">
                            {[0, 1, 2, 3].map((bar) => (
                                <span
                                    className="breathe w-1 bg-[#d5cfc2]"
                                    key={bar}
                                    style={{ animationDelay: `${bar * 180}ms`, height: `${8 + bar * 4}px` }}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#e4ded2] pt-3">
                <Link className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1c1b19]" to={`/devices/${device.id}`}>
                    View telemetry <span className="transition-transform duration-200 group-hover:translate-x-0.5">&rarr;</span>
                </Link>
                {confirming ? (
                    <span className="flex items-center gap-1.5">
                        <button
                            className="cursor-pointer border border-[#d5cfc2] px-2 py-1 text-[11px] text-[#6b655c] transition-colors hover:border-[#1c1b19] hover:text-[#1c1b19] disabled:cursor-wait disabled:opacity-60"
                            disabled={deleting}
                            onClick={onCancelDelete}
                            type="button"
                        >
                            Cancel
                        </button>
                        <button
                            className="cursor-pointer bg-[#b5482f] px-2 py-1 text-[11px] font-medium text-[#faf8f3] transition-colors hover:bg-[#963823] disabled:cursor-wait disabled:opacity-60"
                            disabled={deleting}
                            onClick={onConfirmDelete}
                            type="button"
                        >
                            {deleting ? '...' : 'Delete'}
                        </button>
                    </span>
                ) : (
                    <button
                        className="cursor-pointer text-[11px] text-[#8a8378] transition-colors hover:text-[#b5482f]"
                        onClick={onAskDelete}
                        type="button"
                    >
                        Delete
                    </button>
                )}
            </div>
        </article>
    )
}

const SummaryCard = ({ label, value, hint, suffix, highlight = false, dotClass, progress, progressClass = 'bg-[#1c1b19]', delay = 0 }) => (
    <div
        className={`animate-rise relative overflow-hidden border p-5 ${
            highlight ? 'border-[#1c1b19] bg-[#1c1b19] text-[#f2efe8]' : 'border-[#d5cfc2] bg-[#faf8f3] text-[#1c1b19]'
        }`}
        style={{ animationDelay: `${delay}ms` }}
    >
        {highlight && <div className="dot-grid-dark pointer-events-none absolute inset-0 opacity-50" />}
        <div className="relative">
            <div className="flex items-center justify-between">
                <p className={`font-mono text-[10px] uppercase tracking-[0.18em] ${highlight ? 'text-[#a39b8f]' : 'text-[#6b655c]'}`}>{label}</p>
                {dotClass && <span className={`size-1.5 rounded-full ${dotClass}`} />}
            </div>
            <div className="mt-3 flex items-baseline gap-1">
                <strong className="font-mono text-4xl font-semibold tracking-tight">{value}</strong>
                {suffix && <span className={`font-mono text-lg ${highlight ? 'text-[#a39b8f]' : 'text-[#8a8378]'}`}>{suffix}</span>}
            </div>
            {progress !== undefined && (
                <div className={`mt-3 h-1 w-full overflow-hidden ${highlight ? 'bg-[#f2efe8]/15' : 'bg-[#e4ded2]'}`}>
                    <div
                        className={`h-full transition-all duration-700 ease-out ${highlight ? 'bg-[#b5482f]' : progressClass}`}
                        style={{ width: `${clampPercent(progress)}%` }}
                    />
                </div>
            )}
            {hint && <p className={`mt-2.5 text-[11px] leading-4 ${highlight ? 'text-[#a39b8f]' : 'text-[#8a8378]'}`}>{hint}</p>}
        </div>
    </div>
)

const DashboardSkeleton = () => (
    <main className="w-full px-4 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
        <div className="skeleton h-3 w-28" />
        <div className="skeleton mt-4 h-12 w-72 max-w-full" />
        <div className="skeleton mt-3 h-4 w-96 max-w-full" />
        <div className="mt-9 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
                <div className="skeleton h-32 border border-[#e4ded2]" key={item} />
            ))}
        </div>
        <div className="mt-11 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
                <div className="skeleton h-64 border border-[#e4ded2]" key={item} />
            ))}
        </div>
    </main>
)

const EnrollDialog = ({ code, loading, error, remainingMs, expired, serverUrl, onRetry, onClose }) => (
    <div className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-[#1c1b19]/60 px-4 py-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="add-device-title">
        <div className="animate-pop max-h-[92vh] w-full max-w-md overflow-y-auto border border-[#1c1b19] bg-[#faf8f3] p-6 shadow-[8px_8px_0_rgba(28,27,25,0.25)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8a8378]">Pair a machine</p>
                    <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#1c1b19]" id="add-device-title">Add device</h2>
                </div>
                <button aria-label="Close" className="cursor-pointer text-xl leading-none text-[#8a8378] transition-colors hover:text-[#1c1b19]" onClick={onClose} type="button">&times;</button>
            </div>

            {loading && <p className="mt-8 py-8 text-center text-sm text-[#6b655c]">Generating a one-time code...</p>}

            {!loading && error && (
                <div className="mt-6">
                    <p className="border-l-2 border-[#b5482f] bg-[#f7e9e4] px-3 py-2.5 text-xs text-[#8f3520]" role="alert">{error}</p>
                    <button className="mt-4 w-full cursor-pointer bg-[#1c1b19] px-4 py-2.5 text-sm font-medium text-[#f2efe8] transition-colors hover:bg-[#33302c]" onClick={onRetry} type="button">Try again</button>
                </div>
            )}

            {!loading && !error && code && (
                <>
                    <div className="dot-grid-dark relative mt-7 overflow-hidden border border-[#1c1b19] bg-[#1c1b19] px-4 py-6 text-center text-[#f2efe8]">
                        <div className="relative">
                            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#a39b8f]">One-time code</p>
                            <p className="mt-3 font-mono text-4xl font-semibold tracking-[0.3em] text-[#f2efe8]">{code.code}</p>
                            {expired ? (
                                <p className="mt-3 text-xs font-medium text-[#e07055]">Code expired</p>
                            ) : (
                                <p className="mt-3 text-xs text-[#c9c2b5]">Expires in <span className="font-mono text-[#f2efe8]">{formatRemaining(remainingMs)}</span></p>
                            )}
                        </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-[#e4ded2] bg-[#f2efe8]/60 px-3 py-2.5">
                        <div>
                            <p className="text-xs font-medium text-[#1c1b19]">Need the agent?</p>
                            <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8a8378]">Latest from GitHub · Windows / Linux / macOS</p>
                        </div>
                        <AgentDownload label="Download" />
                    </div>

                    <ol className="mt-6 space-y-2.5 text-sm leading-6 text-[#6b655c]">
                        <li className="flex gap-3"><span className="font-mono text-[11px] leading-6 text-[#8a8378]">01</span><span>Download the agent on the machine you want to monitor. It only needs Python 3.8+ — no extra packages to install.</span></li>
                        <li className="flex gap-3"><span className="font-mono text-[11px] leading-6 text-[#8a8378]">02</span><span>Run it with the command below (the one-time code is already included) or omit <code className="bg-[#eae5db] px-1.5 py-0.5 font-mono text-xs text-[#1c1b19]">--code</code> and type it when prompted.</span></li>
                        <li className="flex gap-3"><span className="font-mono text-[11px] leading-6 text-[#8a8378]">03</span><span>The device appears in this list and starts reporting within seconds.</span></li>
                    </ol>

                    <div className="mt-4 border border-[#e4ded2] bg-[#f2efe8] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#8a8378]">Run on the monitored machine</p>
                        <code className="mt-2 block break-all font-mono text-[11px] leading-5 text-[#1c1b19]">
                            python agent.py --server {serverUrl} --code {code.code}
                        </code>
                    </div>

                    <div className="mt-7 flex items-center gap-3">
                        <button className="flex-1 cursor-pointer border border-[#d5cfc2] px-4 py-2.5 text-xs font-medium text-[#1c1b19] transition-colors hover:border-[#1c1b19]" onClick={onRetry} type="button">New code</button>
                        <button className="flex-1 cursor-pointer bg-[#1c1b19] px-4 py-2.5 text-xs font-medium text-[#f2efe8] transition-colors hover:bg-[#33302c]" onClick={onClose} type="button">Done</button>
                    </div>
                </>
            )}
        </div>
    </div>
)

const DashboardShell = ({ children }) => <AppShell context="Overview">{children}</AppShell>

const PageMessage = ({ children, tone = 'neutral' }) => (
    <div className="w-full px-4 py-10 sm:px-8 lg:px-12">
        <div className={`border border-dashed px-6 py-16 text-center text-sm ${tone === 'error' ? 'border-[#d9a89d] bg-[#f7e9e4] text-[#8f3520]' : 'border-[#c9c2b5] bg-[#faf8f3]/60 text-[#6b655c]'}`}>
            {children}
        </div>
    </div>
)

export default Dashboard
