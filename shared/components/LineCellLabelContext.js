"use client";

import { createContext } from "react";

/** Column title of the document line cell an input sits in: its accessible name. */
export const LineCellLabelContext = createContext(/** @type {string | undefined} */ (undefined));
