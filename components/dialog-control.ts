import {
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

/** Opens and closes a dialog, also from outside it, such as from a menu. */
export type DialogControl = {
  open: boolean;
  /** Must stay the same function between renders. */
  setOpen: Dispatch<SetStateAction<boolean>>;
  /** What to focus after closing; by default the dialog's own trigger. */
  finalFocus?: RefObject<HTMLElement | null>;
};

export function useDialogControl(
  finalFocus?: RefObject<HTMLElement | null>
): DialogControl {
  const [open, setOpen] = useState(false);
  return { open, setOpen, finalFocus };
}
