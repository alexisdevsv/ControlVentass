
// =============================================
// CONTROLVENTAS - MODULO DE VENTAS
// =============================================

// IMPORTANTE:
// Copia la misma URL y la misma clave PUBLICABLE
// que utilizas en tu productos.js funcional.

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

const formularioVenta = document.getElementById("formVenta");
const fechaVenta = document.getElementById("fechaVenta");
const productosVenta = document.getElementById("productosVenta");
const botonAgregarProducto = document.getElementById("botonAgregarProducto");
const botonGuardarVenta = document.getElementById("botonGuardarVenta");
const totalVenta = document.getElementById("totalVenta");
const mensajeVenta = document.getElementById("mensajeVenta");
const buscarVenta = document.getElementById("buscarVenta");
const listaVentas = document.getElementById("listaVentas");

// =============================================
// VARIABLES
// =============================================

let catalogoProductos = [];
let historialVentas = [];
let moduloAutorizado = false;

// =============================================
// UTILIDADES
// =============================================

function mostrarMensaje(texto, error = false) {
    mensajeVenta.textContent = texto;
    mensajeVenta.style.color = error ? "#dc2626" : "#16a34a";
}

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caracter]);
}

function formatoMoneda(valor) {
    return Number(valor || 0).toLocaleString("en-US", {
        style: "currency",
        currency: "USD"
    });
}

function fechaActual() {
    const ahora = new Date();
    const diferencia = ahora.getTimezoneOffset() * 60000;
    return new Date(ahora.getTime() - diferencia)
        .toISOString()
        .slice(0, 10);
}

// =============================================
// VERIFICAR SESION Y AUTORIZACION
// =============================================

async function verificarSesion() {
    try {
        const { data: sesionData, error: sesionError } =
            await clienteSupabase.auth.getSession();

        if (sesionError) throw sesionError;

        const usuario = sesionData.session?.user;

        if (!usuario) {
            mostrarMensaje(
                "No hay una sesión iniciada. Inicia sesión nuevamente.",
                true
            );

            botonGuardarVenta.disabled = true;
            botonAgregarProducto.disabled = true;
            return false;
        }

        const { data: miembro, error } = await clienteSupabase
            .from("miembros")
            .select("rol")
            .eq("negocio_id", NEGOCIO_ID)
            .eq("user_id", usuario.id)
            .maybeSingle();

        if (error) throw error;

        if (!miembro || miembro.rol !== "administrador") {
            mostrarMensaje(
                "No tienes autorización para registrar ventas.",
                true
            );

            botonGuardarVenta.disabled = true;
            botonAgregarProducto.disabled = true;
            return false;
        }

        return true;

    } catch (error) {
        console.error("Error verificando sesión:", error);

        mostrarMensaje(
            "No se pudo verificar tu sesión: " + error.message,
            true
        );

        botonGuardarVenta.disabled = true;
        botonAgregarProducto.disabled = true;
        return false;
    }
}

// =============================================
// CARGAR CATALOGO DE PRODUCTOS
// =============================================

async function cargarCatalogo() {
    try {
        const { data, error } = await clienteSupabase
            .from("productos")
            .select(`
                id,
                nombre,
                variante,
                unidad,
                cantidad_por_presentacion,
                costo_compra,
                precio_venta,
                existencias,
                activo
            `)
            .eq("negocio_id", NEGOCIO_ID)
            .eq("activo", true)
            .order("nombre");

        if (error) throw error;

        catalogoProductos = data || [];

        if (catalogoProductos.length === 0) {
            mostrarMensaje(
                "No hay productos activos en el catálogo.",
                true
            );
            return;
        }

    } catch (error) {
        console.error("Error cargando catálogo:", error);
        mostrarMensaje(
            "Error al cargar el catálogo: " + error.message,
            true
        );
    }
}

// =============================================
// AGREGAR FILA DE PRODUCTO
// =============================================

function agregarFilaProducto() {

    if (!moduloAutorizado) return;

    if (catalogoProductos.length === 0) {
        mostrarMensaje(
            "No hay productos disponibles en el catálogo.",
            true
        );
        return;
    }

    const fila = document.createElement("div");
    fila.className = "fila-producto-venta";

    const opciones = catalogoProductos.map(producto => {

        const variante = producto.variante
            ? " - " + producto.variante
            : "";

        return `
            <option value="${producto.id}">
                ${escaparHTML(producto.nombre)}
                ${escaparHTML(variante)}
                (${escaparHTML(producto.unidad)})
            </option>
        `;

    }).join("");

    fila.innerHTML = `
        <div class="campo-producto">
            <label>Producto</label>

            <select class="productoSeleccionado" required>
                <option value="">Seleccionar producto</option>
                ${opciones}
            </select>
        </div>

        <div class="campo-cantidad">
            <label>Cantidad vendida</label>

            <input
                type="number"
                class="cantidadVendida"
                min="0.001"
                step="any"
                placeholder="Cantidad"
                required
            >
        </div>

        <div class="campo-precio">
            <label>Precio unitario</label>

            <input
                type="text"
                class="precioUnitario"
                value="$0.00"
                readonly
            >
        </div>

        <div class="campo-subtotal">
            <label>Subtotal</label>

            <input
                type="text"
                class="subtotalVenta"
                value="$0.00"
                readonly
            >
        </div>

        <button type="button" class="botonEliminarProducto">
            Eliminar
        </button>
    `;

    productosVenta.appendChild(fila);

    const selector = fila.querySelector(".productoSeleccionado");
    const cantidad = fila.querySelector(".cantidadVendida");
    const precio = fila.querySelector(".precioUnitario");
    const subtotal = fila.querySelector(".subtotalVenta");
    const eliminar = fila.querySelector(".botonEliminarProducto");

    selector.addEventListener("change", () => {

        const producto = catalogoProductos.find(
            p => String(p.id) === selector.value
        );

        if (!producto) {
            precio.value = "$0.00";
            subtotal.value = "$0.00";
            calcularTotalVenta();
            return;
        }

        precio.value = formatoMoneda(producto.precio_venta);

        calcularSubtotal(fila);
    });

    cantidad.addEventListener("input", () => {
        calcularSubtotal(fila);
    });

    eliminar.addEventListener("click", () => {
        fila.remove();
        calcularTotalVenta();
    });
}

// =============================================
// CALCULAR SUBTOTALES
// =============================================

function calcularSubtotal(fila) {

    const selector = fila.querySelector(".productoSeleccionado");
    const cantidad = Number(
        fila.querySelector(".cantidadVendida").value
    );

    const subtotalCampo = fila.querySelector(".subtotalVenta");

    const producto = catalogoProductos.find(
        p => String(p.id) === selector.value
    );

    if (!producto || !Number.isFinite(cantidad) || cantidad <= 0) {
        subtotalCampo.value = "$0.00";
        calcularTotalVenta();
        return;
    }

    const subtotal = cantidad * Number(producto.precio_venta);

    subtotalCampo.value = formatoMoneda(subtotal);

    calcularTotalVenta();
}

// =============================================
// CALCULAR TOTAL
// =============================================

function calcularTotalVenta() {

    let total = 0;

    document.querySelectorAll(".fila-producto-venta").forEach(fila => {

        const selector = fila.querySelector(".productoSeleccionado");
        const cantidad = Number(
            fila.querySelector(".cantidadVendida").value
        );

        const producto = catalogoProductos.find(
            p => String(p.id) === selector.value
        );

        if (producto && cantidad > 0) {
            total += cantidad * Number(producto.precio_venta);
        }

    });

    totalVenta.textContent = formatoMoneda(total);
}

// =============================================
// OBTENER PRODUCTOS DE LA VENTA
// =============================================

function obtenerProductosVenta() {

    const filas = document.querySelectorAll(".fila-producto-venta");

    const productos = [];

    filas.forEach(fila => {

        const productoId = fila.querySelector(
            ".productoSeleccionado"
        ).value;

        const cantidad = Number(
            fila.querySelector(".cantidadVendida").value
        );

        if (!productoId || !Number.isFinite(cantidad) || cantidad <= 0) {
            return;
        }

        productos.push({
            producto_id: Number(productoId),
            cantidad: cantidad
        });

    });

    return productos;
}

// =============================================
// REGISTRAR VENTA
// =============================================

async function registrarVenta(evento) {

    evento.preventDefault();

    if (!moduloAutorizado) {
        mostrarMensaje("Sesión no autorizada.", true);
        return;
    }

    const fecha = fechaVenta.value;
    const productos = obtenerProductosVenta();

    if (!fecha) {
        mostrarMensaje("Selecciona la fecha de la venta.", true);
        return;
    }

    if (productos.length === 0) {
        mostrarMensaje("Agrega al menos un producto.", true);
        return;
    }

    // Evitar repetir productos en líneas distintas
    const productosAgrupados = new Map();

    productos.forEach(item => {
        const id = item.producto_id;

        productosAgrupados.set(
            id,
            (productosAgrupados.get(id) || 0) + item.cantidad
        );
    });

    const productosFinales = Array.from(
        productosAgrupados,
        ([producto_id, cantidad]) => ({
            producto_id,
            cantidad
        })
    );

    // Validación preliminar de existencias
    for (const item of productosFinales) {

        const producto = catalogoProductos.find(
            p => Number(p.id) === item.producto_id
        );

        if (!producto) {
            mostrarMensaje("Producto no encontrado en el catálogo.", true);
            return;
        }

        const contenido = Number(producto.cantidad_por_presentacion);

        if (!contenido || contenido <= 0) {
            mostrarMensaje(
                "El producto " + producto.nombre +
                " no tiene una cantidad por presentación válida.",
                true
            );
            return;
        }

        const unidadesDisponibles =
            Number(producto.existencias) * contenido;

        if (item.cantidad > unidadesDisponibles) {
            mostrarMensaje(
                "Existencias insuficientes para " + producto.nombre +
                ". Disponibles: " + unidadesDisponibles,
                true
            );
            return;
        }
    }

    try {

        botonGuardarVenta.disabled = true;
        mostrarMensaje("Registrando venta...");

        const fechaISO = new Date(
            fecha + "T12:00:00"
        ).toISOString();

        const { data, error } = await clienteSupabase.rpc(
            "registrar_venta",
            {
                p_negocio_id: NEGOCIO_ID,
                p_fecha: fechaISO,
                p_productos: productosFinales
            }
        );

        if (error) throw error;

        mostrarMensaje(
            "¡VENTA REGISTRADA CORRECTAMENTE! Número: " + data
        );

        formularioVenta.reset();
        productosVenta.innerHTML = "";
        fechaVenta.value = fechaActual();

        calcularTotalVenta();

        await cargarCatalogo();
        await cargarHistorial();

    } catch (error) {

        console.error("Error registrando venta:", error);

        mostrarMensaje(
            "No se pudo registrar la venta: " + error.message,
            true
        );

    } finally {

        botonGuardarVenta.disabled = false;

    }
}

// =============================================
// CARGAR HISTORIAL DE VENTAS
// =============================================

async function cargarHistorial() {

    try {

        const { data: ventas, error: errorVentas } =
            await clienteSupabase
                .from("ventas")
                .select("id, fecha, Total")
                .eq("negocio_id", NEGOCIO_ID)
                .order("fecha", { ascending: false });

        if (errorVentas) throw errorVentas;

        const { data: detalles, error: errorDetalles } =
            await clienteSupabase
                .from("detalle_ventas")
                .select(`
                    id,
                    venta_id,
                    producto_id,
                    cantidad,
                    precio_unitario,
                    costo_unitario,
                    Subtotal
                `);

        if (errorDetalles) throw errorDetalles;

        historialVentas = (ventas || []).map(venta => {

            const productos = (detalles || []).filter(
                detalle => Number(detalle.venta_id) === Number(venta.id)
            );

            return {
                ...venta,
                productos
            };

        });

        mostrarHistorial();

    } catch (error) {

        console.error("Error cargando historial:", error);

        listaVentas.innerHTML = `
            <p>No se pudo cargar el historial: 
            ${escaparHTML(error.message)}</p>
        `;

    }
}

// =============================================
// MOSTRAR HISTORIAL
// =============================================

function mostrarHistorial() {

    const busqueda = (buscarVenta.value || "")
        .trim()
        .toLowerCase();

    const ventasFiltradas = historialVentas.filter(venta => {

        const numero = String(venta.id).toLowerCase();
        const fecha = String(venta.fecha || "").toLowerCase();

        return numero.includes(busqueda) ||
               fecha.includes(busqueda);

    });

    if (ventasFiltradas.length === 0) {

        listaVentas.innerHTML = `
            <p>No hay ventas registradas.</p>
        `;

        return;
    }

    listaVentas.innerHTML = ventasFiltradas.map(venta => {

        const fecha = new Date(venta.fecha).toLocaleString("es-SV");

        const productosHTML = venta.productos.map(detalle => {

            const producto = catalogoProductos.find(
                p => Number(p.id) === Number(detalle.producto_id)
            );

            const nombre = producto
                ? producto.nombre + (
                    producto.variante ? " - " + producto.variante : ""
                )
                : "Producto #" + detalle.producto_id;

            return `
                <div class="detalle-historial">
                    <span>${escaparHTML(nombre)}</span>
                    <span>
                        ${Number(detalle.cantidad)} ×
                        ${formatoMoneda(detalle.precio_unitario)}
                    </span>
                    <strong>
                        ${formatoMoneda(detalle.Subtotal)}
                    </strong>
                </div>
            `;

        }).join("");

        return `
            <article class="tarjeta-venta">

                <div class="encabezado-historial">
                    <h3>Venta #${venta.id}</h3>
                    <span>${escaparHTML(fecha)}</span>
                </div>

                <div class="productos-historial">
                    ${productosHTML}
                </div>

                <div class="total-historial">
                    <strong>Total:</strong>
                    <strong>${formatoMoneda(venta.Total)}</strong>
                </div>

            </article>
        `;

    }).join("");

}

// =============================================
// INICIAR MODULO
// =============================================

async function iniciarModuloVentas() {

    botonGuardarVenta.disabled = true;
    botonAgregarProducto.disabled = true;

    fechaVenta.value = fechaActual();

    const autorizado = await verificarSesion();

    if (!autorizado) return;

    moduloAutorizado = true;

    await cargarCatalogo();
    await cargarHistorial();

    botonAgregarProducto.disabled = false;
    botonGuardarVenta.disabled = false;

}

// =============================================
// EVENTOS
// =============================================

botonAgregarProducto.addEventListener(
    "click",
    agregarFilaProducto
);

formularioVenta.addEventListener(
    "submit",
    registrarVenta
);

buscarVenta.addEventListener(
    "input",
    mostrarHistorial
);

// =============================================
// EJECUTAR
// =============================================

iniciarModuloVentas();
