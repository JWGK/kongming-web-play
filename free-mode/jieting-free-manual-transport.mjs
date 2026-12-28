import {createOwnedManualTransport} from './owned-manual-transport.mjs?v=0.73.281';
const families = Object.freeze(['JIETING-OWNED/']);

// Keep the original route-specific entry point and exact admitted families.
export function createJietingManualTransport(options) {
  return createOwnedManualTransport(families,options);
}
