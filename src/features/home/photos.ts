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
  '00-0036971': { // Trevor Lawrence, September 11, 2022
    team: 'JAX', by: 'Joe Glorioso / All-Pro Reels',
    license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Trevor_Lawrence_SEP2022_(cropped).jpg',
  },
}
