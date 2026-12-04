// Custom events for Vercel Web Analytics. index.html loads the insights script
// and defines a window.va queue, so calls made before the script loads are kept.
// Same wire format as track() in @vercel/analytics.
type EventData = Record<string, string>

declare global {
  interface Window {
    va?: (command: 'event', payload: { name: string; data?: EventData }) => void
  }
}

export function trackEvent(name: string, data?: EventData): void {
  try {
    window.va?.('event', { name, data })
  } catch {
    // Analytics must never block a download.
  }
}
