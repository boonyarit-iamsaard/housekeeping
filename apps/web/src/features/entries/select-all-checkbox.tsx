export interface SelectAllCheckboxProps {
  checked: boolean;
  indeterminate: boolean;
  disabled: boolean;
  onChange: () => void;
}

export function SelectAllCheckbox({
  checked,
  indeterminate,
  disabled,
  onChange,
}: Readonly<SelectAllCheckboxProps>) {
  return (
    <input
      ref={(input) => {
        if (input !== null) {
          input.indeterminate = indeterminate;
        }
      }}
      type="checkbox"
      aria-label="Select all loaded entries"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="size-4"
    />
  );
}
