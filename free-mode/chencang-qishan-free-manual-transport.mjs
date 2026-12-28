import {createOwnedManualTransport} from './owned-manual-transport.mjs?v=0.73.281';
const families = Object.freeze(['KONGMING-POST-CHENCANG-STATE/1\n','KONGMING-HIGH-POST-CHENCANG-STATE/1\n']);

// Keep the original route-specific entry point and exact admitted families.
export function createChencangQishanManualTransport(options) {
  return createOwnedManualTransport(families,options);
}
