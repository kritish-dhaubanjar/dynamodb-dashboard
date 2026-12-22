import { setFetchMethod, enable as enableDarkReader, disable as disableDarkReader } from "darkreader";

const DARK_READER_STORAGE_KEY = "darkreader";
const DARK_READER_OPTIONS = {
  brightness: 90,
  contrast: 90,
};

const themeListeners = new Set<(isDark: boolean) => void>();

export const isDarkReaderEnabled = () => localStorage.getItem(DARK_READER_STORAGE_KEY) === "true";

export const onThemeChange = (listener: (isDark: boolean) => void) => {
  themeListeners.add(listener);

  return () => {
    themeListeners.delete(listener);
  };
};

export const setDarkReader = (value: boolean) => {
  if (value) {
    enableDarkReader(DARK_READER_OPTIONS);

    localStorage.setItem(DARK_READER_STORAGE_KEY, value.toString());
  } else {
    disableDarkReader();

    localStorage.removeItem(DARK_READER_STORAGE_KEY);
  }

  themeListeners.forEach((listener) => listener(value));
};

export const initDarkReader = () => {
  setFetchMethod(window.fetch);

  if (isDarkReaderEnabled()) {
    enableDarkReader(DARK_READER_OPTIONS);
  }

  document.documentElement.classList.remove("darkreader-pending");
};
