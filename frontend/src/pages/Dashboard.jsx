import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api'
import AppShell from '../components/AppShell'
import { formatLastSeen } from '../format'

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

    if (loading) return <DashboardShell><PageMessage>Loading devices...</PageMessage></DashboardShell>
    if (error) return <DashboardShell><PageMessage tone="error">{error}</PageMessage></DashboardShell>

    const onlineCount = devices.filter((device) => device.is_online).length
    const remainingMs = enrollCode ? new Date(enrollCode.expires_at).getTime() - now : 0
    const expired = enrollCode ? remainingMs <= 0 : false

    return (
        <DashboardShell>
            <main className="w-full px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
                <div className="animate-rise flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8a8378]">Overview</p>
                        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1c1b19] sm:text-4xl">Devices</h1>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8a8378]">Updated every 5s</span>
                        <button
                            className="cursor-pointer bg-[#1c1b19] px-4 py-2.5 text-xs font-medium text-[#f2efe8] transition-colors hover:bg-[#33302c]"
                            onClick={openEnrollDialog}
                            type="button"
                        >
                            + Add device
                        </button>
                    </div>
                </div>

                <div className="mt-10 grid gap-4 sm:grid-cols-3">
                    <SummaryCard delay={80} highlight label="Total devices" value={devices.length} />
                    <SummaryCard delay={140} dotClass="bg-emerald-600" label="Online" value={onlineCount} />
                    <SummaryCard delay={200} dotClass="bg-[#c9c2b5]" label="Offline" value={devices.length - onlineCount} />
                </div>

                <div className="mt-12 mb-4 flex items-center justify-between gap-4">
                    <h2 className="text-sm font-semibold tracking-tight text-[#1c1b19]">All devices</h2>
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8a8378]">
                        {devices.length ? `${devices.length} registered` : 'No devices'}
                    </span>
                </div>

                {deleteError && (
                    <p className="mb-4 border-l-2 border-[#b5482f] bg-[#f7e9e4] px-3 py-2.5 text-xs text-[#8f3520]" role="alert">{deleteError}</p>
                )}

                {devices.length === 0 ? (
                    <div className="animate-rise border border-dashed border-[#c9c2b5] bg-[#faf8f3]/60 px-6 py-16 text-center">
                        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8a8378]">No devices</p>
                        <h3 className="mt-3 text-xl font-semibold tracking-tight">Nothing is reporting yet.</h3>
                        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#6b655c]">Add your first machine with a one-time code and its live CPU, memory and disk usage will show up here.</p>
                        <button
                            className="mt-6 cursor-pointer bg-[#1c1b19] px-4 py-2.5 text-xs font-medium text-[#f2efe8] transition-colors hover:bg-[#33302c]"
                            onClick={openEnrollDialog}
                            type="button"
                        >
                            + Add device
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {devices.map((device, index) => (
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
                    onClose={closeEnrollDialog}
                    onRetry={requestEnrollmentCode}
                />
            )}
        </DashboardShell>
    )
}

const DeviceCard = ({ device, index, confirming, deleting, onAskDelete, onCancelDelete, onConfirmDelete }) => (
    <article
        className="animate-rise group flex flex-col border border-[#d5cfc2] bg-[#faf8f3] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1c1b19] hover:shadow-[4px_4px_0_#1c1b19]"
        style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
        <div className="flex items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] ${device.is_online ? 'text-emerald-700' : 'text-[#8a8378]'}`}>
                <span className={`size-1.5 rounded-full ${device.is_online ? 'animate-pulse bg-emerald-600' : 'bg-[#c9c2b5]'}`} />
                {device.is_online ? 'Online' : 'Offline'}
            </span>
            <span className="border border-[#d5cfc2] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.15em] text-[#6b655c]">{device.os_type}</span>
        </div>

        <Link className="mt-6 block" to={`/devices/${device.id}`}>
            <h3 className="truncate text-lg font-semibold tracking-tight text-[#1c1b19] decoration-[#b8b0a2] underline-offset-4 group-hover:underline">{device.name}</h3>
            <p className="mt-2 font-mono text-[11px] text-[#8a8378]">Last seen {formatLastSeen(device.last_seen)}</p>
        </Link>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#e4ded2] pt-3">
            <Link className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1c1b19]" to={`/devices/${device.id}`}>
                View telemetry <span className="transition-transform group-hover:translate-x-0.5">&rarr;</span>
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

const SummaryCard = ({ label, value, highlight = false, dotClass, delay = 0 }) => (
    <div
        className={`animate-rise border p-5 ${highlight ? 'border-[#1c1b19] bg-[#1c1b19] text-[#f2efe8]' : 'border-[#d5cfc2] bg-[#faf8f3] text-[#1c1b19]'}`}
        style={{ animationDelay: `${delay}ms` }}
    >
        <div className="flex items-center justify-between">
            <p className={`font-mono text-[11px] uppercase tracking-[0.18em] ${highlight ? 'text-[#a39b8f]' : 'text-[#6b655c]'}`}>{label}</p>
            {dotClass && <span className={`size-1.5 rounded-full ${dotClass}`} />}
        </div>
        <strong className="mt-4 block font-mono text-4xl font-semibold tracking-tight">{String(value).padStart(2, '0')}</strong>
    </div>
)

const EnrollDialog = ({ code, loading, error, remainingMs, expired, onRetry, onClose }) => (
    <div className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-[#1c1b19]/60 px-4 py-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="add-device-title">
        <div className="animate-pop w-full max-w-md border border-[#1c1b19] bg-[#faf8f3] p-6 shadow-[8px_8px_0_rgba(28,27,25,0.25)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8a8378]">Pair a machine</p>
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
                    <div className="mt-7 border-y border-[#d5cfc2] py-6 text-center">
                        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-[#8a8378]">One-time code</p>
                        <p className="font-mono text-4xl font-semibold tracking-[0.3em] text-[#1c1b19]">{code.code}</p>
                        {expired ? (
                            <p className="mt-3 text-xs font-medium text-[#b5482f]">Code expired</p>
                        ) : (
                            <p className="mt-3 text-xs text-[#6b655c]">Expires in <span className="font-mono text-[#1c1b19]">{formatRemaining(remainingMs)}</span></p>
                        )}
                    </div>

                    <ol className="mt-6 space-y-2.5 text-sm leading-6 text-[#6b655c]">
                        <li className="flex gap-3"><span className="font-mono text-[11px] leading-6 text-[#8a8378]">01</span><span>On the machine you want to monitor, open a terminal in the agent folder and run <code className="bg-[#eae5db] px-1.5 py-0.5 font-mono text-xs text-[#1c1b19]">python agent.py</code>.</span></li>
                        <li className="flex gap-3"><span className="font-mono text-[11px] leading-6 text-[#8a8378]">02</span><span>Type the code above when the agent asks for it.</span></li>
                        <li className="flex gap-3"><span className="font-mono text-[11px] leading-6 text-[#8a8378]">03</span><span>The device appears in this list and starts reporting within seconds.</span></li>
                    </ol>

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
    <div className="w-full px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
        <div className={`border border-dashed px-6 py-16 text-center text-sm ${tone === 'error' ? 'border-[#d9a89d] bg-[#f7e9e4] text-[#8f3520]' : 'border-[#c9c2b5] bg-[#faf8f3]/60 text-[#6b655c]'}`}>
            {children}
        </div>
    </div>
)

export default Dashboard
