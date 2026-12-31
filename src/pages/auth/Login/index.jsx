import React, { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import FormInput from '@/components/form/FormInput'
import Alert from '@/components/Alert'
import CompanyBrand from '@/components/CompanyBrand'
import DevelopmentBanner from '@/components/DevelopmentBanner'
import { useAuthStore } from '@/store'
import { syncAuthFromStorage } from '@/store/auth-store'
import { login as loginUser } from '@/services/auth-service'
import { getUserIdFromToken } from '@/utilities/jwt-utils'
import { hasValidStoredToken } from '@/utilities/auth-storage'
import { isResultSuccessful } from '@/utilities'
import AcronymBreakdown from '@/components/AcronymBreakdown'

// Small inline icons — kept dependency-free rather than pulling in an icon library
const ClockIcon = (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 3" />
    </svg>
)

// Running Philippine time. Lives in its own component so the 1-second tick only re-renders the clock,
// not the whole login form.
function LoginClock() {
    const [now, setNow] = useState(() => new Date())

    // Running timestamp — small, functional nod to what an attendance system is for
    useEffect(function () {
        const timer = setInterval(() => setNow(new Date()), 1000)
        return () => clearInterval(timer)
    }, [])

    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Manila' })
    const dateString = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'Asia/Manila' })

    // Phones: two centered lines (icon + PHT + time, then the date), so nothing wraps mid-phrase.
    // sm and up: a single line with a dot between time and date.
    return (
        <div
            className="mb-6 flex flex-col items-center gap-1 text-xs font-medium text-tertiary sm:flex-row sm:justify-center sm:gap-2"
            title="Philippine Time (UTC+8)"
        >
            <span className="flex items-center gap-2 whitespace-nowrap">
                <ClockIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-primary">
                    PHT
                </span>
                <span className="tabular-nums">{timeString}</span>
            </span>
            <span className="hidden text-gray-300 sm:inline" aria-hidden="true">•</span>
            <span className="whitespace-nowrap">{dateString}</span>
        </div>
    )
}

const brandItems = [
    { letter: 'GBSS' },
    { letter: 'Employee' },
    { letter: 'Attendance' },
    { letter: 'Recording' },
    { letter: 'System' },
]

function getLoginErrorMessage(error) {
    if (error?.status === 401) {
        return 'Incorrect username or password. Please try again.'
    }

    if (error?.status) {
        return 'We could not sign you in right now. Please try again later.'
    }

    return error?.message || 'We could not sign you in right now. Please try again later.'
}

const Login = () => {
    const [formError, setFormError] = useState('')
    const [loading, setLoading] = useState(false)
    const errorRef = useRef(null)
    // Set once a successful login triggers the page reload, so the form stays in its
    // "Signing in…" state instead of flickering back before the reload completes.
    const isRedirectingRef = useRef(false)

    const {
        register,
        handleSubmit,
        formState: { errors }
    } = useForm({
        defaultValues: {
            username: '',
            password: ''
        },
        mode: 'onSubmit'
    })

    // Once an error is shown, move focus to it so screen reader users and
    // anyone scrolled away from the top of the form actually notice it.
    useEffect(function () {
        if (formError && errorRef.current) {
            errorRef.current.focus()
        }
    }, [formError])

    async function onSubmit(data) {
        setFormError('')

        // Another tab may have logged in while this one sat on the login page.
        // Check localStorage directly and do NOT call the login API when a valid
        // token is already stored. Syncing the store lets GuestRoute restore the requested route.
        if (hasValidStoredToken()) {
            syncAuthFromStorage()
            return
        }

        try {
            setLoading(true)
            const result = await loginUser(data)

            if (isResultSuccessful(result)) {
                const userId = getUserIdFromToken(result.data.token)

                if (!userId) {
                    setFormError('Failed to extract user ID from token')
                    return
                }

                const { login } = useAuthStore.getState()
                login(result.data)

                // Hard reload so the whole app boots fresh with the new session.
                // login() has already written the tokens to localStorage (persist is synchronous).
                isRedirectingRef.current = true
            } else {
                setFormError(getLoginErrorMessage(result))
            }

        } catch (err) {
            setFormError(getLoginErrorMessage(err))
        } finally {
            if (!isRedirectingRef.current) {
                setLoading(false)
            }
        }
    }

    // Clear a stale server error as soon as the user starts correcting
    // their input, instead of leaving it up until the next submit.
    function clearFormError() {
        if (formError) {
            setFormError('')
        }
    }

    return (
        <div className="flex min-h-screen flex-col bg-white">
            <DevelopmentBanner />

            <div className="flex min-h-0 flex-1">
                {/* Left Side - Branding panel (desktop only) */}
                <div className="hidden md:flex md:w-1/2 lg:w-3/5">
                    <CompanyBrand
                        variant="panel"
                        title="Welcome to GEARS"
                        extra={<AcronymBreakdown items={brandItems} />}
                    />
                </div>

                {/* Right Side - Login Form */}
                <div className="relative flex min-h-0 flex-1 flex-col">
                    {/* Decorative background — desktop only; on mobile the card banner already carries the brand color */}
                    <div className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
                        <div className="absolute inset-0 bg-linear-to-br from-primary/5 via-white to-secondary/5" />
                        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-secondary/10 blur-3xl" />
                        <div className="absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-primary/5 blur-3xl" />
                    </div>

                    {/* Scrollable content area — the card stays reachable on short viewports */}
                    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-10">
                        <div className="w-full max-w-md">
                            <div className="overflow-hidden rounded-2xl bg-white shadow-xl shadow-primary/10 ring-1 ring-primary/5 sm:rounded-3xl md:shadow-xl md:shadow-primary/5">

                                {/* Full-bleed color banner — mobile & tablet only, replaces the old floating logo */}
                                <div className="md:hidden">
                                    <CompanyBrand
                                        variant="compact"
                                        title="GEARS"
                                        description="GBSS Employee Attendance Recording System"
                                    />
                                </div>

                                <div className="px-6 py-8 sm:px-10 sm:py-10">
                                    {/* Running timestamp (Philippine time) */}
                                    <LoginClock />

                                    {/* Form Header */}
                                    <div className="mb-8 text-center">
                                        <h2 className="text-2xl font-bold tracking-tight text-primary sm:text-[28px]">
                                            Sign in
                                        </h2>
                                        <p className="mt-2 text-sm text-tertiary">
                                            Enter your credentials to continue
                                        </p>
                                    </div>

                                    {/* Error message — only takes up space when there's actually an
                                        error, grows to fit longer messages, and is announced to
                                        assistive tech + focused so it's never missed. */}
                                    {formError && (
                                        <div
                                            ref={errorRef}
                                            role="alert"
                                            aria-live="assertive"
                                            tabIndex={-1}
                                            className="mb-6 outline-none animate-in fade-in slide-in-from-top-1 duration-200"
                                        >
                                            <Alert text={formError} type="error" />
                                        </div>
                                    )}

                                    {/* Login Form */}
                                    <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
                                        {/* Username */}
                                        <FormInput
                                            name="username"
                                            placeholder="yourname"
                                            label="Username"
                                            autoComplete="username"
                                            error={errors.username?.message}
                                            register={register}
                                            validation={{
                                                required: 'Username is required',
                                                onChange: clearFormError,
                                            }}
                                            autoFocus
                                        />

                                        {/* Password */}
                                        <FormInput
                                            name="password"
                                            type="password"
                                            placeholder="Password"
                                            label="Password"
                                            autoComplete="current-password"
                                            error={errors.password?.message}
                                            register={register}
                                            validation={{
                                                required: 'Password is required',
                                                onChange: clearFormError,
                                            }}
                                        />

                                        {/* Submit Button */}
                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className="group relative flex w-full items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-3.5 text-sm font-medium text-white transition-colors duration-200 hover:bg-primary focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2 disabled:opacity-50 cursor-pointer"
                                        >
                                            {loading && (
                                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                            )}
                                            {loading ? 'Signing in…' : 'Sign in'}
                                        </button>
                                    </form>

                                    {/* Footer */}
                                    <p className="mt-8 text-center text-xs text-tertiary">
                                        © {new Date().getFullYear()} GBSS. All rights reserved.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Login