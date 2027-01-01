/** Freely licensed photos in public/photos/, cropped and resized only. Every one shows its credit. */
export interface Photo {
  /** The uniform in the photo, so it drops out if the player moves */
  team: string
  by: string
  license: string
  licenseUrl: string
  /** The photo's own page */
  source: string
}

export const photos: Record<string, Photo> = {
  '00-0033873': { // Patrick Mahomes, October 17, 2021
    team: 'KC', by: 'All-Pro Reels',
    license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Chiefs_190_(51615696893)_(cropped).jpg',
  },
  '00-0039910': { // Jayden Daniels, August 18, 2025
    team: 'WAS', by: 'Joe Glorioso / All-Pro Reels',
    license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Jayden_Daniels_2025.jpg',
  },
  '00-0036355': { // Justin Herbert, October 5, 2025
    team: 'LAC', by: 'Joe Glorioso / All-Pro Reels',
    license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Justin_Herbert_with_Chargers_2025.jpg',
  },
  '00-0036971': { // Trevor Lawrence, September 11, 2022
    team: 'JAX', by: 'Joe Glorioso / All-Pro Reels',
    license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Trevor_Lawrence_SEP2022_(cropped).jpg',
  },
}
