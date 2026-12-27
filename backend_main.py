"""
Backend FastAPI - Clinica Aleph (P2 - No-asistencias)
Expone indicadores de inasistencia (no-show) desde la base SQLite limpia
generada en H2_analisis.ipynb, en modo solo lectura.
"""
pip install numpy pandas matplotlib
from pathlib import Path
import sqlite3
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Clinica Aleph API - P2 No-Asistencias",
    description="API de solo lectura sobre clinica_aleph.sqlite para analizar citas perdidas segun anticipacion, prevision y comuna.",
    version="1.0.0",
)

# Habilitar CORS para que el frontend en React pueda consumir la API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent
RUTAS_CANDIDATAS = [
    BASE_DIR / "datos" / "clinica_aleph.sqlite",
    BASE_DIR / "clinica_aleph.sqlite",
]


def _resolver_db() -> Path:
    for ruta in RUTAS_CANDIDATAS:
        if ruta.exists():
            return ruta
    raise HTTPException(
        status_code=503,
        detail="Base de datos clinica_aleph.sqlite no encontrada.",
    )


def _consultar(sql: str, params: Optional[dict] = None) -> list[dict]:
    """Abre SQLite en modo solo lectura y retorna filas como diccionarios."""
    db_path = _resolver_db()
    uri = f"file:{db_path.resolve()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    conn.row_factory = sqlite3.Row
    try:
        cur = conn.execute(sql, params or {})
        return [dict(fila) for fila in cur.fetchall()]
    except sqlite3.OperationalError as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Error al consultar la base de datos: {exc}",
        ) from exc
    finally:
        conn.close()


def _construir_filtros(
    desde: Optional[str] = None,
    hasta: Optional[str] = None,
    comuna: Optional[str] = None,
    prevision: Optional[str] = None,
) -> tuple[str, dict]:
    condiciones = ["1=1"]
    params: dict[str, str] = {}
    if desde:
        condiciones.append("a.fecha_atencion >= :desde")
        params["desde"] = desde
    if hasta:
        condiciones.append("a.fecha_atencion < :hasta")
        params["hasta"] = hasta
    if comuna:
        condiciones.append("p.comuna = :comuna")
        params["comuna"] = comuna
    if prevision:
        condiciones.append("a.prevision = :prevision")
        params["prevision"] = prevision
    return " AND ".join(condiciones), params


@app.get("/api/salud")
def salud():
    """Verifica disponibilidad de la base de datos y conteo de dimensiones."""
    pac = _consultar("SELECT COUNT(*) AS total_pacientes FROM pacientes;")
    age = _consultar("SELECT COUNT(*) AS total_profesionales FROM agenda;")
    return {
        "estado": "ok",
        "total_pacientes": pac[0]["total_pacientes"],
        "total_profesionales": age[0]["total_profesionales"],
    }


@app.get("/api/filtros")
def obtener_filtros():
    """Devuelve las opciones disponibles de comuna y prevision para poblar selectores en React."""
    comunas = _consultar("SELECT DISTINCT comuna FROM pacientes ORDER BY comuna;")
    previsiones = _consultar("SELECT DISTINCT prevision FROM atenciones ORDER BY prevision;")
    return {
        "comunas": [r["comuna"] for r in comunas],
        "previsiones": [r["prevision"] for r in previsiones],
    }


@app.get("/api/kpis")
def kpis(
    desde: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    hasta: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    comuna: Optional[str] = None,
    prevision: Optional[str] = None,
):
    """KPIs principales de citas perdidas (no-show) segun filtros aplicados."""
    where_sql, params = _construir_filtros(desde, hasta, comuna, prevision)
    sql = f"""
        SELECT
            COUNT(*) AS total_citas,
            COALESCE(SUM(a.es_noshow), 0) AS total_noshow,
            ROUND(COALESCE(AVG(a.es_noshow), 0) * 100.0, 2) AS tasa_noshow_pct,
            ROUND(COALESCE(AVG(a.anticipacion_dias), 0), 1) AS anticipacion_promedio_dias
        FROM atenciones AS a
        INNER JOIN pacientes AS p ON a.id_paciente = p.id_paciente
        WHERE {where_sql};
    """
    return _consultar(sql, params)[0]


@app.get("/api/noshow-anticipacion")
def noshow_por_anticipacion(
    desde: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    hasta: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    comuna: Optional[str] = None,
    prevision: Optional[str] = None,
):
    """Tasa de no-show agrupada por tramos de dias entre reserva y atencion."""
    where_sql, params = _construir_filtros(desde, hasta, comuna, prevision)
    sql = f"""
        SELECT
            CASE
                WHEN a.anticipacion_dias <= 3 THEN '0-3 dias'
                WHEN a.anticipacion_dias <= 14 THEN '4-14 dias'
                ELSE '15+ dias'
            END AS tramo_anticipacion,
            CASE
                WHEN a.anticipacion_dias <= 3 THEN 1
                WHEN a.anticipacion_dias <= 14 THEN 2
                ELSE 3
            END AS orden_tramo,
            COUNT(*) AS total_citas,
            SUM(a.es_noshow) AS total_noshow,
            ROUND(AVG(a.es_noshow) * 100.0, 2) AS tasa_noshow_pct
        FROM atenciones AS a
        INNER JOIN pacientes AS p ON a.id_paciente = p.id_paciente
        WHERE {where_sql}
        GROUP BY tramo_anticipacion, orden_tramo
        ORDER BY orden_tramo;
    """
    return _consultar(sql, params)


@app.get("/api/noshow-prevision")
def noshow_por_prevision(
    desde: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    hasta: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    comuna: Optional[str] = None,
):
    """Comparativa de citas y tasa de no-show por prevision."""
    where_sql, params = _construir_filtros(desde, hasta, comuna, None)
    sql = f"""
        SELECT
            a.prevision,
            COUNT(*) AS total_citas,
            SUM(a.es_noshow) AS total_noshow,
            ROUND(AVG(a.es_noshow) * 100.0, 2) AS tasa_noshow_pct
        FROM atenciones AS a
        INNER JOIN pacientes AS p ON a.id_paciente = p.id_paciente
        WHERE {where_sql}
        GROUP BY a.prevision
        ORDER BY tasa_noshow_pct DESC;
    """
    return _consultar(sql, params)


@app.get("/api/noshow-comuna")
def noshow_por_comuna(
    desde: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    hasta: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    prevision: Optional[str] = None,
):
    """Comparativa territorial de citas y no-show por comuna."""
    where_sql, params = _construir_filtros(desde, hasta, None, prevision)
    sql = f"""
        SELECT
            p.comuna,
            COUNT(*) AS total_citas,
            SUM(a.es_noshow) AS total_noshow,
            ROUND(AVG(a.es_noshow) * 100.0, 2) AS tasa_noshow_pct
        FROM atenciones AS a
        INNER JOIN pacientes AS p ON a.id_paciente = p.id_paciente
        WHERE {where_sql}
        GROUP BY p.comuna
        ORDER BY tasa_noshow_pct DESC;
    """
    return _consultar(sql, params)
