import { NAV_EVENT } from '../lib/router';
import { pathFor, routeFromLocation } from '../lib/paths';

/** Opens a route in tests, written the old way (`#/explore?q=x`): moves the address bar to its real address. */
export function setRoute(hash: string): void {
  history.replaceState(null, '', pathFor(hash.replace(/^#/, '') || '/', 'en'));
  window.dispatchEvent(new Event(NAV_EVENT));
}

/** The route on screen, the old way: `#/welcome`. */
export const currentRoute = (): string => `#${routeFromLocation(window.location)}`;
