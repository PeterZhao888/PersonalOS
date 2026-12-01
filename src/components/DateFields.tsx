import { Field } from './RecordEditor'
import type { Dated, DatePrecision } from '../lib/personal'

export const emptyDate: Dated = { datePrecision: 'unknown', dateStart: null, dateEnd: null }

export function dateLabel({ dateStart, dateEnd }: Dated) {
  return dateStart ? [dateStart, dateEnd].filter(Boolean).join(' 至 ') : '日期未知'
}

const formats = {
  day: { type: 'date', hint: 'YYYY-MM-DD', pattern: '[0-9]{4}-[0-9]{2}-[0-9]{2}', length: 10 },
  month: { type: 'month', hint: 'YYYY-MM', pattern: '[0-9]{4}-[0-9]{2}', length: 7 },
  year: { type: 'text', hint: 'YYYY', pattern: '[0-9]{4}', length: 4 },
}

export function DateFields({ dates, update }: { dates: Dated; update: (dates: Dated) => void }) {
  const { datePrecision, dateStart, dateEnd } = dates
  const format = datePrecision === 'unknown' ? null : formats[datePrecision]
  return <>
    <Field label="日期精度"><select value={datePrecision} onChange={(event) => {
      const precision = event.target.value as DatePrecision
      const nextLength = precision === 'unknown' ? 0 : formats[precision].length
      const keep = (value: string | null) => value && nextLength && value.length >= nextLength ? value.slice(0, nextLength) : null
      update({ datePrecision: precision, dateStart: keep(dateStart), dateEnd: keep(dateEnd) })
    }}>
      <option value="unknown">未知日期</option><option value="year">年</option><option value="month">年和月</option><option value="day">完整日期</option>
    </select></Field>
    {format && <>
      <Field label="开始时间">
        <input type={format.type} placeholder={format.hint} inputMode={format.type === 'text' ? 'numeric' : undefined}
          pattern={format.pattern} maxLength={format.length} min={format.type === 'date' ? '0001-01-01' : undefined}
          value={dateStart ?? ''} onChange={(event) => update({ ...dates, dateStart: event.target.value || null })} required />
      </Field>
      <Field label="结束时间（可选）">
        <input type={format.type} placeholder={format.hint} inputMode={format.type === 'text' ? 'numeric' : undefined}
          pattern={format.pattern} maxLength={format.length} min={format.type === 'text' ? undefined : dateStart ?? undefined}
          value={dateEnd ?? ''} onChange={(event) => update({ ...dates, dateEnd: event.target.value || null })} />
      </Field>
    </>}
  </>
}
