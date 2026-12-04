import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";

export const isNative = Capacitor.isNativePlatform();
export const nativeSettings = {
  async getItem(key) {
    return (await Preferences.get({ key })).value;
  },
  setItem(key, value) {
    return Preferences.set({ key, value });
  },
  removeItem(key) {
    return Preferences.remove({ key });
  },
};

const draftFile = { path: "pu-draft-v1.json", directory: Directory.Data };
let draftWrites = Promise.resolve();

function queueDraft(operation) {
  const write = draftWrites.then(operation);
  draftWrites = write.catch(() => {});
  return write;
}

export async function readNativeDraft() {
  await draftWrites;
  try {
    const { data } = await Filesystem.readFile({ ...draftFile, encoding: Encoding.UTF8 });
    return JSON.parse(data);
  } catch (error) {
    if (error.code === "OS-PLUG-FILE-0008" || /does not exist|not found/i.test(error.message)) return null;
    throw error;
  }
}

export function writeNativeDraft(draft) {
  return queueDraft(() => Filesystem.writeFile({
    ...draftFile, encoding: Encoding.UTF8, data: JSON.stringify(draft),
  }));
}

export function removeNativeDraft() {
  return queueDraft(() => Filesystem.deleteFile(draftFile));
}
