import { useEffect, useState } from "react";
import { Autocomplete, TextField } from "@mui/material";
import { useGetProducts } from "../../api/product.api";
import { useGetShops, useSearchShops } from "../../api/shop.api";
import { fieldSx } from "./helpers";

function useDebounced(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function Picker({ label, placeholder, options, value, onChange, input, onInput, multiple, ...rest }) {
  return (
    <Autocomplete
      size="small"
      multiple={multiple}
      options={options}
      value={value}
      onChange={(_, next) => onChange(next)}
      inputValue={input}
      onInputChange={(_, next) => onInput(next)}
      getOptionLabel={(option) => option.name}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      filterOptions={(all) => all} // the server already filtered them
      filterSelectedOptions={multiple}
      renderOption={({ key, ...props }, option) => (
        <li key={option.id ?? key} {...props}>
          {option.name}
          {option.location ? ` · ${option.location}` : ""}
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder={multiple && value.length ? "" : placeholder}
          slotProps={{
            ...params.slotProps,
            htmlInput: { ...params.slotProps.htmlInput, "aria-label": label },
          }}
        />
      )}
      sx={fieldSx}
      {...rest}
    />
  );
}

// Values are { id, name } objects (or an array of them when `multiple`)
export function ProductPicker(props) {
  const [input, setInput] = useState("");
  const query = useDebounced(input.trim());
  const search = useGetProducts(query);
  const options = query
    ? (search.data?.results ?? []).map((r) => ({ id: r.id, name: r.label }))
    : [];

  return (
    <Picker
      label="Product"
      options={options}
      input={input}
      onInput={setInput}
      loading={search.isFetching}
      noOptionsText={query ? "No products found" : "Type to search products"}
      {...props}
    />
  );
}

export function ShopPicker(props) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  // After a pick the box holds the shop's name; that should list every shop again
  const typed = input.trim();
  const picked = !props.multiple && typed === props.value?.name;
  const query = useDebounced(picked ? "" : typed);
  const all = useGetShops({ enabled: open && !query });
  const search = useSearchShops(query);
  const source = query ? search : all;

  return (
    <Picker
      label="Shop"
      options={source.data ?? []}
      input={input}
      onInput={setInput}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      loading={source.isFetching}
      noOptionsText="No shops found"
      {...props}
    />
  );
}
