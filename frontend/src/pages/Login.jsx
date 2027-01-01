import axios from 'axios'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE } from '../api'
import AgentDownload from '../components/AgentDownload'

const AUTH_URL = `${API_BASE}/auth`

const SAMPLE_READINGS = [
    { label: 'CPU', value: 34 },
    { label: 'Memory', value: 61 },
    { label: 'Disk', value: 42 },
]

const labelClass = 'font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b655c]'
const inputClass = 'mt-2 w-full border border-[#d5cfc2] bg-[#faf8f3] px-3 py-2.5 text-sm text-[#1c1b19] outline-none transition placeholder:text-[#a8a195] focus:border-[#1c1b19] focus:ring-2 focus:ring-[#1c1b19]/10'
const submitClass = 'mt-8 w-full cursor-pointer bg-[#1c1b19] px-4 py-3 text-sm font-medium text-[#f2efe8] transition-colors hover:bg-[#33302c] focus:outline-none focus:ring-2 focus:ring-[#1c1b19]/30 focus:ring-offset-2 focus:ring-offset-[#f2efe8] disabled:cursor-wait disabled:opacity-60'
const linkButtonClass = 'cursor-pointer font-medium text-[#1c1b19] underline decoration-[#b8b0a2] underline-offset-4 transition-colors hover:decoration-[#1c1b19]'
const errorClass = 'mt-6 border-l-2 border-[#b5482f] bg-[#f7e9e4] px-3 py-2.5 text-xs text-[#8f3520]'

const firstError = (data, fallback) => {
    if (typeof data?.detail === 'string') return data.detail
    if (data && typeof data === 'object') {
        const value = data[Object.keys(data)[0]]
        if (Array.isArray(value) && value.length) return value[0]
        if (typeof value === 'string') return value
    }
    return fallback
}

const Brand = ({ inverted = false }) => (
    <div className="flex items-center gap-2.5 text-sm font-medium tracking-tight">
        <span className={`grid size-7 place-items-center rounded-sm font-mono text-xs font-semibold ${inverted ? 'bg-[#f2efe8] text-[#1c1b19]' : 'bg-[#1c1b19] text-[#f2efe8]'}`}>M</span>
        Monitor
    </div>
)

const LoginForm = ({ onSwitch }) => {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const navigate = useNavigate()

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setSubmitting(true)
        try {
            const response = await axios.post(`${AUTH_URL}/login/`, { username, password })
            localStorage.setItem('access_token', response.data.access)
            localStorage.setItem('refresh_token', response.data.refresh)
            navigate('/dashboard')
        } catch (err) {
            setError(firstError(err.response?.data, 'Invalid username or password'))
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <form className="w-full max-w-sm" onSubmit={handleSubmit}>
            <div className="mb-10 lg:hidden">
                <Brand />
            </div>

            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8a8378]">Sign in</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1c1b19]">Welcome back.</h1>
            <p className="mt-2 text-sm leading-6 text-[#6b655c]">Enter your credentials to open the dashboard.</p>

            {error && <p className={errorClass} role="alert">{error}</p>}

            <div className="mt-8 space-y-5">
                <label className="block" htmlFor="login-username">
                    <span className={labelClass}>Username</span>
                    <input
                        autoComplete="username"
                        className={inputClass}
                        id="login-username"
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="your username"
                        required
                        type="text"
                        value={username}
                    />
                </label>
                <label className="block" htmlFor="login-password">
                    <span className={labelClass}>Password</span>
                    <input
                        autoComplete="current-password"
                        className={inputClass}
                        id="login-password"
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        required
                        type="password"
                        value={password}
                    />
                </label>
            </div>

            <button className={submitClass} disabled={submitting} type="submit">
                {submitting ? 'Signing in...' : 'Sign in'}
            </button>

            <p className="mt-6 text-sm text-[#6b655c]">
                New here?{' '}
                <button className={linkButtonClass} onClick={onSwitch} type="button">Create an account</button>
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#d5cfc2] pt-5">
                <AgentDownload label="Download the agent" />
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8a8378]">
                    Windows · Linux · macOS
                </span>
            </div>
        </form>
    )
}

const RegisterForm = ({ onSwitch }) => {
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const navigate = useNavigate()

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setSubmitting(true)
        try {
            const response = await axios.post(`${AUTH_URL}/register/`, { name, email, username, password })
            localStorage.setItem('access_token', response.data.access)
            localStorage.setItem('refresh_token', response.data.refresh)
            navigate('/dashboard')
        } catch (err) {
            setError(firstError(err.response?.data, 'Could not create your account. Please try again.'))
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <form className="w-full max-w-sm" onSubmit={handleSubmit}>
            <div className="mb-10 lg:hidden">
                <Brand />
            </div>

            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8a8378]">Register</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1c1b19]">Create account.</h1>
            <p className="mt-2 text-sm leading-6 text-[#6b655c]">Set up your workspace to start monitoring devices.</p>

            {error && <p className={errorClass} role="alert">{error}</p>}

            <div className="mt-8 space-y-4">
                <label className="block" htmlFor="register-name">
                    <span className={labelClass}>Name</span>
                    <input
                        autoComplete="name"
                        className={inputClass}
                        id="register-name"
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        required
                        type="text"
                        value={name}
                    />
                </label>
                <label className="block" htmlFor="register-email">
                    <span className={labelClass}>Email</span>
                    <input
                        autoComplete="email"
                        className={inputClass}
                        id="register-email"
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                        type="email"
                        value={email}
                    />
                </label>
                <label className="block" htmlFor="register-username">
                    <span className={labelClass}>User ID</span>
                    <input
                        autoComplete="username"
                        className={inputClass}
                        id="register-username"
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Choose a username"
                        required
                        type="text"
                        value={username}
                    />
                </label>
                <label className="block" htmlFor="register-password">
                    <span className={labelClass}>Password</span>
                    <input
                        autoComplete="new-password"
                        className={inputClass}
                        id="register-password"
                        minLength={6}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        required
                        type="password"
                        value={password}
                    />
                </label>
            </div>

            <button className={submitClass} disabled={submitting} type="submit">
                {submitting ? 'Creating account...' : 'Create account'}
            </button>

            <p className="mt-6 text-sm text-[#6b655c]">
                Already registered?{' '}
                <button className={linkButtonClass} onClick={onSwitch} type="button">Sign in</button>
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#d5cfc2] pt-5">
                <AgentDownload label="Download the agent" />
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8a8378]">
                    Windows · Linux · macOS
                </span>
            </div>
        </form>
    )
}

const Login = () => {
    const [mode, setMode] = useState('login')
    const isRegister = mode === 'register'

    return (
        <main className="min-h-screen overflow-hidden bg-[#f2efe8] text-[#1c1b19]">
            <div className="relative grid min-h-screen lg:grid-cols-2">

                {/* Charcoal block — slides from the left half to the right half */}
                <section
                    className={`pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-1/2 flex-col justify-between bg-[#1c1b19] px-12 py-12 text-[#f2efe8] transition-transform duration-500 ease-in-out lg:flex xl:px-16 ${isRegister ? 'translate-x-full' : 'translate-x-0'}`}
                >
                    <Brand inverted />

                    <div className="max-w-xs">
                        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8f887c]">Sample reading</p>
                        <div className="mt-6 space-y-5 font-mono text-[11px]">
                            {SAMPLE_READINGS.map(({ label, value }) => (
                                <div key={label}>
                                    <div className="mb-2 flex items-baseline justify-between uppercase tracking-[0.15em] text-[#a39b8f]">
                                        <span>{label}</span>
                                        <span className="text-[#f2efe8]">{value}%</span>
                                    </div>
                                    <div className="h-[3px] w-full bg-[#35322e]">
                                        <div className="h-full bg-[#f2efe8]" style={{ width: `${value}%` }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#6f695f]">Multi-device monitoring</p>
                </section>

                {/* Left column — register form */}
                <section
                    className={`flex items-center justify-center px-6 py-14 transition-all duration-300 ease-out sm:px-12 lg:px-12 lg:py-14 ${isRegister ? 'translate-x-0 opacity-100 delay-200' : 'pointer-events-none -translate-x-4 opacity-0 max-lg:hidden'}`}
                >
                    <RegisterForm onSwitch={() => setMode('login')} />
                </section>

                {/* Right column — login form */}
                <section
                    className={`flex items-center justify-center px-6 py-14 transition-all duration-300 ease-out lg:px-12 ${isRegister ? 'pointer-events-none translate-x-4 opacity-0 max-lg:hidden' : 'translate-x-0 opacity-100 delay-200'}`}
                >
                    <LoginForm onSwitch={() => setMode('register')} />
                </section>
            </div>
        </main>
    )
}

export default Login
