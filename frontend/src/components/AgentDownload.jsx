import { AGENT_DOWNLOAD_URL, AGENT_FILE_NAME } from '../agent'

const DownloadIcon = () => (
    <svg aria-hidden="true" className="size-3.5 shrink-0" fill="none" viewBox="0 0 16 16">
        <path
            d="M8 1.5v9m0 0 3.5-3.5M8 10.5 4.5 7M2.5 13.5h11"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.4"
        />
    </svg>
)

const VARIANTS = {
    light: 'border-[#d5cfc2] bg-[#faf8f3] text-[#1c1b19] hover:border-[#1c1b19] hover:bg-[#1c1b19] hover:text-[#f2efe8]',
    dark: 'border-[#f2efe8]/25 text-[#f2efe8] hover:border-[#f2efe8] hover:bg-[#f2efe8] hover:text-[#1c1b19]',
    sidebar: 'w-full justify-between border-[#e4ded2] bg-transparent text-[#4d483f] hover:border-[#1c1b19] hover:bg-[#1c1b19] hover:text-[#f2efe8]',
}

const AgentDownload = ({ variant = 'light', label = 'Download agent', className = '' }) => {
    const styles = VARIANTS[variant] || VARIANTS.light
    return (
        <a
            className={`inline-flex cursor-pointer items-center gap-2 border px-3 py-2.5 text-xs font-medium transition-colors ${styles} ${className}`}
            download={AGENT_FILE_NAME}
            href={AGENT_DOWNLOAD_URL}
        >
            <DownloadIcon />
            {label}
        </a>
    )
}

export default AgentDownload
