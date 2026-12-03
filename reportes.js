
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

// =============================================
// VERIFICAR SESION Y AUTORIZACION
// CON DIAGNOSTICO POR PASOS
// =============================================

async function verificarSesion() {

    console.log("PASO 1: Iniciando verificación de sesión");

    try {

        console.log("PASO 2: Consultando sesión de Supabase");

        const { data, error } =
            await clienteSupabase.auth.getSession();

        console.log("PASO 3: Respuesta de sesión recibida");
        console.log("DATOS DE SESIÓN:", data);
        console.log("ERROR DE SESIÓN:", error);

        if (error) throw error;

        const session = data.session;

        if (!session) {
            console.error("No existe una sesión activa.");
            window.location.href = "index.html";
            return false;
        }

        console.log("PASO 4: Usuario identificado:", session.user.id);

        const { data: miembro, error: errorMiembro } =
            await clienteSupabase
                .from("miembros")
                .select("rol")
                .eq("negocio_id", NEGOCIO_ID)
                .eq("user_id", session.user.id)
                .maybeSingle();

        console.log("PASO 5: Respuesta de autorización");
        console.log("MIEMBRO:", miembro);
        console.log("ERROR DE AUTORIZACIÓN:", errorMiembro);

        if (errorMiembro) throw errorMiembro;

        if (!miembro || miembro.rol !== "administrador") {
            console.error("El usuario no tiene autorización.");
            alert("No tienes autorización para consultar los reportes.");
            window.location.href = "index.html";
            return false;
        }

        console.log("PASO 6: Usuario autorizado correctamente");

        return true;

    } catch (error) {

        console.error("ERROR EN VERIFICACIÓN:", error);

        throw error;
    }
}

// =============================================
// CONSULTAR VENTAS
// PRUEBA DIRECTA SIN FILTRO DE FECHAS
// =============================================

async function consultarVentas(inicio, fin) {

    console.log("PASO 7: Consultando ventas en Supabase");

    const { data, error } = await clienteSupabase
        .from("ventas")
        .select("id, fecha, total, negocio_id")
        .eq("negocio_id", NEGOCIO_ID)
        .order("fecha", { ascending: true });

    console.log("===== PRUEBA DIRECTA DE VENTAS =====");
    console.log("DATOS RECIBIDOS:", data);
    console.log("ERROR:", error);
    console.log("CANTIDAD DE VENTAS:", data ? data.length : 0);
    console.log("====================================");

    if (error) throw error;

    return data || [];
}

// =============================================
// CONSULTAR DETALLE DE VENTAS
// =============================================

async function consultarDetallesVentas(ventas) {

    console.log("PASO 8: Consultando detalles de ventas");

    if (ventas.length === 0) {
        console.warn("No hay ventas para consultar sus detalles.");
        return [];
    }

    const idsVentas = ventas.map(venta => venta.id);

    const { data, error } = await clienteSupabase
        .from("detalle_ventas")
        .select("venta_id, cantidad, costo_unitario")
        .in("venta_id", idsVentas);

    console.log("DETALLES DE VENTAS:", data);
    console.log("ERROR EN DETALLES:", error);

    if (error) throw error;

    return data || [];
}

// =============================================
// CONSULTAR COMPRAS
// =============================================

async function consultarCompras(inicio, fin) {

    console.log("PASO 9: Consultando compras");

    const { data, error } = await clienteSupabase
        .from("compras")
        .select("id, fecha, total")
        .eq("negocio_id", NEGOCIO_ID)
        .gte("fecha", inicio)
        .lt("fecha", fin);

    console.log("COMPRAS RECIBIDAS:", data);
    console.log("ERROR EN COMPRAS:", error);

    if (error) throw error;

    return data || [];
}

// =============================================
// CONSULTAR GASTOS
// =============================================

async function consultarGastos(inicio, fin) {

    console.log("PASO 10: Consultando gastos");

    const { data, error } = await clienteSupabase
        .from("gastos")
        .select("id, fecha, concepto, categoria, monto")
        .eq("negocio_id", NEGOCIO_ID)
        .gte("fecha", inicio)
        .lt("fecha", fin);

    console.log("GASTOS RECIBIDOS:", data);
    console.log("ERROR EN GASTOS:", error);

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

    console.log("PASO 11: Calculando resultados financieros");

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

    console.log("===== RESULTADOS FINANCIEROS =====");
    console.log("Ingresos:", ingresos);
    console.log("Costo de ventas:", costoVentas);
    console.log("Ganancia bruta:", gananciaBruta);
    console.log("Gastos:", totalGastos);
    console.log("Compras:", totalCompras);
    console.log("Resultado neto:", resultadoNeto);
    console.log("==================================");

    reporteIngresos.textContent = formatoDinero(ingresos);
    reporteCostoVentas.textContent = formatoDinero(costoVentas);
    reporteGananciaBruta.textContent = formatoDinero(gananciaBruta);
    reporteGastos.textContent = formatoDinero(totalGastos);
    reporteResultadoNeto.textContent = formatoDinero(resultadoNeto);
    reporteCompras.textContent = formatoDinero(totalCompras);

    cantidadVentas.textContent = datos.ventas.length;
    cantidadCompras.textContent = datos.compras.length;
    cantidadGastosReporte.textContent = datos.gastos.length;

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

    interpretacionReporte.innerHTML = `
        <p>
            Se registraron <strong>${datos.ventas.length}</strong>
            ventas durante la consulta.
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
            Se registraron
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

    console.log("PRUEBA A: ENTRÓ A generarReporte()");
    console.log("PRUEBA B: BOTÓN DESHABILITADO:", botonConsultarReporte.disabled);
    console.log("PRUEBA C: FECHA INICIO:", fechaInicioReporte.value);
    console.log("PRUEBA D: FECHA FIN:", fechaFinReporte.value);
    console.log("PRUEBA E: MÓDULO AUTORIZADO:", moduloAutorizado);

    if (!moduloAutorizado) {
        console.warn("Reporte detenido: módulo no autorizado.");
        return;
    }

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

        console.log("PASO 6.1: Iniciando consultas del reporte");


        console.log("ANTES DE CONSULTAR VENTAS, COMPRAS Y GASTOS");
        console.log("FECHA INICIO:", fechaInicioISO);
        console.log("FECHA FIN:", fechaFinISO);

        const [ventas, compras, gastos] = await Promise.all([

            consultarVentas(fechaInicioISO, fechaFinISO),

            consultarCompras(fechaInicioISO, fechaFinISO),

            consultarGastos(fechaInicioISO, fechaFinISO)

        ]);

        const detalles = await consultarDetallesVentas(ventas);

        console.log("===== DIAGNOSTICO DE REPORTES =====");
        console.log("VENTAS:", ventas);
        console.log("DETALLES:", detalles);
        console.log("COMPRAS:", compras);
        console.log("GASTOS:", gastos);
        console.log("===================================");

        mostrarResultados({
            ventas: ventas,
            detalles: detalles,
            compras: compras,
            gastos: gastos
        });

        mostrarMensaje("Reporte actualizado correctamente.");

    } catch (error) {

        console.error("ERROR GENERANDO REPORTE:", error);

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

    console.log("INICIANDO MODULO DE REPORTES");

    botonConsultarReporte.disabled = true;

    try {

        mostrarMensaje("Verificando acceso...");

        const autorizado = await verificarSesion();

        console.log("RESULTADO DE AUTORIZACION:", autorizado);

        if (!autorizado) return;

        moduloAutorizado = true;

        fechaInicioReporte.value = obtenerInicioMes();

        fechaFinReporte.value = obtenerFechaLocal();

        // CORRECCION: habilitar el boton antes de generar
        // el primer reporte automaticamente.
        botonConsultarReporte.disabled = false;

        console.log("PASO 6: Iniciando generación del reporte");

        await generarReporte();

    } catch (error) {

        console.error("ERROR INICIANDO REPORTES:", error);

        mostrarMensaje(
            "Error al iniciar el módulo: " + error.message,
            true
        );

        botonConsultarReporte.disabled = false;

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
// EJECUTAR MODULO
// =============================================

console.log("CONTROLVENTAS: REPORTES.JS SE ESTA EJECUTANDO");

iniciarModuloReportes();
