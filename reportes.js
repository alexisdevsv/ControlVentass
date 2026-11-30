
 // =============================================
 // CONTROLVENTAS - MODULO DE REPORTES
 // =============================================

const SUPABASE_URL = "https://vidozorxwaugmuetsebt.supabase.co";

const SUPABASE_KEY = "sb_publishable_usheuUsH03VjL64amFXx1g_Wl4Dj_ZM";

const NEGOCIO_ID = 1;

const clienteSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// =============================================
// ELEMENTOS HTML
// =============================================

const fechaInicioReporte = document.getElementById("fechaInicioReporte");
const fechaFinReporte = document.getElementById("fechaFinReporte");
const botonConsultarReporte = document.getElementById("botonConsultarReporte");
const mensajeReporte = document.getElementById("mensajeReporte");

const reporteIngresos = document.getElementById("reporteIngresos");
const reporteCostoVentas = document.getElementById("reporteCostoVentas");
const reporteGananciaBruta = document.getElementById("reporteGananciaBruta");
const reporteGastos = document.getElementById("reporteGastos");
const reporteResultadoNeto = document.getElementById("reporteResultadoNeto");
const reporteCompras = document.getElementById("reporteCompras");

const cantidadVentas = document.getElementById("cantidadVentas");
const cantidadCompras = document.getElementById("cantidadCompras");
const cantidadGastosReporte = document.getElementById("cantidadGastosReporte");

const mensajeResultado = document.getElementById("mensajeResultado");
const interpretacionReporte = document.getElementById("interpretacionReporte");

// =============================================
// VARIABLES
// =============================================

let moduloAutorizado = false;

// =============================================
// FUNCIONES GENERALES
// =============================================

function formatoDinero(valor) {
    return Number(valor || 0).toLocaleString("en-US", {
        style: "currency",
        currency: "USD"
    });
}

function mostrarMensaje(texto, error = false) {
    mensajeReporte.textContent = texto;
    mensajeReporte.style.color = error ? "#b91c1c" : "#13795b";
}

function obtenerFechaLocal() {
    const ahora = new Date();
    const ajuste = ahora.getTimezoneOffset() * 60000;

    return new Date(ahora.getTime() - ajuste)
        .toISOString()
        .slice(0, 10);
}

function obtenerInicioMes() {
    const fecha = new Date();
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");

    return `${anio}-${mes}-01`;
}

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[caracter]));
}

// =============================================
// VERIFICAR SESION Y AUTORIZACION
// =============================================

async function verificarSesion() {

    const { data, error } =
        await clienteSupabase.auth.getSession();

    if (error) throw error;

    const session = data.session;

    if (!session) {
        window.location.href = "index.html";
        return false;
    }

    const { data: miembro, error: errorMiembro } =
        await clienteSupabase
            .from("miembros")
            .select("rol")
            .eq("negocio_id", NEGOCIO_ID)
            .eq("user_id", session.user.id)
            .maybeSingle();

    if (errorMiembro) throw errorMiembro;

    if (!miembro || miembro.rol !== "administrador") {
        alert("No tienes autorización para consultar los reportes.");
        window.location.href = "index.html";
        return false;
    }

    return true;
}

// =============================================
// CONSULTAR VENTAS
// =============================================

async function consultarVentas(inicio, fin) {

    const { data, error } = await clienteSupabase
        .from("ventas")
        .select("id, fecha, total")
        .eq("negocio_id", NEGOCIO_ID)
        .gte("fecha", inicio)
        .lt("fecha", fin)
        .order("fecha", { ascending: true });

    if (error) throw error;

    return data || [];
}

// =============================================
// CONSULTAR DETALLE DE VENTAS
// =============================================

async function consultarDetallesVentas(ventas) {

    if (ventas.length === 0) return [];

    const idsVentas = ventas.map(venta => venta.id);

    const { data, error } = await clienteSupabase
        .from("detalle_ventas")
        .select(`
            venta_id,
            cantidad,
            costo_unitario
        `)
        .in("venta_id", idsVentas);

    if (error) throw error;

    return data || [];
}

// =============================================
// CONSULTAR COMPRAS
// =============================================

async function consultarCompras(inicio, fin) {

    const { data, error } = await clienteSupabase
        .from("compras")
        .select("id, fecha, total")
        .eq("negocio_id", NEGOCIO_ID)
        .gte("fecha", inicio)
        .lt("fecha", fin);

    if (error) throw error;

    return data || [];
}

// =============================================
// CONSULTAR GASTOS
// =============================================

async function consultarGastos(inicio, fin) {

    const { data, error } = await clienteSupabase
        .from("gastos")
        .select("id, fecha, concepto, categoria, monto")
        .eq("negocio_id", NEGOCIO_ID)
        .gte("fecha", inicio)
        .lt("fecha", fin);

    if (error) throw error;

    return data || [];
}

// =============================================
// CALCULAR COSTO DE VENTAS
// =============================================

function calcularCostoVentas(detalles) {

    return detalles.reduce((total, detalle) => {

        const cantidad = Number(detalle.cantidad || 0);
        const costo = Number(detalle.costo_unitario || 0);

        return total + (cantidad * costo);

    }, 0);
}

// =============================================
// MOSTRAR RESULTADOS
// =============================================

function mostrarResultados(datos) {

    const ingresos = datos.ventas.reduce(
        (total, venta) => total + Number(venta.total || 0),
        0
    );

    const costoVentas = calcularCostoVentas(datos.detalles);

    const gananciaBruta = ingresos - costoVentas;

    const totalGastos = datos.gastos.reduce(
        (total, gasto) => total + Number(gasto.monto || 0),
        0
    );

    const totalCompras = datos.compras.reduce(
        (total, compra) => total + Number(compra.total || 0),
        0
    );

    const resultadoNeto = gananciaBruta - totalGastos;

    // Indicadores financieros

    reporteIngresos.textContent = formatoDinero(ingresos);

    reporteCostoVentas.textContent = formatoDinero(costoVentas);

    reporteGananciaBruta.textContent = formatoDinero(gananciaBruta);

    reporteGastos.textContent = formatoDinero(totalGastos);

    reporteResultadoNeto.textContent = formatoDinero(resultadoNeto);

    reporteCompras.textContent = formatoDinero(totalCompras);

    // Cantidad de operaciones

    cantidadVentas.textContent = datos.ventas.length;

    cantidadCompras.textContent = datos.compras.length;

    cantidadGastosReporte.textContent = datos.gastos.length;

    // Interpretación del resultado

    if (resultadoNeto > 0) {

        mensajeResultado.textContent =
            "El negocio obtuvo una ganancia neta en este período.";

        mensajeResultado.style.color = "#13795b";

    } else if (resultadoNeto < 0) {

        mensajeResultado.textContent =
            "El negocio presentó una pérdida en este período.";

        mensajeResultado.style.color = "#b91c1c";

    } else {

        mensajeResultado.textContent =
            "El negocio no presentó ganancia ni pérdida neta.";

        mensajeResultado.style.color = "#64748b";
    }

    // Interpretación adicional

    interpretacionReporte.innerHTML = `
        <p>
            Se registraron <strong>${datos.ventas.length}</strong>
            ventas durante el período consultado.
        </p>

        <p>
            Los ingresos fueron de
            <strong>${formatoDinero(ingresos)}</strong>,
            con un costo de ventas de
            <strong>${formatoDinero(costoVentas)}</strong>.
        </p>

        <p>
            Después de descontar
            <strong>${formatoDinero(totalGastos)}</strong>
            en gastos, el resultado neto fue de
            <strong>${formatoDinero(resultadoNeto)}</strong>.
        </p>

        <p>
            Además, se registraron
            <strong>${datos.compras.length}</strong>
            compras por un total de
            <strong>${formatoDinero(totalCompras)}</strong>.
            Las compras se muestran por separado y no se descuentan
            nuevamente del resultado neto.
        </p>
    `;
}

// =============================================
// GENERAR REPORTE
// =============================================

async function generarReporte() {

    if (!moduloAutorizado) return;

    if (botonConsultarReporte.disabled) return;

    const inicio = fechaInicioReporte.value;
    const fin = fechaFinReporte.value;

    if (!inicio || !fin) {
        mostrarMensaje("Selecciona las dos fechas.", true);
        return;
    }

    if (inicio > fin) {
        mostrarMensaje(
            "La fecha inicial no puede ser posterior a la fecha final.",
            true
        );
        return;
    }

    botonConsultarReporte.disabled = true;

    mostrarMensaje("Consultando información financiera...");

    try {

        // Se usa el día siguiente como límite exclusivo
        // para incluir todas las horas del último día.

        const fechaInicioISO = new Date(
            inicio + "T00:00:00"
        ).toISOString();

        const fechaFinSiguiente = new Date(
            fin + "T00:00:00"
        );

        fechaFinSiguiente.setDate(
            fechaFinSiguiente.getDate() + 1
        );

        const fechaFinISO = fechaFinSiguiente.toISOString();

        const [ventas, compras, gastos] = await Promise.all([

            consultarVentas(fechaInicioISO, fechaFinISO),

            consultarCompras(fechaInicioISO, fechaFinISO),

            consultarGastos(fechaInicioISO, fechaFinISO)

        ]);

        const detalles = await consultarDetallesVentas(ventas);

        mostrarResultados({
            ventas: ventas,
            detalles: detalles,
            compras: compras,
            gastos: gastos
        });

        mostrarMensaje(
            "Reporte actualizado correctamente."
        );

    } catch (error) {

        console.error("Error generando reporte:", error);

        mostrarMensaje(
            "No se pudo generar el reporte: " + error.message,
            true
        );

    } finally {

        botonConsultarReporte.disabled = false;

    }
}

// =============================================
// INICIAR MODULO
// =============================================

async function iniciarModuloReportes() {

    botonConsultarReporte.disabled = true;

    try {

        mostrarMensaje("Verificando acceso...");

        const autorizado = await verificarSesion();

        if (!autorizado) return;

        moduloAutorizado = true;

        fechaInicioReporte.value = obtenerInicioMes();

        fechaFinReporte.value = obtenerFechaLocal();

        await generarReporte();

    } catch (error) {

        console.error("Error iniciando reportes:", error);

        mostrarMensaje(
            "Error al iniciar el módulo: " + error.message,
            true
        );

    }
}

// =============================================
// EVENTOS
// =============================================

botonConsultarReporte.addEventListener(
    "click",
    generarReporte
);

// =============================================
// EJECUTAR
// =============================================

iniciarModuloReportes();
