
// =============================================
// CONTROLVENTAS - MODULO DE GASTOS
// =============================================

// CONFIGURACION DE SUPABASE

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

const formGasto = document.getElementById("formGasto");
const conceptoGasto = document.getElementById("conceptoGasto");
const categoriaGasto = document.getElementById("categoriaGasto");
const montoGasto = document.getElementById("montoGasto");
const fechaGasto = document.getElementById("fechaGasto");

const botonGuardarGasto = document.getElementById("botonGuardarGasto");
const mensajeGasto = document.getElementById("mensajeGasto");

const buscarGasto = document.getElementById("buscarGasto");
const listaGastos = document.getElementById("listaGastos");

const totalGastos = document.getElementById("totalGastos");
const cantidadGastos = document.getElementById("cantidadGastos");

// =============================================
// VARIABLES
// =============================================

let historialGastos = [];
let usuarioActual = null;
let moduloAutorizado = false;

// =============================================
// FUNCIONES GENERALES
// =============================================

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caracter]);
}

function formatoDinero(valor) {
    return Number(valor || 0).toLocaleString("en-US", {
        style: "currency",
        currency: "USD"
    });
}

function mostrarMensaje(texto, error = false) {
    mensajeGasto.textContent = texto;

    mensajeGasto.style.color = error
        ? "#b91c1c"
        : "#13795b";
}

function obtenerFechaLocal() {
    const ahora = new Date();
    const ajuste = ahora.getTimezoneOffset() * 60000;

    return new Date(ahora.getTime() - ajuste)
        .toISOString()
        .slice(0, 16);
}

function formatearFecha(fecha) {
    return new Date(fecha).toLocaleString("es-SV", {
        dateStyle: "medium",
        timeStyle: "short"
    });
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

    usuarioActual = session.user;

    const { data: miembro, error: errorMiembro } =
        await clienteSupabase
            .from("miembros")
            .select("rol")
            .eq("negocio_id", NEGOCIO_ID)
            .eq("user_id", usuarioActual.id)
            .maybeSingle();

    if (errorMiembro) throw errorMiembro;

    if (!miembro || miembro.rol !== "administrador") {
        alert("No tienes autorización para acceder a este módulo.");
        window.location.href = "index.html";
        return false;
    }

    return true;
}

// =============================================
// CARGAR HISTORIAL DE GASTOS
// =============================================

async function cargarGastos() {

    listaGastos.textContent = "Cargando gastos...";

    const { data, error } = await clienteSupabase
        .from("gastos")
        .select(`
            id,
            negocio_id,
            concepto,
            categoria,
            monto,
            fecha,
            registrado_por
        `)
        .eq("negocio_id", NEGOCIO_ID)
        .order("fecha", { ascending: false });

    if (error) throw error;

    historialGastos = data || [];

    mostrarHistorialGastos();
}

// =============================================
// MOSTRAR HISTORIAL
// =============================================

function mostrarHistorialGastos() {

    const busqueda = buscarGasto.value
        .trim()
        .toLowerCase();

    const gastosFiltrados = historialGastos.filter(gasto => {

        const concepto = String(gasto.concepto || "").toLowerCase();
        const categoria = String(gasto.categoria || "").toLowerCase();

        return concepto.includes(busqueda) ||
               categoria.includes(busqueda);
    });

    const total = gastosFiltrados.reduce(
        (acumulado, gasto) =>
            acumulado + Number(gasto.monto || 0),
        0
    );

    totalGastos.textContent = formatoDinero(total);
    cantidadGastos.textContent = gastosFiltrados.length;

    if (gastosFiltrados.length === 0) {

        listaGastos.innerHTML = `
            <p class="sin-gastos">
                No se encontraron gastos registrados.
            </p>
        `;

        return;
    }

    listaGastos.innerHTML = gastosFiltrados.map(gasto => {

        return `
            <article class="tarjeta-gasto">

                <div class="informacion-gasto">

                    <div>
                        <h4>${escaparHTML(gasto.concepto)}</h4>

                        <span class="categoria-gasto">
                            ${escaparHTML(gasto.categoria || "Sin categoría")}
                        </span>
                    </div>

                    <strong class="monto-gasto">
                        ${formatoDinero(gasto.monto)}
                    </strong>

                </div>

                <div class="fecha-gasto">
                    <span>
                        Fecha: ${escaparHTML(formatearFecha(gasto.fecha))}
                    </span>

                    <span>
                        Registro #${escaparHTML(gasto.id)}
                    </span>
                </div>

            </article>
        `;

    }).join("");
}

// =============================================
// REGISTRAR NUEVO GASTO
// =============================================

async function registrarGasto(evento) {

    evento.preventDefault();

    if (!moduloAutorizado || !usuarioActual) {
        mostrarMensaje("Tu sesión no está autorizada.", true);
        return;
    }

    if (botonGuardarGasto.disabled) return;

    botonGuardarGasto.disabled = true;

    mostrarMensaje("Registrando gasto...");

    try {

        const concepto = conceptoGasto.value.trim();
        const categoria = categoriaGasto.value || null;
        const monto = Number(montoGasto.value);
        const fecha = fechaGasto.value;

        if (!concepto) {
            throw new Error("Escribe el concepto del gasto.");
        }

        if (!Number.isFinite(monto) || monto <= 0) {
            throw new Error("Ingresa un monto válido mayor que cero.");
        }

        if (!fecha) {
            throw new Error("Selecciona la fecha del gasto.");
        }

        const fechaISO = new Date(fecha).toISOString();

        const datosGasto = {
            negocio_id: NEGOCIO_ID,
            concepto: concepto,
            categoria: categoria,
            monto: monto,
            fecha: fechaISO,
            registrado_por: usuarioActual.id
        };

        const { error } = await clienteSupabase
            .from("gastos")
            .insert(datosGasto);

        if (error) throw error;

        mostrarMensaje("¡Gasto registrado correctamente!");

        formGasto.reset();

        fechaGasto.value = obtenerFechaLocal();

        await cargarGastos();

    } catch (error) {

        console.error("Error registrando gasto:", error);

        mostrarMensaje(
            "No se pudo registrar el gasto: " + error.message,
            true
        );

    } finally {

        botonGuardarGasto.disabled = false;

    }
}

// =============================================
// INICIAR MODULO
// =============================================

async function iniciarModuloGastos() {

    botonGuardarGasto.disabled = true;

    try {

        fechaGasto.value = obtenerFechaLocal();

        mostrarMensaje("Verificando acceso...");

        const autorizado = await verificarSesion();

        if (!autorizado) return;

        moduloAutorizado = true;

        await cargarGastos();

        mostrarMensaje("Módulo de gastos listo.");

    } catch (error) {

        console.error("Error iniciando módulo de gastos:", error);

        mostrarMensaje(
            "Error al iniciar el módulo: " + error.message,
            true
        );

        listaGastos.textContent =
            "No se pudo cargar la información.";

    } finally {

        if (moduloAutorizado) {
            botonGuardarGasto.disabled = false;
        }

    }
}

// =============================================
// EVENTOS
// =============================================

formGasto.addEventListener(
    "submit",
    registrarGasto
);

buscarGasto.addEventListener(
    "input",
    mostrarHistorialGastos
);

// =============================================
// EJECUTAR
// =============================================

iniciarModuloGastos();
