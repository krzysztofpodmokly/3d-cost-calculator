import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** A choice from a fixed list, given as display names by value. */
export function ListSelect({
  inputProps,
  name,
  items,
  defaultValue,
  onValueChange,
  placeholder,
  optional = false,
}: {
  /** From the surrounding `FormField`. */
  inputProps: { id: string };
  name: string;
  items: Record<string, string>;
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
  placeholder: string;
  /** Lets the user take the choice back, by choosing the placeholder. */
  optional?: boolean;
}) {
  return (
    <Select
      name={name}
      items={items}
      defaultValue={defaultValue ?? null}
      onValueChange={onValueChange}
      required={!optional}
    >
      <SelectTrigger {...inputProps} className="w-full text-base md:text-sm">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {optional && <SelectItem value={null}>{placeholder}</SelectItem>}
        {Object.entries(items).map(([value, itemName]) => (
          <SelectItem key={value} value={value}>
            {itemName}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
