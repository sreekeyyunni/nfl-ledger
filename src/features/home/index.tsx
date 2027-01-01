import { Link } from 'react-router'
import { Page } from '@/components'

export function HomePage() {
  return (
    <Page title="Who wins it all?" intro="Follow the playoff race, then play out the rest of the season yourself, all the way to a champion.">
      <Link className="button button--flag" to="/play">Play it out</Link>
    </Page>
  )
}
