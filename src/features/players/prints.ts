// NFL Top 100, 2026 player vote published September 3.
// The team identifies the uniform in our print, not the player's team at voting time.
export const source = 'https://www.sharpfootballanalysis.com/analysis/nfl-top-100-list/'

const prints: Record<string, { team: string; rank: number }> = {
  '00-0034857': { team: 'BUF', rank: 2 }, // Josh Allen
  '00-0026498': { team: 'LA', rank: 4 }, // Matthew Stafford
  '00-0038543': { team: 'SEA', rank: 5 }, // Jaxon Smith-Njigba
  '00-0033280': { team: 'SF', rank: 6 }, // Christian McCaffrey
  '00-0039139': { team: 'DET', rank: 9 }, // Jahmyr Gibbs
  '00-0039851': { team: 'NE', rank: 11 }, // Drake Maye
  '00-0036900': { team: 'CIN', rank: 16 }, // Ja'Marr Chase
  '00-0033873': { team: 'KC', rank: 18 }, // Patrick Mahomes
  '00-0036322': { team: 'MIN', rank: 19 }, // Justin Jefferson
  '00-0037248': { team: 'BUF', rank: 20 }, // James Cook
  '00-0034869': { team: 'SEA', rank: 21 }, // Sam Darnold
  '00-0037244': { team: 'CAR', rank: 27 }, // Devin Lloyd
  '00-0033106': { team: 'DET', rank: 33 }, // Jared Goff
  '00-0033886': { team: 'PIT', rank: 41 }, // T.J. Watt
  '00-0036442': { team: 'CIN', rank: 44 }, // Joe Burrow
  '00-0035642': { team: 'JAX', rank: 48 }, // Josh Hines-Allen
  '00-0039918': { team: 'CHI', rank: 51 }, // Caleb Williams
  '00-0034815': { team: 'SF', rank: 54 }, // Fred Warner
  '00-0039732': { team: 'DEN', rank: 59 }, // Bo Nix
  '00-0036971': { team: 'JAX', rank: 62 }, // Trevor Lawrence
  '00-0036388': { team: 'GB', rank: 70 }, // Xavier McKinney
  '00-0036264': { team: 'GB', rank: 72 }, // Jordan Love
  '00-0035248': { team: 'DEN', rank: 73 }, // Zach Allen
  '00-0035643': { team: 'CHI', rank: 83 }, // Jeffery Simmons
  '00-0037834': { team: 'SF', rank: 85 }, // Brock Purdy
  '00-0039150': { team: 'CAR', rank: 98 }, // Bryce Young
}

export function printRank(id: string, team: string) {
  const print = prints[id]
  return print?.team === team ? print.rank : undefined
}
