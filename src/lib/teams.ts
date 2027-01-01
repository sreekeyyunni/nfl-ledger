/** The 32 teams, keyed by nflverse abbreviation (the Rams are LA, Washington is WAS). */
export type Conference = 'AFC' | 'NFC'
export type DivisionName = 'East' | 'North' | 'South' | 'West'

export interface Team {
  abbr: string
  city: string
  name: string
  conf: Conference
  div: DivisionName
  color: string
  color2: string
}

const row = (
  abbr: string, city: string, name: string, conf: Conference, div: DivisionName, color: string, color2: string,
): Team => ({ abbr, city, name, conf, div, color, color2 })

const list: Team[] = [
  row('BUF', 'Buffalo', 'Bills', 'AFC', 'East', '#00338D', '#C60C30'),
  row('MIA', 'Miami', 'Dolphins', 'AFC', 'East', '#00757C', '#FC4C02'),
  row('NE', 'New England', 'Patriots', 'AFC', 'East', '#002244', '#C60C30'),
  row('NYJ', 'New York', 'Jets', 'AFC', 'East', '#115740', '#A7B5AC'),
  row('BAL', 'Baltimore', 'Ravens', 'AFC', 'North', '#241773', '#9E7C0C'),
  row('CIN', 'Cincinnati', 'Bengals', 'AFC', 'North', '#FB4F14', '#000000'),
  row('CLE', 'Cleveland', 'Browns', 'AFC', 'North', '#4A2409', '#FF3C00'),
  row('PIT', 'Pittsburgh', 'Steelers', 'AFC', 'North', '#101820', '#FFB612'),
  row('HOU', 'Houston', 'Texans', 'AFC', 'South', '#03202F', '#A71930'),
  row('IND', 'Indianapolis', 'Colts', 'AFC', 'South', '#002C5F', '#A5ACAF'),
  row('JAX', 'Jacksonville', 'Jaguars', 'AFC', 'South', '#006778', '#D7A22A'),
  row('TEN', 'Tennessee', 'Titans', 'AFC', 'South', '#0C2340', '#4B92DB'),
  row('DEN', 'Denver', 'Broncos', 'AFC', 'West', '#FB4F14', '#002244'),
  row('KC', 'Kansas City', 'Chiefs', 'AFC', 'West', '#C8102E', '#FFB612'),
  row('LAC', 'Los Angeles', 'Chargers', 'AFC', 'West', '#0073B8', '#FFC20E'),
  row('LV', 'Las Vegas', 'Raiders', 'AFC', 'West', '#000000', '#A5ACAF'),
  row('DAL', 'Dallas', 'Cowboys', 'NFC', 'East', '#002A5C', '#B0B7BC'),
  row('NYG', 'New York', 'Giants', 'NFC', 'East', '#0B2265', '#A71930'),
  row('PHI', 'Philadelphia', 'Eagles', 'NFC', 'East', '#004C54', '#A5ACAF'),
  row('WAS', 'Washington', 'Commanders', 'NFC', 'East', '#5A1414', '#FFB612'),
  row('CHI', 'Chicago', 'Bears', 'NFC', 'North', '#0B162A', '#C83803'),
  row('DET', 'Detroit', 'Lions', 'NFC', 'North', '#0070AE', '#B0B7BC'),
  row('GB', 'Green Bay', 'Packers', 'NFC', 'North', '#203731', '#FFB612'),
  row('MIN', 'Minnesota', 'Vikings', 'NFC', 'North', '#4F2683', '#FFC62F'),
  row('ATL', 'Atlanta', 'Falcons', 'NFC', 'South', '#A71930', '#000000'),
  row('CAR', 'Carolina', 'Panthers', 'NFC', 'South', '#0077B0', '#101820'),
  row('NO', 'New Orleans', 'Saints', 'NFC', 'South', '#D3BC8D', '#101820'),
  row('TB', 'Tampa Bay', 'Buccaneers', 'NFC', 'South', '#A71930', '#FF7900'),
  row('ARI', 'Arizona', 'Cardinals', 'NFC', 'West', '#97233F', '#FFB612'),
  row('LA', 'Los Angeles', 'Rams', 'NFC', 'West', '#003594', '#FFA300'),
  row('SEA', 'Seattle', 'Seahawks', 'NFC', 'West', '#002244', '#69BE28'),
  row('SF', 'San Francisco', '49ers', 'NFC', 'West', '#AA0000', '#B3995D'),
]

export const TEAMS: Readonly<Record<string, Team>> = Object.fromEntries(list.map((t) => [t.abbr, t]))
export const TEAM_LIST: readonly Team[] = list

export function getTeam(abbr: string): Team {
  const team = TEAMS[abbr]
  if (!team) throw new Error(`Unknown team abbreviation: ${abbr}`)
  return team
}

/** How bright a color looks, from 0 (black) to 1 (white), by the WCAG formula. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Black or white, whichever reads better on the team's color. */
export function textOn(hex: string): string {
  return luminance(hex) > 0.18 ? '#000000' : '#ffffff'
}
