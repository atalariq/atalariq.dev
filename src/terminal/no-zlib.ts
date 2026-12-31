// just-bash imports node:zlib for gzip. A browser has no such module.
const missing = () => {
  throw new Error("gzip is not available here");
};
export { missing as gunzipSync, missing as gzipSync };
export const constants = {};
export default { constants, gunzipSync: missing, gzipSync: missing };
