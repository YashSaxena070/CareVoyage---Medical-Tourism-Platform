import type { Dictionary } from "../en";
import { auth } from "./auth";
import { common } from "./common";
import { patient } from "./patient";
import { site } from "./site";
import { workspace } from "./workspace";

export const dictionary: Dictionary = { common, auth, workspace, patient, ...site };
