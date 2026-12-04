import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

export async function getDevicePosition() {
  const options = { enableHighAccuracy: true, timeout: 15000, maximumAge: 15000 };
  if (Capacitor.isNativePlatform()) {
    let permission = await Geolocation.checkPermissions();
    if (permission.location !== "granted" && permission.coarseLocation !== "granted") {
      permission = await Geolocation.requestPermissions();
    }
    if (permission.location !== "granted" && permission.coarseLocation !== "granted") {
      throw Error("Localização não autorizada.");
    }
    return Geolocation.getCurrentPosition(options);
  }
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));
}
