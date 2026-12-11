import { createContext } from 'react';

/**
 * Room to leave at the bottom of a page so its end can scroll above the
 * floating tab bar. The tab layout provides it; screens elsewhere (pushed
 * above the tabs, where no bar is shown) get 0.
 */
export const TabBarSpace = createContext(0);
