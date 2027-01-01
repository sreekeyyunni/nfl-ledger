import styles from './previews.module.css'

export interface Status {
  status: 'out' | 'unlikely' | 'questionable' | 'missed practice'
  note: string
  source?: string
}

const WORD: Record<Status['status'], string> = {
  out: 'Out', unlikely: 'Unlikely to play', questionable: 'Questionable', 'missed practice': 'Missed practice',
}

export function StatusTag({ status, note }: { status: Status; note?: boolean }) {
  return (
    <span className={styles.status} data-level={status.status === 'out' || status.status === 'unlikely' ? 'bad' : 'warn'}>
      <b>{WORD[status.status]}</b>{note && ` · ${status.note}`}
    </span>
  )
}
