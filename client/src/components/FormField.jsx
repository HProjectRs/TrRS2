export default function FormField({
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  options,
  placeholder,
  required = false,
  disabled = false,
  rows = 3,
}) {
  const baseClass =
    'input-field mt-1' + (error ? ' border-red-500 focus:ring-red-500 focus:border-red-500' : '')

  return (
    <div className="mb-4">
      {label && (
        <label htmlFor={name} className="block text-sm font-medium text-gray-700 mb-1">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}

      {type === 'select' ? (
        <select
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          className={baseClass + ' select-field'}
          disabled={disabled}
          required={required}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          className={baseClass}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          rows={rows}
        />
      ) : (
        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          className={baseClass + (type === 'number' || type === 'tel' ? ' ltr-input' : ' rtl-input')}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
        />
      )}

      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  )
}
