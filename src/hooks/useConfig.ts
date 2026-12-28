import { getConfigSchema, defaultConfig } from "../schemas/config";
import { useValidLocalStorage } from "./useValidLocalStorage";

export const useConfig = () =>
    useValidLocalStorage({
        key: "config",
        schema: getConfigSchema(0),
        defaultValue: defaultConfig,
    });
