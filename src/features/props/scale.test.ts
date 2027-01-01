import { expect, it } from 'vitest'
import { percent, scaleMax } from './scale'

it('rounds the scale up past every value', () => {
  expect(scaleMax([131, 117])).toBe(140)
  expect(scaleMax([327])).toBe(350)
  expect(scaleMax([5, 7])).toBe(8)
  expect(scaleMax([])).toBe(2)
})

it('keeps marks on the strip, including negative yardage', () => {
  expect(percent(-3, 100)).toBe(0)
  expect(percent(50, 200)).toBe(25)
  expect(percent(300, 200)).toBe(100)
})
