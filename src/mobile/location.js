import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

export async function getDevicePosition() {
  const options = { enableHighAccuracy: true, timeout: 15000, maximumAge: 15000 };
  if (Capacitor.isNativePlatform()) {
    try {
      const permission = await Geolocation.checkPermissions();
      if (permission.coarseLocation === "granted" && permission.location !== "granted") {
        options.enableHighAccuracy = false;
      }
    } catch (error) {
      if (error.code !== "OS-PLUG-GLOC-0007") throw error;
    }
    // The native position call requests permission before checking location services.
    return Geolocation.getCurrentPosition(options);
  }
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, options),
  );
}
