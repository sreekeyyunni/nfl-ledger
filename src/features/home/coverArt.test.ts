import { expect, test } from 'vitest'
import { coverArt } from './coverArt'

const thuney = { id: '00-0032391', name: 'Joe Thuney' }
const caleb = { id: '00-0039918', name: 'Caleb Williams' }

test('the first player with a picture is shown', () => {
  expect(coverArt('CHI', [thuney, caleb])?.name).toBe('Caleb Williams')
})

test('no picture in this uniform means the city print', () => {
  expect(coverArt('WAS', [caleb])).toBeUndefined()
  expect(coverArt('CHI', undefined)).toBeUndefined()
})
