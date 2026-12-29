import { saveSubscription, deleteSubscription } from './db/push'
import { DEFAULT_USER_ID } from './supabase'

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const arr = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i)
  return arr
}

export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null
  return navigator.serviceWorker.register('/sw.js')
}

export async function requestPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false
  const result = await Notification.requestPermission()
  return result === 'granted'
}

export async function subscribePush(): Promise<boolean> {
  const reg = await registerSW()
  if (!reg) return false

  const granted = await requestPermission()
  if (!granted) return false

  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  if (!vapidKey) return false

  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
  })

  const json = sub.toJSON()
  if (!json.endpoint || !json.keys) return false

  await saveSubscription(DEFAULT_USER_ID, {
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh!, auth: json.keys.auth! },
  })
  return true
}

export async function unsubscribePush(): Promise<void> {
  const reg = await navigator.serviceWorker?.ready
  if (!reg) return
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return
  await deleteSubscription(sub.endpoint)
  await sub.unsubscribe()
}

export function notifyLocal(title: string, body: string, url = '/hoje'): void {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const n = new Notification(title, {
    body,
    icon: '/icon-192.png',
    tag: 'mr1-local',
  })
  n.onclick = () => {
    window.focus()
    window.location.href = url
  }
}
