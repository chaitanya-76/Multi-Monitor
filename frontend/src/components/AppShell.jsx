import { Link, useNavigate } from 'react-router-dom'

const AppShell = ({ children, context = 'Overview' }) => {
    const navigate = useNavigate()

    const handleLogout = () => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        navigate('/login', { replace: true })
    }

    return (
        <div className="min-h-screen bg-[#f2efe8] text-[#1c1b19]">
            <header className="sticky top-0 z-30 border-b border-[#d5cfc2] bg-[#f2efe8]/95 backdrop-blur">
                <div className="flex h-16 w-full items-center justify-between px-5 sm:px-8 lg:px-12">
                    <Link className="flex items-center gap-2.5 text-sm font-medium tracking-tight" to="/dashboard">
                        <span className="grid size-7 place-items-center rounded-sm bg-[#1c1b19] font-mono text-xs font-semibold text-[#f2efe8]">M</span>
                        Monitor
                    </Link>
                    <div className="flex items-center gap-3 text-xs text-[#6b655c]">
                        <span className="hidden font-mono text-[11px] uppercase tracking-[0.16em] text-[#8a8378] sm:inline">{context}</span>
                        <span className="flex items-center gap-1.5 border-l border-[#d5cfc2] pl-3">
                            <span className="size-1.5 animate-pulse rounded-full bg-emerald-600" />
                            Connected
                        </span>
                        <button
                            className="cursor-pointer border border-[#d5cfc2] px-2.5 py-1.5 font-medium text-[#1c1b19] transition-colors hover:border-[#1c1b19] hover:bg-[#1c1b19] hover:text-[#f2efe8]"
                            type="button"
                            onClick={handleLogout}
                        >
                            Log out
                        </button>
                    </div>
                </div>
            </header>
            {children}
        </div>
    )
}

export default AppShell
