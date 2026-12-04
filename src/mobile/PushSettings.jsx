import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { Bell } from "lucide-react";
import { supabase } from "../data/repository";
import { getDevicePosition } from "./location";
import { nativeSettings } from "./storage";

const storageKey = "pu-push-device";
export const supportsMobilePush = Capacitor.getPlatform() === "android" &&
  import.meta.env.VITE_MOBILE_PUSH_ENABLED === "true" && Boolean(supabase);

async function deviceId() {
  let id = await nativeSettings.getItem(storageKey);
  if (!id) {
    id = crypto.randomUUID();
    await nativeSettings.setItem(storageKey, id);
  }
  return id;
}

export async function clearPushDevice() {
  if (!supportsMobilePush) return;
  const id = await nativeSettings.getItem(storageKey);
  if (!id) return;
  const { error } = await supabase.from("mobile_push_devices").delete().eq("id", id);
  if (error) throw error;
  await nativeSettings.removeItem(storageKey);
}

async function registrationToken() {
  let onToken, onError, timer;
  try {
    const result = new Promise((resolve, reject) => {
      onToken = (event) => resolve(event.value);
      onError = () => reject(Error("Não foi possível registrar o dispositivo para receber avisos."));
      timer = setTimeout(onError, 12000);
    });
    void result.catch(() => {});
    const listeners = await Promise.all([
      PushNotifications.addListener("registration", onToken),
      PushNotifications.addListener("registrationError", onError),
    ]);
    try {
      await PushNotifications.register();
      return await result;
    } finally {
      await Promise.all(listeners.map((item) => item.remove()));
    }
  } finally {
    clearTimeout(timer);
  }
}

export function PushListener() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!supportsMobilePush) return;
    const listener = PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      const id = notification.data?.reportId;
      if (typeof id === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
        navigate("/ocorrencias/" + id);
      }
    });
    return () => { void listener.then((item) => item.remove()); };
  }, [navigate]);
  return null;
}

export default function PushSettings({ user }) {
  const [radius, setRadius] = useState(3);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let active = true;
    async function loadSettings() {
      const id = await nativeSettings.getItem(storageKey);
      if (!id || !active) return;
      const { data, error } = await supabase.from("mobile_push_devices").select("radius_km").eq("id", id).maybeSingle();
      if (error) throw error;
      if (active && data) {
        setEnabled(true);
        setRadius(data.radius_km);
      }
    }
    void loadSettings().catch(() => {
      if (active) setStatus("Não foi possível consultar sua preferência de avisos.");
    });
    return () => { active = false; };
  }, [user.id]);

  async function enable() {
    setBusy(true);
    setStatus("");
    try {
      let permission = await PushNotifications.checkPermissions();
      if (permission.receive === "prompt" || permission.receive === "prompt-with-rationale") {
        permission = await PushNotifications.requestPermissions();
      }
      if (permission.receive !== "granted") throw Error("Permita notificações nos ajustes do Android.");
      const { coords } = await getDevicePosition();
      const token = await registrationToken();
      const { error } = await supabase.from("mobile_push_devices").upsert({
        id: await deviceId(), user_id: user.id, token,
        latitude: coords.latitude, longitude: coords.longitude, radius_km: radius,
      });
      if (error) throw Error("Não foi possível salvar sua área de avisos.");
      setEnabled(true);
      setStatus("Avisos ativados.");
    } catch (error) {
      setStatus(error.message || "Não foi possível ativar os avisos.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      await clearPushDevice();
      setEnabled(false);
      setStatus("Avisos desativados.");
    } catch {
      setStatus("Não foi possível desativar os avisos. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page">
      <Link to="/minhas">Voltar às minhas ocorrências</Link>
      <h1><Bell size={22} /> Avisos perto de mim</h1>
      <p>Receba avisos de mudanças de status em ocorrências públicas ao redor do local que você escolher agora.</p>
      <div className="panel push-settings">
        <label>Raio dos avisos
          <select disabled={busy} value={radius} onChange={(event) => setRadius(Number(event.target.value))}>
            {[1, 3, 5, 10].map((value) => <option key={value} value={value}>{value} km</option>)}
          </select>
        </label>
        <button type="button" className="btn primary" onClick={enable} disabled={busy}>
          {enabled ? "Atualizar com minha localização" : "Ativar com minha localização"}
        </button>
        {enabled && <button type="button" className="btn secondary" onClick={disable} disabled={busy}>Desativar avisos</button>}
        <p role="status">{busy ? "Aguarde…" : status}</p>
      </div>
    </section>
  );
}
