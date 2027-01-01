/**
 * Builds a smooth cubic-bezier path through evenly spaced points.
 * `points` is an array of [x, y] pairs in SVG space.
 */
export const smoothPathFromPoints = (points, minY = -Infinity, maxY = Infinity) => {
    if (!points.length) return ''
    if (points.length === 1) return `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`
    const clamp = (value) => Math.min(maxY, Math.max(minY, value))
    let d = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i - 1] || points[i]
        const p1 = points[i]
        const p2 = points[i + 1]
        const p3 = points[i + 2] || p2
        const cp1x = p1[0] + (p2[0] - p0[0]) / 6
        const cp1y = clamp(p1[1] + (p2[1] - p0[1]) / 6)
        const cp2x = p2[0] - (p3[0] - p1[0]) / 6
        const cp2y = clamp(p2[1] - (p3[1] - p1[1]) / 6)
        d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
    }
    return d
}
