import { auth } from "./auth";
import { common } from "./common";
import { organs, stage } from "./organs";
import { patient } from "./patient";
import { site } from "./site";
import { workspace } from "./workspace";

export const dictionary = { common, auth, workspace, patient, organs, stage, ...site };
export type Dictionary = typeof dictionary;
