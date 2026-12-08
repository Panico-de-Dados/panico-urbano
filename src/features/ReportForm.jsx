import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Camera,
  Trash2,
  MapPin,
  Check,
  ClipboardCheck,
  Info,
  ChevronLeft,
} from "lucide-react";
import { useApp } from "../App";
import { repository, DEMO } from "../data/repository";
import { categories, validateReport, validatePhoto, isInSelectedCity, outsideCityMessage, selectedCity } from "../domain";
import { PageHeading, ErrorMessage, Loading } from "../components/Common";
import UrbanMap from "../components/Map";
import { Capacitor } from "@capacitor/core";
import { Camera as DeviceCamera, CameraResultType, CameraSource } from "@capacitor/camera";
import { readNativeDraft, writeNativeDraft, removeNativeDraft } from "../mobile/storage";
import { reverseAddress } from "../data/address";
const KEY = "pu-draft-v1";
const MAX_SOURCE_PHOTO_MB = 10;
function initial() {
  if (!Capacitor.isNativePlatform()) {
    try {
      const old = JSON.parse(localStorage.getItem(KEY));
      if (old) return old;
    } catch {}
  }
  return {
    id: crypto.randomUUID(),
    category: "",
    title: "",
    description: "",
    neighborhood: "",
    point: null,
    photo: null,
    anonymous: false,
  };
}
export default function ReportForm() {
  const [draft, setDraft] = useState(initial),
    [draftReady, setDraftReady] = useState(() => !Capacitor.isNativePlatform()),
    [step, setStep] = useState(1),
    [errors, setErrors] = useState({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [photoBusy, setPhotoBusy] = useState(false),
    [success, setSuccess] = useState(null),
    [addressLookup, setAddressLookup] = useState(null);
  const lock = useRef(false),
    { user, refresh } = useApp(),
    navigate = useNavigate();
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    readNativeDraft().then((saved) => {
      if (active && saved) setDraft(saved);
    }).catch(() => {
      if (active) setError("Não foi possível recuperar o rascunho neste dispositivo.");
    }).finally(() => {
      if (active) setDraftReady(true);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!draftReady || success) return;
    const onError = () => setError("Não foi possível salvar o rascunho. Mantenha a tela aberta até o envio.");
    if (Capacitor.isNativePlatform()) {
      void writeNativeDraft(draft).catch(onError);
    } else {
      try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { onError(); }
    }
  }, [draft, draftReady, success]);
  const matchedLookup = addressLookup?.point === draft.point ? addressLookup : null;
  const suggestedAddress = matchedLookup?.address || "";
  const outsideCity = draft.point && !isInSelectedCity(draft.point);
  const pointReference = draft.point && !outsideCity
    ? `${selectedCity.name}, ${selectedCity.state} (${draft.point.map((value) => value.toFixed(5)).join(", ")})`
    : "";
  const pointText = draft.point && (
    outsideCity ? outsideCityMessage
      : suggestedAddress || (matchedLookup
        ? `${pointReference}. Rua indisponível. Você pode usar o ponto como referência.`
        : `${pointReference}. Buscando a rua…`)
  );

  useEffect(() => {
    if (!draft.point || !isInSelectedCity(draft.point)) return;
    const point = draft.point;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      let address = "";
      try {
        address = await reverseAddress(point, controller.signal);
      } catch {
        // A referência manual continua disponível se a consulta falhar.
      }
      if (!controller.signal.aborted) setAddressLookup({ point, address });
    }, 450);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [draft.point]);

  function change(key, value) {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: null }));
  }
  async function photo(file) {
    if (!file || photoBusy) return;
    const issue = validatePhoto(file, MAX_SOURCE_PHOTO_MB);
    if (issue) {
      setErrors((x) => ({ ...x, photo: issue }));
      return;
    }
    setPhotoBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * ratio);
      canvas.height = Math.round(bitmap.height * ratio);
      canvas
        .getContext("2d")
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const jpeg = canvas.toDataURL("image/jpeg", 0.82);
      const encoded = jpeg.slice(jpeg.indexOf(",") + 1);
      const size = atob(encoded).length;
      const storageIssue = validatePhoto({ type: "image/jpeg", size });
      if (storageIssue) {
        setErrors((current) => ({ ...current, photo: storageIssue }));
        return;
      }
      change("photo", jpeg);
    } catch {
      setErrors((x) => ({
        ...x,
        photo: "Não foi possível abrir a imagem. Escolha uma foto válida.",
      }));
    } finally {
      setPhotoBusy(false);
    }
  }
  async function capturePhoto() {
    try {
      const image = await DeviceCamera.getPhoto({
        source: CameraSource.Camera,
        resultType: CameraResultType.Uri,
        quality: 85,
        width: 1600,
        height: 1600,
      });
      if (!image.webPath) throw Error("Foto indisponível.");
      const response = await fetch(image.webPath);
      if (!response.ok) throw Error("Foto indisponível.");
      const blob = await response.blob();
      await photo(new File([blob], "camera.jpg", { type: "image/jpeg" }));
    } catch (failure) {
      if (/cancel/i.test(String(failure?.message))) return;
      setErrors((current) => ({ ...current, photo: "Não foi possível tirar a foto. Verifique a câmera ou escolha uma imagem." }));
    }
  }
  function review(e) {
    e.preventDefault();
    const candidate = draft.neighborhood.trim() || !suggestedAddress
      ? draft
      : { ...draft, neighborhood: suggestedAddress };
    const result = validateReport(candidate);
    setErrors(result);
    if (Object.keys(result).length) {
      setError("Revise os campos indicados antes de continuar.");
      return;
    }
    setError("");
    setDraft(candidate);
    setStep(2);
    window.scrollTo(0, 0);
  }
  async function submit() {
    if (lock.current) return;
    if (!user) {
      navigate("/conta?retorno=/registrar");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await repository.submit(draft, user);
      setSuccess(result);
      try {
        if (Capacitor.isNativePlatform()) await removeNativeDraft();
        else localStorage.removeItem(KEY);
      } catch { /* O envio já foi confirmado. */ }
      refresh();
    } catch (e) {
      setError(e.message || "Não foi possível enviar. Tente novamente.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!draftReady) return <Loading />;
  if (success)
    return (
      <div className="page success-page">
        <div className="success-check">
          <Check size={38} />
        </div>
        <span className="eyebrow">SUA PARTICIPAÇÃO FAZ A DIFERENÇA</span>
        <h1>Ocorrência registrada!</h1>
        <p>{success.moderation === "Publicada"
          ? "Seu relato já aparece no mapa como Não verificado."
          : "Seu relato foi recebido e aguarda a triagem da equipe."}</p>
        <div className="protocol-box">
          <span>SEU PROTOCOLO</span>
          <strong>{success.protocol}</strong>
        </div>
        <Link className="btn primary" to={"/ocorrencias/" + success.id}>
          Acompanhar ocorrência
        </Link>
        <Link className="text-link" to="/">
          Voltar ao início
        </Link>
      </div>
    );
  return (
    <div className="page register-page">
      <PageHeading
        eyebrow="UM RELATO. UM PRIMEIRO PASSO."
        title="Registrar ocorrência"
        text={"Informe o problema encontrado em " + selectedCity.name + ", " + selectedCity.state + "."}
      />
      <div className="stepper">
        <span className={step === 1 ? "active" : "complete"}>
          <b>{step > 1 ? <Check size={15} /> : 1}</b>Informações e local
        </span>
        <i />
        <span className={step === 2 ? "active" : ""}>
          <b>2</b>Revisão e envio
        </span>
      </div>
      <ErrorMessage error={error} />
      {step === 1 ? (
        <form className="report-entry" onSubmit={review} noValidate>
          <div className="form-layout">
            <section className="panel">
              <h2>
                <Camera size={20} />O que aconteceu?
              </h2>
              <label
                className="upload-zone"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  void photo(event.dataTransfer.files[0]);
                }}
              >
                {draft.photo ? (
                  <img src={draft.photo} alt="Prévia da foto escolhida" />
                ) : (
                  <>
                    <Camera size={32} />
                    <strong>
                      {photoBusy
                        ? "Preparando imagem…"
                        : "Arraste uma foto ou clique para selecionar"}
                    </strong>
                    <span>JPG, PNG ou WebP · até {MAX_SOURCE_PHOTO_MB} MB</span>
                  </>
                )}
                <input
                  aria-label="Foto do problema"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={photoBusy}
                  onChange={(event) => {
                    void photo(event.target.files[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              <div className="camera-action">
                {Capacitor.isNativePlatform() ? (
                  <button type="button" className="btn secondary" disabled={photoBusy} onClick={capturePhoto}>
                    <Camera size={18} /> Tirar foto
                  </button>
                ) : (
                  <label className="btn secondary browser-camera">
                    <Camera size={18} /> Tirar foto
                    <input type="file" accept="image/*" capture="environment" aria-label="Tirar foto"
                      disabled={photoBusy} onChange={(event) => {
                        void photo(event.target.files[0]);
                        event.target.value = "";
                      }} />
                  </label>
                )}
              </div>
              {draft.photo && (
                <button
                  type="button"
                  className="text-link remove-photo"
                  onClick={() => change("photo", null)}
                >
                  <Trash2 size={15} />
                  Remover foto
                </button>
              )}
              {errors.photo && (
                <p className="field-error" role="alert">
                  {errors.photo}
                </p>
              )}
              <label>
                Categoria <span>*</span>
                <select
                  aria-invalid={!!errors.category}
                  value={draft.category}
                  onChange={(e) => change("category", e.target.value)}
                >
                  <option value="">Selecione o tipo de problema</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                {errors.category && (
                  <small className="field-error">{errors.category}</small>
                )}
              </label>
              <label>
                {draft.category === "Outros" ? "Qual é o problema?" : "Título"} <span>*</span>
                <input
                  placeholder={draft.category === "Outros" ? "Ex.: Galho obstruindo a calçada" : "Ex.: Buraco na Rua da Penha"}
                  maxLength={120}
                  value={draft.title}
                  aria-invalid={!!errors.title}
                  onChange={(e) => change("title", e.target.value)}
                />
                {errors.title && (
                  <small className="field-error">{errors.title}</small>
                )}
              </label>
              <label>
                Descrição <span>*</span>
                <textarea
                  rows={4}
                  placeholder="Descreva o problema e como ele afeta o local…"
                  maxLength={3000}
                  value={draft.description}
                  aria-invalid={!!errors.description}
                  onChange={(e) => change("description", e.target.value)}
                />
                {errors.description && (
                  <small className="field-error">{errors.description}</small>
                )}
              </label>
              <label>
                Endereço, bairro ou ponto de referência <span>*</span>
                <input
                  maxLength={160}
                  placeholder={suggestedAddress || "Ex.: Rua da Penha, Sorocaba, SP"}
                  value={draft.neighborhood}
                  aria-invalid={!!errors.neighborhood}
                  onChange={(e) => change("neighborhood", e.target.value)}
                />
                {errors.neighborhood && (
                  <small className="field-error">{errors.neighborhood}</small>
                )}
              </label>
              {suggestedAddress && suggestedAddress !== draft.neighborhood && (
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() => change("neighborhood", suggestedAddress)}
                >
                  Usar sugestão
                </button>
              )}
              <label className="account-check">
                <input type="checkbox" checked={Boolean(draft.anonymous)}
                  onChange={(event) => change("anonymous", event.target.checked)} />
                <span>Publicar sem mostrar meu nome</span>
              </label>
              <p className="privacy-hint">A equipe administrativa ainda poderá identificar sua conta.</p>
            </section>
            <section className="panel location-panel">
              <h2>
                <MapPin size={20} />
                Onde está o problema?
              </h2>
              <p>
                Marque o local exato. O GPS ajuda a encontrar você, mas é o pino
                vermelho que indica o problema.
              </p>
              <UrbanMap
                point={draft.point}
                onPoint={(p) => change("point", p)}
                pointText={pointText}
                height={375}
              />
              {pointReference && !suggestedAddress && pointReference !== draft.neighborhood && (
                <button
                  type="button"
                  className="btn secondary small"
                  onClick={() => change("neighborhood", pointReference)}
                >
                  Usar ponto como referência
                </button>
              )}
              {errors.point && (
                <p className="field-error" role="alert">
                  {errors.point}
                </p>
              )}
              <div className="info-box">
                <Info size={19} />
                <p>
                  Não precisa estar no local. Você pode mover o mapa e ajustar o
                  pino manualmente.
                </p>
              </div>
              <p className="privacy-hint">
                Evite incluir rostos, placas e dados pessoais. Relatos com foto aparecem no mapa após o envio.
              </p>
              <div className="location-action">
                <button
                  className="btn primary"
                  disabled={photoBusy}
                  type="submit"
                >
                  <ClipboardCheck size={19} />
                  Revisar ocorrência
                </button>
              </div>
            </section>
          </div>
          <div className="form-actions">
            <span>* Campos obrigatórios · Rascunho salvo neste navegador</span>
          </div>
        </form>
      ) : (
        <div>
          <div className="form-layout">
            <section className="panel review">
              <h2>Confira seu relato</h2>
              {draft.photo && (
                <img
                  className="review-photo"
                  src={draft.photo}
                  alt="Foto do problema para revisão"
                />
              )}
              <span className="category">{draft.category}</span>
              <h3>{draft.title}</h3>
              <p className="description">{draft.description}</p>
              <p>{draft.anonymous ? "Publicado como anônimo" : "Publicado com o nome da sua conta"}</p>
              <p>
                <MapPin size={16} />
                {draft.neighborhood}
              </p>
            </section>
            <section className="panel">
              <h2>Local confirmado</h2>
              <UrbanMap point={draft.point} height={330} />
              <p data-testid="review-address">
                {suggestedAddress || draft.neighborhood}
              </p>
              <div className="info-box">
                <Info size={18} />
                <p>
                  {draft.photo
                    ? "A ocorrência aparecerá no mapa como Não verificado. A equipe poderá revisar o relato."
                    : "A ocorrência aguardará a triagem da equipe antes de aparecer no mapa."}
                </p>
              </div>
            </section>
          </div>
          <div className="form-actions">
            <button
              disabled={busy}
              className="btn secondary"
              onClick={() => setStep(1)}
            >
              <ChevronLeft size={17} />
              Voltar para editar
            </button>
            <button className="btn primary" disabled={busy} aria-busy={busy} onClick={submit}>
              {busy
                ? "Enviando…"
                : user
                  ? "Confirmar e enviar"
                  : "Entrar para enviar"}
            </button>
          </div>
          {DEMO && (
            <details className="demo-test">
              <summary>Ferramenta de teste da demonstração</summary>
              <button
                className="btn secondary small"
                onClick={() => {
                  sessionStorage.setItem("pu-fail-once", "true");
                  setError(
                    "O próximo envio simular? uma falha. Depois, tente novamente.",
                  );
                }}
              >
                Simular falha no próximo envio
              </button>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
