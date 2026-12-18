import React, { useEffect, useState } from 'react'

const MANILA_FORMATTER = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Manila',
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h12',
})

// -> "Fri, 18 December 2026 01:47:52 PM"
function getManilaTime() {
    const p = Object.fromEntries(
        MANILA_FORMATTER.formatToParts(new Date()).map(({ type, value }) => [type, value])
    )
    return `${p.weekday}, ${p.day} ${p.month} ${p.year} ${p.hour}:${p.minute}:${p.second} ${p.dayPeriod.toUpperCase()}`
}

function RunningTime() {
    const [now, setNow] = useState(getManilaTime)

    useEffect(() => {
        const timer = setInterval(() => setNow(getManilaTime()), 1000)
        return () => clearInterval(timer)
    }, [])

    return (
        <p
            className="flex items-center gap-1.5 text-xs sm:text-sm text-primary font-medium tabular-nums truncate"
            title="Philippine Time (UTC+8)"
        >
            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide">
                PHT
            </span>
            <span className="truncate">{now}</span>
        </p>
    )
}

export default RunningTime