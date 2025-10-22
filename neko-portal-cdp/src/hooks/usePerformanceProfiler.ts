/**
 * usePerformanceProfiler - CPU/Memory profiling
 *
 * Captures performance profiles for analysis.
 * Profiles can be saved and loaded into Chrome DevTools for visualization.
 *
 * Usage:
 * ```tsx
 * const { page } = useCDP()
 * const { profiling, profile, startProfiling, stopProfiling, saveProfile } =
 *   usePerformanceProfiler(page)
 *
 * // Profile a navigation
 * await startProfiling()
 * await page()?.goto('https://example.com')
 * const profileData = await stopProfiling()
 * saveProfile() // Downloads .cpuprofile file
 * ```
 */
import { createSignal } from 'solid-js'
import type { Page } from 'playwright'
import { useCDPSession } from './useCDPSession'
import type { PerformanceProfile, PerformanceMetrics } from '../types'

export function usePerformanceProfiler(page: () => Page | null) {
  const { sendCommand, ready } = useCDPSession(page)

  const [profiling, setProfiling] = createSignal(false)
  const [profile, setProfile] = createSignal<PerformanceProfile | null>(null)
  const [metrics, setMetrics] = createSignal<PerformanceMetrics[]>([])

  /**
   * Start CPU profiling
   */
  const startProfiling = async () => {
    if (!ready()) {
      throw new Error('CDP session not ready')
    }

    try {
      await sendCommand('Profiler.enable')
      await sendCommand('Profiler.start')
      setProfiling(true)

      console.log('[Profiler] ✅ CPU profiling started')
    } catch (err: any) {
      console.error('[Profiler] Failed to start profiling:', err)
      throw err
    }
  }

  /**
   * Stop CPU profiling and return profile
   */
  const stopProfiling = async (): Promise<PerformanceProfile | null> => {
    if (!profiling()) {
      console.warn('[Profiler] Not currently profiling')
      return null
    }

    try {
      const result = await sendCommand('Profiler.stop')
      setProfiling(false)

      const profileData: PerformanceProfile = {
        profile: result?.profile,
        startTime: result?.profile?.startTime || 0,
        endTime: result?.profile?.endTime || 0,
        duration: (result?.profile?.endTime || 0) - (result?.profile?.startTime || 0),
      }

      setProfile(profileData)

      console.log('[Profiler] ✅ Profiling stopped. Duration:', profileData.duration, 'µs')

      return profileData
    } catch (err: any) {
      console.error('[Profiler] Failed to stop profiling:', err)
      setProfiling(false)
      throw err
    }
  }

  /**
   * Get performance metrics
   */
  const getMetrics = async (): Promise<PerformanceMetrics[]> => {
    if (!ready()) {
      throw new Error('CDP session not ready')
    }

    try {
      const result = await sendCommand('Performance.getMetrics')
      const metricsData = result?.metrics || []

      setMetrics(metricsData)

      console.log('[Profiler] Collected', metricsData.length, 'metrics')

      return metricsData
    } catch (err: any) {
      console.error('[Profiler] Failed to get metrics:', err)
      throw err
    }
  }

  /**
   * Save profile as .cpuprofile file
   */
  const saveProfile = (filename?: string) => {
    const profileData = profile()
    if (!profileData) {
      console.warn('[Profiler] No profile to save')
      return
    }

    const blob = new Blob([JSON.stringify(profileData.profile)], {
      type: 'application/json',
    })

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename || `profile-${Date.now()}.cpuprofile`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    console.log(`[Profiler] Profile saved as ${a.download}`)
  }

  /**
   * Clear stored profile
   */
  const clearProfile = () => {
    setProfile(null)
  }

  return {
    profiling,
    profile,
    metrics,
    startProfiling,
    stopProfiling,
    getMetrics,
    saveProfile,
    clearProfile,
  }
}
