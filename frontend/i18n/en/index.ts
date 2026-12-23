import { auth } from "./auth";
import { common } from "./common";
import { patient } from "./patient";
import { site } from "./site";
import { workspace } from "./workspace";

export const dictionary = { common, auth, workspace, patient, ...site };
export type Dictionary = typeof dictionary;
