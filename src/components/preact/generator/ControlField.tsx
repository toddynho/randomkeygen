import type { ReactNode } from 'react'

export interface SelectOption {
  value: string | number
  label: string
}

export interface ControlFieldProps {
  label: string
  htmlFor?: string
  type?: 'select'
  value?: string | number
  onChange?: (value: string | number) => void
  options?: SelectOption[]
  children?: ReactNode
}

export function ControlField({
  label,
  htmlFor,
  type,
  value,
  onChange,
  options,
  children,
}: ControlFieldProps) {
  if (type === 'select' && options && onChange && value !== undefined) {
    return (
      <div>
        <label className="form-label" htmlFor={htmlFor}>{label}</label>
        <select
          id={htmlFor}
          value={value}
          onChange={(e) => onChange(e.currentTarget.value)}
          className="form-select"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    )
  }

  return (
    <div>
      <label className="form-label" htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  )
}
