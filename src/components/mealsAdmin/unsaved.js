import { useEffect } from "react";

// One flag for the Meals admin: a screen with changes not saved yet sets it, and leaving asks first
// (closing / reloading the browser tab, the admin tabs, Product Master, sign out).
let dirty = false;
const MSG = "You have changes that are not saved yet.\n\nLeave this page without saving?";

/** true when it is fine to leave (nothing unsaved, or the user agreed to lose the changes) */
export const okToLeave = () => {
  if (!dirty) return true;
  if (!window.confirm(MSG)) return false;
  dirty = false;
  return true;
};

/** For links: onClick={guardClick} stops the navigation when the user wants to stay. */
export const guardClick = (e) => { if (!okToLeave()) e.preventDefault(); };

/** A screen calls this with whether it has unsaved changes. */
export const useUnsaved = (isDirty) => {
  useEffect(() => {
    dirty = !!isDirty;
    if (!isDirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); dirty = false; };
  }, [isDirty]);
};
