export type Lang = 'de' | 'en'
const DE = ['', ' Tsd.', ' Mio.', ' Mrd.', ' Bio.']
const EN = ['', 'K', 'M', 'B', 'T']
/** 1234567 → "1,23 Mio." / "1.23M"; beyond trillions aa, ab, ac … */
export function fmt(n: number, lang: Lang): string {
  if (!Number.isFinite(n)) return '∞'
  if (n < 0) return '-' + fmt(-n, lang)
  if (n < 1000) return local(n < 10 && n % 1 > 0.05 ? n.toFixed(1) : String(Math.floor(n)), lang)
  let e = Math.floor(Math.log10(n) / 3 + 1e-9)
  let m = n / 1000 ** e
  if (m >= 999.5) { m /= 1000; e++ }
  const unit = (lang === 'de' ? DE : EN)[e] ?? (lang === 'de' ? ' ' : '') + String.fromCharCode(97 + Math.floor((e - 5) / 26) % 26, 97 + ((e - 5) % 26))
  return local(m.toFixed(m < 10 ? 2 : m < 100 ? 1 : 0), lang) + unit
}
const local = (s: string, lang: Lang) => (lang === 'de' ? s.replace('.', ',') : s)
export function dur(sec: number, lang: Lang): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60)
  if (h) return `${h} ${lang === 'de' ? 'Std.' : 'h'} ${m} Min.`.replace('Min.', lang === 'de' ? 'Min.' : 'min')
  return m ? `${m} ${lang === 'de' ? 'Min.' : 'min'}` : `${Math.floor(sec)} s`
}
