import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AgentDownload from './AgentDownload'

const formatClockTime = (date) => date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
})

const LiveClock = ({ className = '' }) => {
    const [time, setTime] = useState(() => formatClockTime(new Date()))

    useEffect(() => {
        const interval = setInterval(() => setTime(formatClockTime(new Date())), 1000)
        return () => clearInterval(interval)
    }, [])

    return <span className={className}>{time}</span>
}

const BrandMark = () => (
    <Link className="group flex items-center gap-3" to="/dashboard">
        <span className="relative grid size-9 place-items-center bg-[#1c1b19] font-mono text-sm font-semibold text-[#f2efe8] transition-transform duration-200 group-hover:-rotate-3">
            M
            <span className="absolute -right-1 -bottom-1 size-2 bg-[#b5482f]" />
        </span>
        <span className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight">Monitor</span>
            <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-[#8a8378]">Telemetry</span>
        </span>
    </Link>
)

const AppShell = ({ children, context = 'Overview' }) => {
    const navigate = useNavigate()

    const handleLogout = () => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        navigate('/login', { replace: true })
    }

    return (
        <div className="min-h-screen bg-[#f2efe8] text-[#1c1b19]">
            {/* Mobile top bar */}
            <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#d5cfc2] bg-[#f2efe8]/90 px-4 backdrop-blur md:hidden">
                <BrandMark />
                <div className="flex items-center gap-2.5">
                    <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b655c]">
                        <span className="blink-dot size-1.5 rounded-full bg-emerald-600" />
                        Live
                    </span>
                    <button
                        className="cursor-pointer border border-[#d5cfc2] px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-[#1c1b19] hover:bg-[#1c1b19] hover:text-[#f2efe8]"
                        onClick={handleLogout}
                        type="button"
                    >
                        Log out
                    </button>
                </div>
            </header>

            <div className="md:grid md:min-h-screen md:grid-cols-[236px_minmax(0,1fr)]">
                {/* Desktop sidebar */}
                <aside className="sticky top-0 hidden h-screen flex-col justify-between border-r border-[#d5cfc2] bg-[#faf8f3]/75 px-5 py-6 backdrop-blur md:flex">
                    <div>
                        <BrandMark />

                        <p className="mt-10 font-mono text-[10px] uppercase tracking-[0.22em] text-[#8a8378]">Workspace</p>
                        <nav className="mt-3 space-y-1.5">
                            <Link
                                className="flex items-center justify-between bg-[#1c1b19] px-3 py-2.5 text-sm font-medium text-[#f2efe8]"
                                to="/dashboard"
                            >
                                <span className="flex items-center gap-2.5">
                                    <span className="inline-block size-1.5 bg-[#b5482f]" />
                                    Overview
                                </span>
                                <span className="font-mono text-[10px] text-[#a39b8f]">01</span>
                            </Link>
                        </nav>

                        <div className="mt-6">
                            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8a8378]">Agent</p>
                            <AgentDownload className="mt-3" label="Download agent" variant="sidebar" />
                            <p className="mt-2 text-[10px] leading-4 text-[#8a8378]">
                                Latest version from GitHub · Windows, Linux, macOS · no extra packages
                            </p>
                        </div>

                        <div className="dot-grid-dark relative mt-6 overflow-hidden bg-[#1c1b19] p-4 text-[#f2efe8]">
                            <div className="relative">
                                <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#a39b8f]">
                                    <span className="relative flex size-1.5">
                                        <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75 pulse-ring" />
                                        <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                                    </span>
                                    Live feed
                                </p>
                                <p className="mt-3 font-mono text-2xl font-semibold tracking-tight">
                                    <LiveClock />
                                </p>
                                <p className="mt-2 text-[11px] leading-5 text-[#a39b8f]">Agents report every 5 seconds. Keep this tab open for live updates.</p>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-3 border-t border-[#e4ded2] pt-4">
                        <div className="flex items-center justify-between text-xs text-[#6b655c]">
                            <span className="flex items-center gap-2">
                                <span className="size-1.5 rounded-full bg-emerald-600" />
                                Server connected
                            </span>
                            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#a8a195]">v2</span>
                        </div>
                        <button
                            className="w-full cursor-pointer border border-[#d5cfc2] px-3 py-2 text-xs font-medium transition-colors hover:border-[#1c1b19] hover:bg-[#1c1b19] hover:text-[#f2efe8]"
                            onClick={handleLogout}
                            type="button"
                        >
                            Log out
                        </button>
                    </div>
                </aside>

                {/* Content column */}
                <div className="min-w-0">
                    <header className="sticky top-0 z-30 hidden h-16 items-center justify-between border-b border-[#d5cfc2] bg-[#f2efe8]/85 px-8 backdrop-blur md:flex lg:px-12">
                        <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8a8378]">
                            <span>Workspace</span>
                            <span className="text-[#c9c2b5]">/</span>
                            <span className="text-[#1c1b19]">{context}</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8a8378]">Local time</span>
                            <LiveClock className="font-mono text-xs font-medium tracking-tight text-[#1c1b19]" />
                            <span className="h-4 w-px bg-[#d5cfc2]" />
                            <span className="flex items-center gap-2 text-xs text-[#6b655c]">
                                <span className="size-1.5 rounded-full bg-emerald-600" />
                                Connected
                            </span>
                        </div>
                    </header>

                    <div className="paper-grid min-h-screen md:min-h-0">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default AppShell
