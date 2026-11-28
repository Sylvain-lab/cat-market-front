import CryptoJS from "crypto-js";

function cryptoPassword(password) {
  const hash = CryptoJS.SHA256(password);
  const hexHash = hash.toString(CryptoJS.enc.Hex);
  return hexHash
}

export { cryptoPassword };
