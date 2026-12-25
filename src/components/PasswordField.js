import React, { useState } from "react";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";

/**
 * Password box with an eye button to show / hide what is typed - so people can check the password
 * (and see when the browser has filled in a different saved one). Takes the same props as TextField.
 */
const PasswordField = ({ InputProps, ...props }) => {
  const [show, setShow] = useState(false);
  return (
    <TextField
      {...props}
      type={show ? "text" : "password"}
      InputProps={{
        ...InputProps,
        endAdornment: (
          <>
            {InputProps?.endAdornment}
            <InputAdornment position="end">
              <IconButton aria-label={show ? "Hide password" : "Show password"} title={show ? "Hide password" : "Show password"}
                onClick={() => setShow((x) => !x)} onMouseDown={(e) => e.preventDefault()} edge="end">
                {show ? <VisibilityOff /> : <Visibility />}
              </IconButton>
            </InputAdornment>
          </>
        ),
      }}
    />
  );
};

export default PasswordField;
