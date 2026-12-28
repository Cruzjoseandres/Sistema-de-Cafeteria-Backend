import { proxyApiRequest } from '../../utils/apiProxy.js';

export function onRequest(context) {
  return proxyApiRequest(context);
}
