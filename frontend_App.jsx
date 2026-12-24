/**
 * Tablero React - Clinica Aleph (P2: No-asistencias)
 * Consume la API FastAPI mediante src/api.js y permite filtrar por periodo,
 * comuna y prevision.
 *
 * Guardar en: frontend/src/App.jsx
 */

import { useEffect, useState } from "react";
import {
  obtenerFiltros,
  obtenerKpis,
  obtenerNoshowAnticipacion,
  obtenerNoshowComuna,
  obtenerNoshowPrevision,
  obtenerSalud,
} from "./api";

const FILTROS_INICIALES = {
  desde: "",
  hasta: "",
  comuna: "",
  prevision: "",
};

const estilos = {
  contenedor: {
    fontFamily: "system-ui, -apple-system, sans-serif",
    maxWidth: "1120px",
    margin: "0 auto",
    padding: "24px",
    color: "#1e293b",
    backgroundColor: "#f8fafc",
    minHeight: "100vh",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "20px",
  },
  badgeOk: {
    backgroundColor: "#dcfce7",
    color: "#166534",
    padding: "6px 12px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: 600,
  },
  badgeError: {
    backgroundColor: "#fee2e2",
    color: "#991b1b",
    padding: "12px 16px",
    borderRadius: "8px",
    marginBottom: "16px",
    border: "1px solid #fecaca",
  },
  panelFiltros: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px",
    backgroundColor: "#ffffff",
    padding: "16px",
    borderRadius: "10px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
    marginBottom: "20px",
    alignItems: "end",
  },
  label: {
    display: "block",
    fontSize: "12px",
    fontWeight: 600,
    color: "#475569",
    marginBottom: "4px",
  },
  input: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: "6px",
    border: "1px solid #cbd5e1",
    fontSize: "14px",
    boxSizing: "border-box",
  },
  botonSecundario: {
    padding: "9px 14px",
    borderRadius: "6px",
    border: "1px solid #cbd5e1",
    backgroundColor: "#f1f5f9",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "14px",
  },
  gridKpis: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "14px",
    marginBottom: "22px",
  },
  tarjeta: {
    backgroundColor: "#ffffff",
    padding: "16px",
    borderRadius: "10px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
  },
  kpiValor: {
    fontSize: "28px",
    fontWeight: 700,
    margin: "6px 0 0 0",
    color: "#0f172a",
  },
  gridGraficos: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
    gap: "16px",
  },
  barraFondo: {
    width: "100%",
    height: "10px",
    backgroundColor: "#e2e8f0",
    borderRadius: "999px",
    overflow: "hidden",
    marginTop: "4px",
  },
};

function BarraTasa({ etiqueta, porcentaje, citas, noshow, color = "#2563eb" }) {
  const ancho = Math.min(Math.max(Number(porcentaje) || 0, 0), 100);
  return (
    <div style={{ marginBottom: "12px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "13px",
          fontWeight: 600,
        }}
      >
        <span>{etiqueta}</span>
        <span>
          {porcentaje}% ({noshow} / {citas})
        </span>
      </div>
      <div style={estilos.barraFondo}>
        <div
          style={{
            width: `${ancho}%`,
            height: "100%",
            backgroundColor: color,
            transition: "width 0.3s ease",
          }}
        />
      </div>
    </div>
  );
}

export default function App() {
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [opciones, setOpciones] = useState({ comunas: [], previsiones: [] });
  const [salud, setSalud] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [porAnticipacion, setPorAnticipacion] = useState([]);
  const [porPrevision, setPorPrevision] = useState([]);
  const [porComuna, setPorComuna] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Cargar estado de salud y opciones de filtros al iniciar
  useEffect(() => {
    Promise.all([obtenerSalud(), obtenerFiltros()])
      .then(([resSalud, resFiltros]) => {
        setSalud(resSalud);
        setOpciones(resFiltros);
      })
      .catch((err) => {
        setError(err.message);
      });
  }, []);

  // Recargar indicadores cada vez que cambia un filtro
  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError("");

    Promise.all([
      obtenerKpis(filtros),
      obtenerNoshowAnticipacion(filtros),
      obtenerNoshowPrevision(filtros),
      obtenerNoshowComuna(filtros),
    ])
      .then(([resKpis, resAnt, resPrev, resCom]) => {
        if (!activo) return;
        setKpis(resKpis);
        setPorAnticipacion(resAnt);
        setPorPrevision(resPrev);
        setPorComuna(resCom);
      })
      .catch((err) => {
        if (!activo) return;
        setError(err.message);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [filtros]);

  const actualizarFiltro = (campo, valor) => {
    setFiltros((prev) => ({ ...prev, [campo]: valor }));
  };

  return (
    <div style={estilos.contenedor}>
      <header style={estilos.header}>
        <div>
          <h1 style={{ margin: 0, fontSize: "24px" }}>
            Clínica Aleph — Análisis de No-Asistencias (P2)
          </h1>
          <p style={{ margin: "4px 0 0 0", color: "#475569", fontSize: "14px" }}>
            Citas perdidas según anticipación de reserva, previsión y comuna
          </p>
        </div>
        {salud && (
          <span style={estilos.badgeOk}>
            API Conectada · {salud.total_pacientes} pacientes
          </span>
        )}
      </header>

      {error && (
        <div style={estilos.badgeError} role="alert">
          <strong>Problema de conexión o datos:</strong> {error}
        </div>
      )}

      {/* Barra de filtros */}
      <section style={estilos.panelFiltros}>
        <div>
          <label style={estilos.label} htmlFor="desde">
            Desde (fecha atención)
          </label>
          <input
            id="desde"
            type="date"
            style={estilos.input}
            value={filtros.desde}
            onChange={(e) => actualizarFiltro("desde", e.target.value)}
          />
        </div>

        <div>
          <label style={estilos.label} htmlFor="hasta">
            Hasta (exclusivo)
          </label>
          <input
            id="hasta"
            type="date"
            style={estilos.input}
            value={filtros.hasta}
            onChange={(e) => actualizarFiltro("hasta", e.target.value)}
          />
        </div>

        <div>
          <label style={estilos.label} htmlFor="comuna">
            Comuna
          </label>
          <select
            id="comuna"
            style={estilos.input}
            value={filtros.comuna}
            onChange={(e) => actualizarFiltro("comuna", e.target.value)}
          >
            <option value="">Todas las comunas</option>
            {opciones.comunas.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label style={estilos.label} htmlFor="prevision">
            Previsión
          </label>
          <select
            id="prevision"
            style={estilos.input}
            value={filtros.prevision}
            onChange={(e) => actualizarFiltro("prevision", e.target.value)}
          >
            <option value="">Todas las previsiones</option>
            {opciones.previsiones.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          style={estilos.botonSecundario}
          onClick={() => setFiltros(FILTROS_INICIALES)}
        >
          Limpiar filtros
        </button>
      </section>

      {/* Tarjetas KPI */}
      <section style={estilos.gridKpis}>
        <div style={estilos.tarjeta}>
          <span style={estilos.label}>Total de citas</span>
          <p style={estilos.kpiValor}>
            {cargando ? "..." : kpis?.total_citas ?? 0}
          </p>
        </div>

        <div style={estilos.tarjeta}>
          <span style={estilos.label}>Citas perdidas (No-show)</span>
          <p style={{ ...estilos.kpiValor, color: "#dc2626" }}>
            {cargando ? "..." : kpis?.total_noshow ?? 0}
          </p>
        </div>

        <div style={estilos.tarjeta}>
          <span style={estilos.label}>Tasa global de No-show</span>
          <p style={{ ...estilos.kpiValor, color: "#d97706" }}>
            {cargando ? "..." : `${kpis?.tasa_noshow_pct ?? 0}%`}
          </p>
        </div>

        <div style={estilos.tarjeta}>
          <span style={estilos.label}>Anticipación promedio</span>
          <p style={estilos.kpiValor}>
            {cargando ? "..." : `${kpis?.anticipacion_promedio_dias ?? 0} días`}
          </p>
        </div>
      </section>

      {/* Desgloses por dimension */}
      <section style={estilos.gridGraficos}>
        <div style={estilos.tarjeta}>
          <h2 style={{ marginTop: 0, fontSize: "16px" }}>
            No-show por días de anticipación
          </h2>
          {porAnticipacion.length === 0 && !cargando ? (
            <p style={{ color: "#64748b", fontSize: "14px" }}>Sin datos.</p>
          ) : (
            porAnticipacion.map((item) => (
              <BarraTasa
                key={item.tramo_anticipacion}
                etiqueta={item.tramo_anticipacion}
                porcentaje={item.tasa_noshow_pct}
                citas={item.total_citas}
                noshow={item.total_noshow}
                color="#2563eb"
              />
            ))
          )}
        </div>

        <div style={estilos.tarjeta}>
          <h2 style={{ marginTop: 0, fontSize: "16px" }}>
            No-show por previsión
          </h2>
          {porPrevision.length === 0 && !cargando ? (
            <p style={{ color: "#64748b", fontSize: "14px" }}>Sin datos.</p>
          ) : (
            porPrevision.map((item) => (
              <BarraTasa
                key={item.prevision}
                etiqueta={item.prevision}
                porcentaje={item.tasa_noshow_pct}
                citas={item.total_citas}
                noshow={item.total_noshow}
                color="#ea580c"
              />
            ))
          )}
        </div>

        <div style={estilos.tarjeta}>
          <h2 style={{ marginTop: 0, fontSize: "16px" }}>
            No-show por comuna
          </h2>
          {porComuna.length === 0 && !cargando ? (
            <p style={{ color: "#64748b", fontSize: "14px" }}>Sin datos.</p>
          ) : (
            porComuna.map((item) => (
              <BarraTasa
                key={item.comuna}
                etiqueta={item.comuna}
                porcentaje={item.tasa_noshow_pct}
                citas={item.total_citas}
                noshow={item.total_noshow}
                color="#16a34a"
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
