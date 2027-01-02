import { useId, useState } from 'react'
import { concepts, keys, terms, type Concept } from './concepts'
import css from './Concept.module.css'

function Diagram({ topic }: { topic: Concept }) {
  const id = useId()
  const [take, replay] = useState(0)
  const play = concepts[topic]
  return <figure>
    <svg viewBox="0 0 304 156" className={css.field} aria-hidden="true">
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0 0L10 5L0 10Z" fill="currentColor" />
        </marker>
      </defs>
      {[15,46,77,108,139].map(y => <path key={y} d={`M0 ${y}H304`} stroke="currentColor" opacity={y === 77 ? .65 : .2} />)}
      <g key={take} stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round">
        {play.paths.map(path => <path key={path} d={path} pathLength="1" markerEnd={`url(#${id})`} className={css.trace} />)}
      </g>
      {play.offense.map(([x,y]) => <circle key={x+'-'+y} cx={x} cy={y} r="6" fill="var(--field)" stroke="currentColor" strokeWidth="2.5" />)}
      {play.defense.map(([x,y]) => <path key={x+'-'+y} d={`M${x-5} ${y-5}l10 10m0 -10l-10 10`} stroke="currentColor" strokeWidth="3" />)}
    </svg>
    <figcaption>Example · O offense · X defense
      <button className={css.replay} onClick={() => replay(take + 1)}>Replay</button>
    </figcaption>
  </figure>
}

export function Explain({ topic }: { topic: Concept }) {
  const [open, setOpen] = useState(false)
  const play = concepts[topic]
  return <details className={css.term} onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>{play.title}</summary>
    {open && <div className={css.body}>
      <Diagram topic={topic} />
      <div><p>{play.read}</p><p><strong>On replay</strong> · {play.cue}</p></div>
    </div>}
  </details>
}

export function Definition({ term }: { term: typeof terms[number] }) {
  return <details className={css.term}>
    <summary>{term[0]}</summary>
    <p className={css.definition}>{term[2]}</p>
  </details>
}

export function Guide() {
  return <details className={css.guide}>
    <summary>Coaching glossary · {keys.length} diagrams and {terms.length} terms</summary>
    <p>Follow the arrows from the snap. Each diagram shows just the players involved in the example.</p>
    <div className={css.list}>
      <div>{keys.map(key => <Explain key={key} topic={key} />)}</div>
      <div>{terms.map(term => <Definition key={term[0]} term={term} />)}</div>
    </div>
    <p>Adapted from NFL Film Room &amp; Coaching Glossary, including Fourth and Film and Jon Gruden’s Glossary.</p>
  </details>
}
