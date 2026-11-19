import { boolAttr, jsonAttr, listAttr, numberAttr, numberListAttr } from '../src'

describe('boolAttr', () => {
  it.each([
    ['', true],
    ['true', true],
    ['TRUE', true],
    ['1', true],
    ['yes', true],
    ['on', true],
    ['hide-header', true],
    ['false', false],
    ['0', false],
    ['no', false],
    ['off', false],
    [true, true],
    [false, false],
    [1, true],
    [0, false],
  ])('%j → %j', (input, expected) => {
    expect(boolAttr(input)).toBe(expected)
  })

  it('returns the default when absent or pending', () => {
    expect(boolAttr(undefined)).toBe(false)
    expect(boolAttr(null, true)).toBe(true)
    expect(boolAttr('{{opts.hide}}', true)).toBe(true)
  })
})

describe('numberAttr', () => {
  it('parses numbers and numeric strings', () => {
    expect(numberAttr('30', 0)).toBe(30)
    expect(numberAttr(' 2.5 ', 0)).toBe(2.5)
    expect(numberAttr(7, 0)).toBe(7)
  })

  it('falls back to the default', () => {
    expect(numberAttr('abc', 5)).toBe(5)
    expect(numberAttr('', 5)).toBe(5)
    expect(numberAttr(Number.NaN, 5)).toBe(5)
    expect(numberAttr('{{n}}', 5)).toBe(5)
    expect(numberAttr(undefined)).toBeUndefined()
  })
})

describe('listAttr / numberListAttr', () => {
  it('splits comma lists', () => {
    expect(listAttr('a, b,,c ')).toEqual(['a', 'b', 'c'])
    expect(listAttr('a|b', { separator: '|' })).toEqual(['a', 'b'])
    expect(numberListAttr('30,60')).toEqual([30, 60])
    expect(numberListAttr('30,x,60')).toEqual([30, 60])
  })

  it('passes arrays through and handles empty / pending values', () => {
    expect(listAttr(['x', 1])).toEqual(['x', '1'])
    expect(numberListAttr([15, '45'])).toEqual([15, 45])
    expect(listAttr(undefined)).toEqual([])
    expect(listAttr('{{durations}}')).toEqual([])
  })
})

describe('jsonAttr', () => {
  it('parses JSON strings (attribute fallback)', () => {
    expect(jsonAttr('[{"id":1}]', [])).toEqual([{ id: 1 }])
    expect(jsonAttr('{"a":true}', {})).toEqual({ a: true })
  })

  it('passes objects set as DOM properties through', () => {
    const places = [{ id: 1 }]
    expect(jsonAttr(places, [])).toBe(places)
  })

  it('never throws and returns the default for invalid / empty / pending values', () => {
    expect(jsonAttr('{oops', ['d'])).toEqual(['d'])
    expect(jsonAttr('', null)).toBeNull()
    expect(jsonAttr('{{places}}', [])).toEqual([])
    expect(jsonAttr(undefined, 1)).toBe(1)
  })
})
