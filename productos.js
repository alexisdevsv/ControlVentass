
const SUPABASE_URL = "https://vidozorxwaugmuetsebt.supabase.co";
const SUPABASE_KEY = "sb_publishable_usheuUsH03VjL64amFXx1g_Wl4Dj_ZM";
const NEGOCIO_ID = 1;

const clienteSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const formProducto = document.getElementById("formProducto");
const mensajeProducto = document.getElementById("mensajeProducto");
const listaCatalogo = document.getElementById("listaCatalogo");
const buscarProducto = document.getElementById("buscarProducto");
const botonGuardar = document.getElementById("botonGuardarProducto");

let productosRegistrados = [];

function obtenerCampo(id) {
    const elemento = document.getElementById(id);

    if (!elemento) {
        throw new Error(
            "No se encontró el campo HTML: " + id +
            ". Verifica los identificadores de productos.html"
        );
    }

    return elemento;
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

function mostrarMensaje(texto, error = false) {
    mensajeProducto.textContent = texto;
    mensajeProducto.style.color = error ? "#b91c1c" : "#13795b";
}

function esperarRespuesta(peticion, tiempo = 20000) {
    return Promise.race([
        peticion,
        new Promise((_, rechazar) => {
            setTimeout(() => {
                rechazar(new Error(
                    "La solicitud tardó demasiado. " +
                    "Verifica Supabase antes de intentar nuevamente."
                ));
            }, tiempo);
        })
    ]);
}

async function verificarSesion() {
    const { data: { session }, error } =
        await clienteSupabase.auth.getSession();

    if (error || !session) {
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

    if (
        errorMiembro ||
        !miembro ||
        miembro.rol !== "administrador"
    ) {
        alert("No tienes autorización para acceder a este módulo.");
        window.location.href = "index.html";
        return false;
    }

    return true;
}

async function cargarProductos() {
    listaCatalogo.textContent = "Cargando productos...";

    try {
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
                    existencias,
                    existencia_minima
                `)
                .eq("negocio_id", NEGOCIO_ID)
                .eq("activo", true)
                .order("nombre", { ascending: true })
        );

        if (error) throw error;

        productosRegistrados = data || [];
        mostrarCatalogo(productosRegistrados);

    } catch (error) {
        console.error("Error al cargar catálogo:", error);

        listaCatalogo.textContent =
            "No se pudo cargar el catálogo: " + error.message;
    }
}

function mostrarCatalogo(productos) {
    if (productos.length === 0) {
        listaCatalogo.textContent = "No hay productos registrados.";
        return;
    }

    const tabla = document.createElement("table");

    tabla.innerHTML = `
        <thead>
            <tr>
                <th>Producto</th>
                <th>Variante</th>
                <th>Presentación</th>
                <th>Contenido</th>
                <th>Costo</th>
                <th>Precio unitario</th>
                <th>Existencias</th>
                <th>Mínimo</th>
            </tr>
        </thead>
        <tbody></tbody>
    `;

    const cuerpo = tabla.querySelector("tbody");

    productos.forEach(producto => {
        const fila = document.createElement("tr");

        fila.innerHTML = `
            <td>${escaparHTML(producto.nombre)}</td>
            <td>${escaparHTML(producto.variante || "—")}</td>
            <td>${escaparHTML(producto.unidad)}</td>
            <td>${escaparHTML(producto.cantidad_por_presentacion)}</td>
            <td>$${Number(producto.costo_compra).toFixed(2)}</td>
            <td>$${Number(producto.precio_venta).toFixed(2)}</td>
            <td>${escaparHTML(producto.existencias)}</td>
            <td>${escaparHTML(producto.existencia_minima)}</td>
        `;

        cuerpo.appendChild(fila);
    });

    listaCatalogo.replaceChildren(tabla);
}

buscarProducto.addEventListener("input", () => {
    const busqueda = buscarProducto.value.trim().toLowerCase();

    const filtrados = productosRegistrados.filter(producto =>
        [
            producto.nombre,
            producto.variante,
            producto.unidad
        ].some(valor =>
            String(valor || "").toLowerCase().includes(busqueda)
        )
    );

    mostrarCatalogo(filtrados);
});

formProducto.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    if (botonGuardar.disabled) return;

    botonGuardar.disabled = true;
    mostrarMensaje("Guardando producto...");

    try {
        const nombre = obtenerCampo("nombreProducto").value.trim();
        const variante = obtenerCampo("varianteProducto").value.trim();
        const unidad = obtenerCampo("unidadProducto").value.trim();

        const cantidadContenido = Number(
            obtenerCampo("cantidadContenido").value
        );

        const costo = Number(
            obtenerCampo("costoProducto").value
        );

        const precio = Number(
            obtenerCampo("precioProducto").value
        );

        const existencias = Number(
            obtenerCampo("existenciaProducto").value
        );

        const minimo = Number(
            obtenerCampo("minimoProducto").value
        );

        if (
            !nombre ||
            !unidad ||
            !Number.isFinite(cantidadContenido) ||
            cantidadContenido <= 0 ||
            !Number.isFinite(costo) ||
            costo < 0 ||
            !Number.isFinite(precio) ||
            precio < 0 ||
            !Number.isInteger(existencias) ||
            existencias < 0 ||
            !Number.isInteger(minimo) ||
            minimo < 0
        ) {
            mostrarMensaje("Verifica los datos ingresados.", true);
            return;
        }

        const datosProducto = {
            negocio_id: NEGOCIO_ID,
            nombre: nombre,
            variante: variante || null,
            unidad: unidad,
            cantidad_por_presentacion: cantidadContenido,
            costo_compra: costo,
            precio_venta: precio,
            existencias: existencias,
            existencia_minima: minimo
        };

        console.log("Datos del producto:", datosProducto);

        const { error } = await esperarRespuesta(
            clienteSupabase
                .from("productos")
                .insert(datosProducto)
        );

        if (error) throw error;

        mostrarMensaje("¡Producto registrado correctamente!");

        formProducto.reset();

        await cargarProductos();

    } catch (error) {
        console.error("Error al guardar producto:", error);

        mostrarMensaje(
            error.message || "No se pudo guardar el producto.",
            true
        );

    } finally {
        botonGuardar.disabled = false;
    }
});

async function iniciarModuloProductos() {
    try {
        const autorizado = await verificarSesion();

        if (!autorizado) return;

        await cargarProductos();

    } catch (error) {
        console.error("Error al iniciar módulo:", error);

        mostrarMensaje(
            "Error al iniciar el módulo de productos: " + error.message,
            true
        );
    }
}

iniciarModuloProductos();
