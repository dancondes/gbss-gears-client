import { jwtDecode } from 'jwt-decode'

/**
 * JWT Utilities
 * Helper functions for decoding and parsing JWT tokens
 */

const MANILA_TIME_ZONE = 'Asia/Manila'
const MANILA_TIME_FORMATTER = new Intl.DateTimeFormat('en-CA', {
    timeZone: MANILA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
})

function getManilaDateParts(timestamp) {
    const formattedParts = MANILA_TIME_FORMATTER.formatToParts(new Date(timestamp))
    const parts = {}

    for (const part of formattedParts) {
        parts[part.type] = part.value
    }

    return {
        year: parseInt(parts.year, 10),
        month: parseInt(parts.month, 10),
        day: parseInt(parts.day, 10),
        hours: parseInt(parts.hour, 10),
        minutes: parseInt(parts.minute, 10),
        seconds: parseInt(parts.second, 10),
    }
}

function getManilaTimestamp(timestamp) {
    const dateParts = getManilaDateParts(timestamp)
    return Date.UTC(
        dateParts.year,
        dateParts.month - 1,
        dateParts.day,
        dateParts.hours,
        dateParts.minutes,
        dateParts.seconds
    )
}

/**
 * Decode JWT token without verification (client-side only)
 * Note: This does NOT verify the signature - only decodes the payload
 * 
 * @param {string} token - JWT token
 * @returns {object|null} - Decoded token payload or null if invalid
 */
export function decodeJWT(token) {
    try {
        if (!token) return null
        return jwtDecode(token)
    } catch {
        return null
    }
}

/**
 * Extract userId from JWT token
 * Looks for the nameidentifier claim which contains the userId
 * 
 * @param {string} token - JWT token
 * @returns {string|null} - User ID or null if not found
 */
export function getUserIdFromToken(token) {
    const decoded = decodeJWT(token)
    
    if (!decoded) return null

    // The userId is stored in the 'nameidentifier' claim
    const userId = decoded['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier']
    
    return userId || null
}

export function getTokenExpiration(token) {
    const decoded = decodeJWT(token)
    if (!decoded || !decoded.exp) return null

    const EIGHT_HOURS_MS = 0 // 8 * 60 * 60 * 1000
    // JWT exp is in UTC+0, subtract 8 hours to convert to local time (UTC+8)
    return (decoded.exp * 1000) - EIGHT_HOURS_MS
}

/**
 * Check if token is expired
 * 
 * @param {string} token - JWT token
 * @returns {boolean} - True if token is expired
 */
export function isTokenExpired(token) {
    const expirationTime = getTokenExpiration(token)
    if (!expirationTime) return true
    const currentManilaTime = getManilaTimestamp(Date.now())
    const expirationManilaTime = getManilaTimestamp(expirationTime)

    return currentManilaTime > expirationManilaTime
}

/**
 * Check if token needs refresh
 * Returns true if token will expire in less than 5 minutes
 * 
 * @param {string} token - JWT token
 * @returns {boolean} - True if token should be refreshed
 */
export function shouldRefreshToken(token) {
    const expirationTime = getTokenExpiration(token)
    if (!expirationTime) return true
    
    // Refresh if less than 5 minutes remaining
    const currentManilaTime = getManilaTimestamp(Date.now())
    const expirationManilaTime = getManilaTimestamp(expirationTime)
    const fiveMinutes = 5 * 60 * 1000

    return ((expirationManilaTime - currentManilaTime) < fiveMinutes) && !isTokenExpired(token)
}

/**
 * Get time until token expiration in milliseconds
 * 
 * @param {string} token - JWT token
 * @returns {number} - Time in milliseconds, or 0 if expired/invalid
 */
export function getTimeUntilExpiration(token) {
    const expirationTime = getTokenExpiration(token)

    if (!expirationTime) return 0

    const currentManilaTime = getManilaTimestamp(Date.now())
    const expirationManilaTime = getManilaTimestamp(expirationTime)
    const timeRemaining = expirationManilaTime - currentManilaTime

    return timeRemaining > 0 ? timeRemaining : 0
}

export function getPIN(token) {
    return decodeJWT(token)?.PNo || null
}

export function canUserTriggerEvacuation(token) {
    return decodeJWT(token)?.Evac == "True" || false
}

/**
 * Check if token expired on a previous date (any date before today)
 * Compares calendar dates, not exact timestamps
 * 
 * @param {string} token - JWT token
 * @returns {boolean} - True if token's expiration date is before today
 */
export function isTokenExpiredOnPreviousDate(token) {
    const expirationTime = getTokenExpiration(token)
    if (!expirationTime) return true

    const expirationDate = getManilaDateParts(expirationTime)
    const today = getManilaDateParts(Date.now())
    const expirationDateValue = Date.UTC(expirationDate.year, expirationDate.month - 1, expirationDate.day)
    const todayDateValue = Date.UTC(today.year, today.month - 1, today.day)

    return expirationDateValue < todayDateValue
}