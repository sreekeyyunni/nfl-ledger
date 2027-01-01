import { useEffect, useState } from 'react'

export type DataState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: T }

const cache = new Map<string, Promise<unknown>>()

export function loadData<T>(name: string): Promise<T> {
  let pending = cache.get(name)
  if (!pending) {
    pending = fetch(`${import.meta.env.BASE_URL}data/${name}.json`, { cache: 'no-cache' }).then((res) => {
      if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`)
      return res.json()
    })
    pending.catch(() => cache.delete(name))
    cache.set(name, pending)
  }
  return pending as Promise<T>
}

/** Loads public/data/<name>.json. Render a <DataNotice> for the loading and error states. */
export function useData<T>(name: string): DataState<T> {
  const [state, setState] = useState<DataState<T>>({ status: 'loading' })
  useEffect(() => {
    let live = true
    setState({ status: 'loading' })
    loadData<T>(name).then(
      (data) => live && setState({ status: 'ready', data }),
      () => live && setState({ status: 'error' }),
    )
    return () => { live = false }
  }, [name])
  return state
}
