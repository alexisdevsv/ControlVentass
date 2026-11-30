
// ============================================
// CONFIGURACIÓN DE SUPABASE
// ============================================

const SUPABASE_URL = "https://vidozorxwaugmuetsebt.supabase.co";
const SUPABASE_KEY = "sb_publishable_usheuUsH03VjL64amFXx1g_Wl4Dj_ZM";
const NEGOCIO_ID = 1;

const clienteSupabase = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

// ============================================
// ELEMENTOS HTML
// ============================================

const formCompra = document.getElementById("formCompra");
const fechaCompra = document.getElementById("fechaCompra");
const proveedorCompra = document.getElementById("proveedorCompra");
const productosCompra = document.getElementById("productosCompra");
const botonAgregarProducto = document.getElementById("botonAgregarProducto");
const botonGuardarCompra = document.getElementById("botonGuardarCompra");
const mensajeCompra = document.getElementById("mensajeCompra");
const totalCompra = document.getElementById("totalCompra");
const listaCompras = document.getElementById("listaCompras");
const buscarCompra = document.getElementById("buscarCompra");

// ============================================
// VARIABLES
// ============================================

let catalogoProductos = [];
let historialCompras = [];
let catalogoCargado = false;
let moduloAutorizado = false;

// ============================================
// FUNCIONES GENERALES
// ============================================

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[caracter]));
}

function mostrarMensaje(texto, error = false) {
    mensajeCompra.textContent = texto;
    mensajeCompra.style.color = error ? "#b91c1c" : "#13795b";
}

function formatoDinero(valor) {
    return "$" + Number(valor || 0).toFixed(2);
}

function obtenerFechaLocal() {
    const ahora = new Date();
    const ajuste = ahora.getTimezoneOffset() * 60000;

    return new Date(ahora.getTime() - ajuste)
        .toISOString()
        .slice(0, 16);
}

function esperarRespuesta(peticion, tiempo = 20000) {
    let temporizador;

    const limite = new Promise((_, rechazar) => {
        temporizador = setTimeout(() => {
            rechazar(new Error("La solicitud tardó demasiado. Comprueba tu conexión."));
        }, tiempo);
    });

    return Promise.race([peticion, limite])
        .finally(() => clearTimeout(temporizador));
}

function mostrarError(error, contexto) {
    console.error(contexto, error);

    mostrarMensaje(
        error?.message || "Ocurrió un error inesperado.",
        true
    );
}

// ============================================
// VERIFICAR SESIÓN Y PERMISOS
// ============================================

async function verificarSesion() {
    if (!clienteSupabase) {
        throw new Error("No se pudo cargar Supabase. Comprueba el script de conexión.");
    }

    const { data, error } = await esperarRespuesta(
        clienteSupabase.auth.getSession()
    );

    if (error) throw error;

    const session = data.session;

    if (!session) {
        window.location.href = "index.html";
        return false;
    }

    const { data: miembro, error: errorMiembro } =
        await esperarRespuesta(
            clienteSupabase
                .from("miembros")
                .select("rol")
                .eq("negocio_id", NEGOCIO_ID)
                .eq("user_id", session.user.id)
                .maybeSingle()
        );

    if (errorMiembro) throw errorMiembro;

    if (!miembro || miembro.rol !== "administrador") {
        alert("No tienes autorización para acceder a las compras.");
        window.location.href = "index.html";
        return false;
    }

    return true;
}

// ============================================
// CARGAR CATÁLOGO DE PRODUCTOS
// ============================================

async function cargarCatalogo() {
    catalogoCargado = false;

    const { data, error } = await esperarRespuesta(
        clienteSupabase
            .from("productos")
            .select(`
                id,
                nombre,
                variante,
                unidad,
                cantidad_por_presentacion,
                costo_compra,
                precio_venta,
                existencias
            `)
            .eq("negocio_id", NEGOCIO_ID)
            .eq("activo", true)
            .order("nombre", { ascending: true })
    );

    if (error) throw error;

    catalogoProductos = data || [];
    catalogoCargado = true;

    console.log("Catálogo de compras cargado:", catalogoProductos);
}

// ============================================
// AGREGAR FILA DE PRODUCTO
// ============================================

function agregarFilaProducto() {
    if (!moduloAutorizado) {
        mostrarMensaje("Espera mientras se verifica tu sesión.", true);
        return;
    }

    if (!catalogoCargado) {
        mostrarMensaje("El catálogo todavía se está cargando.", true);
        return;
    }

    if (catalogoProductos.length === 0) {
        mostrarMensaje("No hay productos activos registrados en el catálogo.", true);
        return;
    }

    const fila = document.createElement("div");

    fila.className = "fila-compra-producto";
    fila.style.border = "1px solid #e5e7eb";
    fila.style.padding = "15px";
    fila.style.marginBottom = "15px";
    fila.style.borderRadius = "12px";

    const opciones = catalogoProductos.map(producto => {
        const variante = producto.variante
            ? " - " + producto.variante
            : "";

        return `
            <option value="${escaparHTML(producto.id)}">
                ${escaparHTML(producto.nombre)}
                ${escaparHTML(variante)}
                (${escaparHTML(producto.unidad)})
            </option>
        `;
    }).join("");

    fila.innerHTML = `
        <label>Producto</label>

        <select class="seleccionProducto" required>
            <option value="">Seleccionar producto</option>
            ${opciones}
        </select>

        <label>Cantidad de presentaciones compradas</label>

        <input
            type="number"
            class="cantidadCompraProducto"
            min="0.01"
            step="any"
            value="1"
            required
        >

        <label>Costo por presentación ($)</label>

        <input
            type="number"
            class="costoCompraProducto"
            min="0"
            step="0.01"
            required
        >

        <p class="subtotalFila">Subtotal: $0.00</p>

        <button type="button" class="botonEliminarFila">
            Eliminar producto
        </button>
    `;

    productosCompra.appendChild(fila);

    const seleccion = fila.querySelector(".seleccionProducto");
    const cantidad = fila.querySelector(".cantidadCompraProducto");
    const costo = fila.querySelector(".costoCompraProducto");
    const subtotal = fila.querySelector(".subtotalFila");
    const eliminar = fila.querySelector(".botonEliminarFila");

    function actualizarFila() {
        const cantidadValor = Number(cantidad.value || 0);
        const costoValor = Number(costo.value || 0);

        subtotal.textContent =
            "Subtotal: " + formatoDinero(cantidadValor * costoValor);

        calcularTotalCompra();
    }

    seleccion.addEventListener("change", () => {
        const producto = catalogoProductos.find(
            p => String(p.id) === seleccion.value
        );

        if (producto) {
            costo.value = Number(producto.costo_compra || 0).toFixed(2);
        } else {
            costo.value = "";
        }

        actualizarFila();
    });

    cantidad.addEventListener("input", actualizarFila);
    costo.addEventListener("input", actualizarFila);

    eliminar.addEventListener("click", () => {
        fila.remove();
        calcularTotalCompra();
    });

    calcularTotalCompra();
}

// ============================================
// CALCULAR TOTAL DE LA COMPRA
// ============================================

function calcularTotalCompra() {
    let total = 0;

    const filas = productosCompra.querySelectorAll(
        ".fila-compra-producto"
    );

    filas.forEach(fila => {
        const cantidad = Number(
            fila.querySelector(".cantidadCompraProducto").value || 0
        );

        const costo = Number(
            fila.querySelector(".costoCompraProducto").value || 0
        );

        total += cantidad * costo;
    });

    totalCompra.textContent = formatoDinero(total);

    return total;
}

// ============================================
// OBTENER PRODUCTOS DEL FORMULARIO
// ============================================

function obtenerProductosCompra() {
    const filas = productosCompra.querySelectorAll(
        ".fila-compra-producto"
    );

    const productos = [];

    filas.forEach(fila => {
        const productoId = fila.querySelector(
            ".seleccionProducto"
        ).value;

        const cantidad = Number(
            fila.querySelector(".cantidadCompraProducto").value
        );

        const costo = Number(
            fila.querySelector(".costoCompraProducto").value
        );

        if (!productoId) {
            throw new Error("Selecciona todos los productos.");
        }

        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            throw new Error("Verifica las cantidades.");
        }

        if (!Number.isFinite(costo) || costo < 0) {
            throw new Error("Verifica los costos.");
        }

        productos.push({
            producto_id: Number(productoId),
            cantidad: cantidad,
            costo_unitario: costo
        });
    });

    if (productos.length === 0) {
        throw new Error("Agrega al menos un producto.");
    }

    return productos;
}

// ============================================
// REGISTRAR COMPRA
// ============================================

async function registrarCompra(evento) {
    evento.preventDefault();

    if (!moduloAutorizado) return;

    if (botonGuardarCompra.disabled) return;

    botonGuardarCompra.disabled = true;
    botonAgregarProducto.disabled = true;

    mostrarMensaje("Registrando compra...");

    try {
        const fecha = fechaCompra.value;

        if (!fecha) {
            throw new Error("Selecciona la fecha de compra.");
        }

        const productos = obtenerProductosCompra();

        const proveedor = proveedorCompra.value.trim();
        const fechaISO = new Date(fecha).toISOString();

        const { data, error } = await esperarRespuesta(
            clienteSupabase.rpc("registrar_compra", {
                p_negocio_id: NEGOCIO_ID,
                p_fecha: fechaISO,
                p_proveedor: proveedor,
                p_productos: productos
            })
        );

        if (error) throw error;

        mostrarMensaje(
            "¡Compra registrada correctamente! Número de compra: " + data
        );

        formCompra.reset();
        productosCompra.innerHTML = "";

        fechaCompra.value = obtenerFechaLocal();

        calcularTotalCompra();

        await cargarCatalogo();
        await cargarHistorial();

    } catch (error) {
        mostrarError(error, "Error al registrar compra:");
    } finally {
        botonGuardarCompra.disabled = false;
        botonAgregarProducto.disabled = false;
    }
}

// ============================================
// CARGAR HISTORIAL DE COMPRAS
// ============================================

async function cargarHistorial() {
    listaCompras.textContent = "Cargando historial...";

    const { data: compras, error } = await esperarRespuesta(
        clienteSupabase
            .from("compras")
            .select(`
                id,
                fecha,
                proveedor,
                total
            `)
            .eq("negocio_id", NEGOCIO_ID)
            .order("fecha", { ascending: false })
    );

    if (error) throw error;

    historialCompras = compras || [];

    await mostrarHistorial(historialCompras);
}

// ============================================
// MOSTRAR HISTORIAL
// ============================================

async function mostrarHistorial(compras) {
    if (compras.length === 0) {
        listaCompras.textContent = "Todavía no hay compras registradas.";
        return;
    }

    const ids = compras.map(compra => compra.id);

    const { data: detalles, error: errorDetalles } =
        await esperarRespuesta(
            clienteSupabase
                .from("detalle_compras")
                .select(`
                    compra_id,
                    producto_id,
                    cantidad,
                    costo_unitario,
                    subtotal
                `)
                .in("compra_id", ids)
        );

    if (errorDetalles) throw errorDetalles;

    const idsProductos = [
        ...new Set((detalles || []).map(d => d.producto_id))
    ];

    let productos = [];

    if (idsProductos.length > 0) {
        const { data, error } = await esperarRespuesta(
            clienteSupabase
                .from("productos")
                .select("id, nombre, variante, unidad")
                .in("id", idsProductos)
        );

        if (error) throw error;

        productos = data || [];
    }

    const mapaProductos = new Map(
        productos.map(p => [String(p.id), p])
    );

    const mapaDetalles = new Map();

    (detalles || []).forEach(detalle => {
        if (!mapaDetalles.has(String(detalle.compra_id))) {
            mapaDetalles.set(String(detalle.compra_id), []);
        }

        mapaDetalles.get(String(detalle.compra_id)).push(detalle);
    });

    const contenedor = document.createElement("div");

    compras.forEach(compra => {
        const tarjeta = document.createElement("div");

        tarjeta.style.border = "1px solid #e5e7eb";
        tarjeta.style.borderRadius = "12px";
        tarjeta.style.padding = "16px";
        tarjeta.style.marginBottom = "15px";

        const fecha = new Date(compra.fecha).toLocaleString("es-SV");

        const detallesCompra =
            mapaDetalles.get(String(compra.id)) || [];

        let listaDetalle = "";

        detallesCompra.forEach(detalle => {
            const producto = mapaProductos.get(
                String(detalle.producto_id)
            );

            const nombre = producto ? producto.nombre : "Producto";

            const variante = producto?.variante
                ? " - " + producto.variante
                : "";

            const unidad = producto?.unidad || "";

            listaDetalle += `
                <li>
                    ${escaparHTML(nombre)}
                    ${escaparHTML(variante)}
                    — ${escaparHTML(detalle.cantidad)}
                    ${escaparHTML(unidad)}
                    × ${formatoDinero(detalle.costo_unitario)}
                    = ${formatoDinero(detalle.subtotal)}
                </li>
            `;
        });

        tarjeta.innerHTML = `
            <h4>Compra #${escaparHTML(compra.id)}</h4>

            <p>
                <strong>Fecha:</strong>
                ${escaparHTML(fecha)}
            </p>

            <p>
                <strong>Proveedor:</strong>
                ${escaparHTML(compra.proveedor || "No especificado")}
            </p>

            <p><strong>Productos:</strong></p>

            <ul>${listaDetalle}</ul>

            <p>
                <strong>Total:</strong>
                ${formatoDinero(compra.total)}
            </p>
        `;

        contenedor.appendChild(tarjeta);
    });

    listaCompras.replaceChildren(contenedor);
}

// ============================================
// BUSCAR COMPRAS
// ============================================

function buscarEnHistorial() {
    const busqueda = buscarCompra.value.trim().toLowerCase();

    const filtradas = historialCompras.filter(compra => {
        const proveedor = String(
            compra.proveedor || ""
        ).toLowerCase();

        const id = String(compra.id);

        return proveedor.includes(busqueda) || id.includes(busqueda);
    });

    mostrarHistorial(filtradas).catch(error => {
        mostrarError(error, "Error al filtrar historial:");
        listaCompras.textContent = "No se pudo mostrar el historial.";
    });
}

// ============================================
// INICIAR MÓDULO
// ============================================

async function iniciarModuloCompras() {
    try {
        if (!formCompra || !fechaCompra || !proveedorCompra ||
            !productosCompra || !botonAgregarProducto ||
            !botonGuardarCompra || !mensajeCompra ||
            !totalCompra || !listaCompras || !buscarCompra) {
            throw new Error("Falta uno o más elementos HTML. Comprueba los identificadores de compras.html.");
        }

        if (!clienteSupabase) {
            throw new Error("No se pudo cargar la biblioteca de Supabase.");
        }

        // Conectar los botones y eventos desde el inicio.
        botonAgregarProducto.addEventListener(
            "click",
            agregarFilaProducto
        );

        formCompra.addEventListener(
            "submit",
            registrarCompra
        );

        buscarCompra.addEventListener(
            "input",
            buscarEnHistorial
        );

        fechaCompra.value = obtenerFechaLocal();

        mostrarMensaje("Verificando acceso...");

        const autorizado = await verificarSesion();

        if (!autorizado) return;

        moduloAutorizado = true;

        mostrarMensaje("Acceso autorizado. Cargando productos...");

        // El catálogo se carga independientemente del historial.
        try {
            await cargarCatalogo();
            mostrarMensaje("Catálogo cargado correctamente.");
        } catch (error) {
            catalogoCargado = false;
            mostrarError(error, "Error al cargar catálogo:");
        }

        // Un error del historial no debe bloquear el botón de productos.
        try {
            await cargarHistorial();
        } catch (error) {
            console.error("Error al cargar historial:", error);
            listaCompras.textContent =
                "No se pudo cargar el historial: " +
                (error.message || "Error desconocido.");
        }

    } catch (error) {
        mostrarError(error, "Error al iniciar módulo de compras:");
    }
}

// ============================================
// EJECUTAR
// ============================================

iniciarModuloCompras();
