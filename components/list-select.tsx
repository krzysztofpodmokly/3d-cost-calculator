import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** A required choice from a fixed list, given as display names by value. */
export function ListSelect({
  inputProps,
  name,
  items,
  defaultValue,
  placeholder,
}: {
  /** From the surrounding `FormField`. */
  inputProps: { id: string };
  name: string;
  items: Record<string, string>;
  defaultValue?: string;
  placeholder: string;
}) {
  return (
    <Select
      name={name}
      items={items}
      defaultValue={defaultValue ?? null}
      required
    >
      <SelectTrigger {...inputProps} className="w-full text-base md:text-sm">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {Object.entries(items).map(([value, itemName]) => (
          <SelectItem key={value} value={value}>
            {itemName}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
