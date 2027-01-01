import { lazy } from 'react'

/** One entry per page. Each feature folder exports its page component from index.tsx. */
export const routes = [
  { path: '/', label: 'Home', Page: lazy(() => import('@/features/home').then((m) => ({ default: m.HomePage }))) },
  { path: '/final-stakes', label: 'The Final Stakes', Page: lazy(() => import('@/features/final-stakes').then((m) => ({ default: m.FinalStakesPage }))) },
  { path: '/picture', label: 'Playoff picture', Page: lazy(() => import('@/features/picture').then((m) => ({ default: m.PicturePage }))) },
  { path: '/draft', label: 'Draft race', Page: lazy(() => import('@/features/draft').then((m) => ({ default: m.DraftPage }))) },
  { path: '/play', label: 'Play it out', Page: lazy(() => import('@/features/play').then((m) => ({ default: m.PlayPage }))) },
  { path: '/previews', label: 'Previews', Page: lazy(() => import('@/features/previews').then((m) => ({ default: m.PreviewsPage }))) },
  { path: '/film-room', label: 'Film Room', Page: lazy(() => import('@/features/film-room').then((m) => ({ default: m.FilmRoomPage }))) },
  { path: '/players', label: 'Players', Page: lazy(() => import('@/features/players').then((m) => ({ default: m.PlayersPage }))) },
  { path: '/blueprint', label: 'Blueprint', Page: lazy(() => import('@/features/blueprint').then((m) => ({ default: m.BlueprintPage }))) },
  { path: '/props', label: 'Prop ideas', Page: lazy(() => import('@/features/props').then((m) => ({ default: m.PropsPage }))) },
  { path: '/style-lab', label: 'Style lab', Page: lazy(() => import('@/features/style-lab').then((m) => ({ default: m.StyleLabPage }))) },
]
