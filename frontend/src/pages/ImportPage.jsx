import { useState, useRef, useEffect } from "react";
import { isOrganizer } from "../utils/roles";
import api from "../services/api";

const V = (name) => `var(${name})`;
const API_URL = import.meta.env.VITE_API_URL || "";
const DEFAULT_FEED_URL = "https://ics.teamup.com/feed/ksqvj6k9irbm6cadp6/0.ics";

export default function ImportPage({ user }) {
  const [files, setFiles] = useState([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);
  
  // TeamUp feed sync
  const [feedUrl, setFeedUrl] = useState("");
  const [feedResult, setFeedResult] = useState(null);
  const [feedLoading, setFeedLoading] = useState(false);
  
  const [syncStatus, setSyncStatus] = useState(null);

  const [imagesResult, setImagesResult] = useState(null);
  const [imagesLoading, setImagesLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("teamup_feed_url");
    if (saved) setFeedUrl(saved);
  }, []);

  const loadSyncStatus = async () => {
    try {
      const res = await api("/api/import/sync-status");
      if (res.ok) setSyncStatus(await res.json());
    } catch {
      // The status is informative only; the page works without it.
    }
  };

  useEffect(() => {
    if (isOrganizer(user)) loadSyncStatus();
  }, [user]);

  const handleFindImages = async () => {
    setImagesLoading(true);
    setImagesResult(null);
    try {
      const res = await api("/api/import/portugal-running-images", { method: "POST" });
      const data = await res.json();
      setImagesResult(res.ok ? data : { error: data.error || "Erro ao procurar imagens." });
    } catch {
      setImagesResult({ error: "Erro ao procurar imagens." });
    } finally {
      setImagesLoading(false);
    }
  };

  const handleFeedUrlSave = () => {
    if (feedUrl.trim()) {
      localStorage.setItem("teamup_feed_url", feedUrl.trim());
    } else {
      localStorage.removeItem("teamup_feed_url");
    }
  };

  const handleFeedImport = async (force = false) => {
    setFeedLoading(true);
    setFeedResult(null);
    try {
      const url = feedUrl.trim() || DEFAULT_FEED_URL;
      const res = await fetch(`${API_URL}/api/import/import-teamup`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ feedUrl: url, force }),
      });
      const data = await res.json();
      setFeedResult(data);
    } catch (err) {
      setFeedResult({ error: "Erro na importação: " + err.message });
    } finally {
      setFeedLoading(false);
      loadSyncStatus();
    }
  };

  if (!isOrganizer(user)) {
    return <div style={{ textAlign: "center", padding: 80, color: V("--text-secondary") }}>Acesso restrito a organizadores.</div>;
  }

  const addFiles = (fileList) => {
    const newFiles = Array.from(fileList).filter(f => f.name.endsWith(".ics") || f.name.endsWith(".ical"));
    setFiles(prev => {
      const existingNames = new Set(prev.map(f => f.name + f.size));
      return [...prev, ...newFiles.filter(f => !existingNames.has(f.name + f.size))];
    });
    setResult(null);
  };

  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
  };

  const handleImport = async () => {
    if (files.length === 0) return alert("Seleciona pelo menos um ficheiro .ics");
    setImporting(true);
    try {
      const formData = new FormData();
      files.forEach(f => formData.append("icsFiles", f));
      const res = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/import/import-ics`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: formData,
      });
      const data = await res.json();
      setResult(data);
      if (data.imported > 0) setFiles([]);
    } catch (err) {
      alert("Erro na importação: " + err.message);
    } finally {
      setImporting(false);
    }
  };

  const cardStyle = { background: V("--bg-card"), border: `1px solid ${V("--border-subtle")}`, borderRadius: 12, padding: isMobile ? 16 : 20, marginBottom: isMobile ? 12 : 32 };

  return (
    <div style={{ maxWidth: 672, margin: "0 auto" }}>
      <h1 style={{ fontSize: isMobile ? 22 : 24, fontWeight: 700, marginBottom: isMobile ? 12 : 24, color: V("--text-heading") }}>📥 Importar Eventos</h1>

      {/* TeamUp Feed */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: V("--text-heading") }}>🔄 Sincronização TeamUp</h2>

        <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: V("--text-secondary"), marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>URL do Feed ICS</label>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <input
            type="url"
            value={feedUrl}
            onChange={(e) => setFeedUrl(e.target.value)}
            placeholder={DEFAULT_FEED_URL}
            style={{ flex: 1, padding: "8px 12px", borderRadius: 8, border: `1px solid ${V("--border-input")}`, background: V("--bg-input"), color: V("--text-primary"), fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box", minWidth: 0 }}
          />
          <button
            onClick={handleFeedUrlSave}
            style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${V("--border-subtle")}`, background: V("--bg-card"), color: V("--text-primary"), cursor: "pointer", fontSize: 13, whiteSpace: "nowrap" }}
          >Guardar</button>
        </div>

        <button
          onClick={() => handleFeedImport(false)}
          disabled={feedLoading}
          style={{
            background: feedLoading ? V("--text-muted") : "linear-gradient(135deg, #667eea, #764ba2)",
            color: "#fff", padding: "10px 24px", fontSize: 14, fontWeight: 600, borderRadius: 8, border: "none", cursor: feedLoading ? "not-allowed" : "pointer", width: "100%",
          }}
        >
          {feedLoading ? "A sincronizar..." : "🔄 Importar do TeamUp agora"}
        </button>

        <button
          onClick={() => handleFeedImport(true)}
          disabled={feedLoading}
          style={{
            marginTop: 8,
            background: feedLoading ? V("--text-muted") : "#CC3333",
            color: "#fff", padding: "8px 16px", fontSize: 12, fontWeight: 500, borderRadius: 8, border: "none", cursor: feedLoading ? "not-allowed" : "pointer", width: "100%",
          }}
        >
          {feedLoading ? "A atualizar..." : "🔄 Forçar atualização (descrições)"}
        </button>

        {feedResult && (
          <div style={{ marginTop: 12, padding: 12, background: V("--bg-input"), borderRadius: 8, border: `1px solid ${V("--border-subtle")}` }}>
            {feedResult.error ? (
              <p style={{ margin: 0, color: "var(--c-danger)" }}>❌ {feedResult.error}</p>
            ) : (
              <>
                <p style={{ margin: "2px 0", color: V("--text-primary") }}><strong>Importados:</strong> {feedResult.imported} eventos</p>
                {feedResult.updated != null && feedResult.updated > 0 && <p style={{ margin: "2px 0", color: V("--text-primary") }}><strong>Atualizados:</strong> {feedResult.updated} eventos</p>}
                {feedResult.cancelled > 0 && <p style={{ margin: "2px 0", color: V("--text-primary") }}><strong>Cancelados (já não estão no TeamUp):</strong> {feedResult.cancelled} eventos</p>}
                {feedResult.skipped != null && <p style={{ margin: "2px 0", color: V("--text-secondary") }}><strong>Ignorados:</strong> {feedResult.skipped}</p>}
                {feedResult.total != null && <p style={{ margin: "2px 0", color: V("--text-secondary") }}><strong>Total no feed:</strong> {feedResult.total}</p>}
              </>
            )}
          </div>
        )}

        <SyncStatus status={syncStatus} />
      </div>

      <div style={cardStyle}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, color: V("--text-heading") }}>🖼️ Imagens do Portugal Running</h2>
        <p style={{ fontSize: 13, color: V("--text-secondary"), margin: "0 0 12px" }}>
          Procura em portugalrunning.com as próximas provas sem imagem. Só é usada a imagem quando o nome da prova coincide; também corre automaticamente depois de cada sincronização.
        </p>
        <button
          onClick={handleFindImages}
          disabled={imagesLoading}
          style={{
            background: imagesLoading ? V("--text-muted") : "#374151",
            color: "#fff", padding: "10px 24px", fontSize: 14, fontWeight: 600, borderRadius: 8, border: "none", cursor: imagesLoading ? "not-allowed" : "pointer", width: "100%",
          }}
        >
          {imagesLoading ? "A procurar..." : "🔎 Procurar imagens agora"}
        </button>
        {imagesResult && (
          <div style={{ marginTop: 12, padding: 12, background: V("--bg-input"), borderRadius: 8, border: `1px solid ${V("--border-subtle")}` }}>
            {imagesResult.error ? (
              <p style={{ margin: 0, color: "var(--c-danger)" }}>❌ {imagesResult.error}</p>
            ) : (
              <>
                <p style={{ margin: "2px 0", color: V("--text-primary") }}><strong>Provas verificadas:</strong> {imagesResult.checked}</p>
                <p style={{ margin: "2px 0", color: V("--text-primary") }}><strong>Imagens encontradas:</strong> {imagesResult.found}</p>
                {imagesResult.events?.map((e) => (
                  <p key={e.id} style={{ margin: "2px 0", fontSize: 13, color: V("--text-secondary"), overflowWrap: "anywhere" }}>
                    {e.title} → <a href={e.pageUrl} target="_blank" rel="noreferrer" style={{ color: "var(--c-accent)" }}>{e.pageUrl}</a>
                  </p>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      <div
        style={{
          border: `2px dashed ${dragOver ? "var(--c-accent)" : V("--border-subtle")}`,
          borderRadius: 12,
          padding: isMobile ? 20 : 32,
          textAlign: "center",
          background: dragOver ? V("--hover-bg") : V("--bg-card"),
          cursor: "pointer",
          marginBottom: isMobile ? 12 : 20,
        }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
      >
        {isMobile ? (
          // No telemóvel não há arrastar: um toque abre o seletor de ficheiros.
          <p style={{ fontSize: 16, margin: 0, color: V("--text-heading") }}>📄 Toca para escolher ficheiros .ics</p>
        ) : (
          <>
            <p style={{ fontSize: 18, margin: 0, color: V("--text-heading") }}>Arrasta ficheiros .ics aqui</p>
            <p style={{ color: V("--text-secondary"), margin: "8px 0 0" }}>ou clica para selecionar</p>
          </>
        )}
        <input ref={inputRef} type="file" multiple accept=".ics,.ical" style={{ display: "none" }} onChange={(e) => e.target.files && addFiles(e.target.files)} />
      </div>

      {files.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          {files.map((f, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: V("--bg-card"), borderRadius: 8, marginBottom: 6, border: `1px solid ${V("--border-subtle")}` }}>
              <span style={{ fontWeight: 600, color: V("--text-heading"), minWidth: 0, overflowWrap: "anywhere" }}>{f.name}</span>
              <button onClick={() => removeFile(i)} style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: 18, color: V("--text-secondary") }}>✕</button>
            </div>
          ))}
        </div>
      )}

      <button onClick={handleImport} disabled={importing || files.length === 0} style={{
        background: importing || files.length === 0 ? V("--text-muted") : "linear-gradient(135deg, #667eea, #764ba2)",
        color: "#fff", padding: "12px 28px", fontSize: 16, fontWeight: 600, borderRadius: 8, border: "none", cursor: importing || files.length === 0 ? "not-allowed" : "pointer", width: "100%",
      }}>
        {importing ? "A importar..." : `Importar ${files.length} ficheiro(s)`}
      </button>

      {result && (
        <div style={{ marginTop: isMobile ? 12 : 24, padding: 16, background: V("--bg-card"), borderRadius: 8, border: `1px solid ${V("--border-subtle")}` }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, color: V("--text-heading") }}>Resultado</h2>
          <p style={{ margin: "4px 0", color: V("--text-primary") }}><strong>Importados:</strong> {result.imported} / {result.total} eventos</p>
          {result.skipped != null && <p style={{ margin: "4px 0", color: V("--text-secondary") }}><strong>Ignorados (duplicados):</strong> {result.skipped}</p>}
          {result.errors && result.errors.length > 0 && <details><summary style={{ cursor: "pointer", color: "var(--c-danger)" }}>⚠️ {result.errors.length} erro(s)</summary><ul>{result.errors.slice(0, 10).map((e, i) => <li key={i} style={{ fontSize: 13 }}>{e}</li>)}</ul></details>}
        </div>
      )}
    </div>
  );
}

const formatDateTime = (iso) => new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" });
const SOURCE_LABEL = { auto: "automática", manual: "manual" };

function SyncStatus({ status }) {
  const line = { margin: "4px 0 0", fontSize: 12, color: V("--text-secondary") };
  if (!status) return null;
  const { autoSync, last, lastOk } = status;
  return (
    <div style={{ marginTop: 12 }}>
      {last ? (
        <p style={line}>
          <strong>Última sincronização:</strong> {formatDateTime(last.finishedAt)} ({SOURCE_LABEL[last.source] || last.source}) —{" "}
          {last.ok
            ? `${last.imported} importados, ${last.updated} atualizados, ${last.cancelled} cancelados`
            : <span style={{ color: "var(--c-danger)" }}>falhou: {last.error}</span>}
        </p>
      ) : (
        <p style={line}><strong>Última sincronização:</strong> ainda não há registo.</p>
      )}
      {last && !last.ok && (
        <p style={line}><strong>Última com sucesso:</strong> {lastOk ? formatDateTime(lastOk.finishedAt) : "nenhuma registada"}</p>
      )}
      <p style={{ ...line, color: V("--text-muted") }}>
        ℹ️ {autoSync
          ? "A sincronização automática corre no arranque do servidor e de hora a hora enquanto ele estiver ativo."
          : "A sincronização automática não está configurada no servidor (TEAMUP_ICS_FEED)."}
      </p>
    </div>
  );
}
