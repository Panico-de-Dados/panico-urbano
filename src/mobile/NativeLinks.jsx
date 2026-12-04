import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { supabase } from "../data/repository";

export default function NativeLinks() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !supabase) return;
    let active = true;
    let handled;
    async function handle({ url }) {
      if (!active || handled === url || !url.startsWith("br.senai.panicourbano://auth/conta?")) return;
      handled = url;
      const query = new URL(url).searchParams;
      const code = query.get("code");
      if (!code) {
        navigate("/conta?modo=google&error=oauth", { replace: true });
        return;
      }
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!active) return;
      if (!error && query.get("modo") === "senha") {
        navigate("/conta?modo=senha", { replace: true });
        return;
      }
      const back = query.get("retorno");
      navigate(error ? "/conta?modo=google&error=oauth" :
        "/conta?modo=google&retorno=" + encodeURIComponent(back || "/"), { replace: true });
    }
    const listener = App.addListener("appUrlOpen", handle);
    void App.getLaunchUrl().then((event) => event && handle(event));
    return () => { active = false; void listener.then((item) => item.remove()); };
  }, [navigate]);
  return null;
}
