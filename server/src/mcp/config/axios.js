import { isIPv6 } from "net";
import axios from "axios";

import config from "../../constants/config";

const LOOPBACK = { "0.0.0.0": "127.0.0.1", "::": "::1" };

const instance = axios.create();

// The CLI options are applied after this module is loaded, so the base URL has to be built on each request.
instance.interceptors.request.use((request) => {
  const host = LOOPBACK[config.app.host] ?? config.app.host;
  const hostname = isIPv6(host) ? `[${host}]` : host;

  request.baseURL = `http://${hostname}:${config.app.port}/${config.app.prefix}/api`;

  return request;
});

export default instance;
