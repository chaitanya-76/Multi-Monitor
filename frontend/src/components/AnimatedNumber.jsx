import { useEffect, useRef, useState } from 'react'

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)

const AnimatedNumber = ({ value, decimals = 1, duration = 650 }) => {
    const [display, setDisplay] = useState(value)
    const displayRef = useRef(value)

    useEffect(() => {
        const from = displayRef.current
        const target = value
        const start = performance.now()
        let frame

        const step = (now) => {
            const progress = Math.min(1, (now - start) / duration)
            const next = from + (target - from) * easeOutCubic(progress)
            displayRef.current = next
            setDisplay(next)
            if (progress < 1) frame = requestAnimationFrame(step)
        }

        frame = requestAnimationFrame(step)
        return () => cancelAnimationFrame(frame)
    }, [value, duration])

    return <>{display.toFixed(decimals)}</>
}

export default AnimatedNumber
