
// =====================================
// CONFIGURACIÓN DE SUPABASE
// =====================================

const SUPABASE_URL = "https://vidozorxwaugmuetsebt.supabase.co";

const SUPABASE_KEY = "sb_publishable_usheuUsH03VjL64amFXx1g_Wl4Dj_ZM";

const NEGOCIO_ID = 1;

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// =====================================
// ELEMENTOS DEL HTML
// =====================================

const panelLogin = document.getElementById("panelLogin");
const panelPrincipal = document.getElementById("panelPrincipal");

const formLogin = document.getElementById("formLogin");
const emailLogin = document.getElementById("emailLogin");
const passwordLogin = document.getElementById("passwordLogin");

const botonLogin = document.getElementById("botonLogin");
const usuarioSesion = document.getElementById("usuarioSesion");
const cerrarSesion = document.getElementById("cerrarSesion");

const mensaje = document.getElementById("mensaje");

// =====================================
// MENSAJES
// =====================================

function mostrarMensaje(texto) {
    mensaje.textContent = texto;
}

// =====================================
// MOSTRAR U OCULTAR PANTALLAS
// =====================================

function mostrarLogin() {
    panelLogin.hidden = false;
    panelPrincipal.hidden = true;
}

function mostrarPrincipal(usuario) {
    panelLogin.hidden = true;
    panelPrincipal.hidden = false;

    usuarioSesion.textContent = usuario.email;
}

// =====================================
// VERIFICAR ACCESO DEL ADMINISTRADOR
// =====================================

async function verificarAcceso(session) {

    if (!session) {
        mostrarLogin();
        return false;
    }

    const { data, error } = await supabaseClient
        .from("miembros")
        .select("rol")
        .eq("negocio_id", NEGOCIO_ID)
        .eq("user_id", session.user.id)
        .maybeSingle();

    if (error || !data || data.rol !== "administrador") {

        await supabaseClient.auth.signOut();

        mostrarLogin();

        mostrarMensaje("No tienes autorización para acceder a este negocio.");

        return false;
    }

    mostrarPrincipal(session.user);

    mostrarMensaje("");

    return true;
}

// =====================================
// INICIAR SESIÓN
// =====================================

formLogin.addEventListener("submit", async function(event) {

    event.preventDefault();

    botonLogin.disabled = true;
    botonLogin.textContent = "Verificando...";

    mostrarMensaje("");

    const email = emailLogin.value.trim();
    const password = passwordLogin.value;

    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {

        mostrarMensaje("Correo o contraseña incorrectos.");

        botonLogin.disabled = false;
        botonLogin.textContent = "Iniciar sesión";

        return;
    }

    const accesoPermitido = await verificarAcceso(data.session);

    if (!accesoPermitido) {
        emailLogin.value = "";
        passwordLogin.value = "";
    }

    botonLogin.disabled = false;
    botonLogin.textContent = "Iniciar sesión";
});

// =====================================
// CERRAR SESIÓN
// =====================================

cerrarSesion.addEventListener("click", async function() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        mostrarMensaje("No se pudo cerrar la sesión.");
        return;
    }

    mostrarLogin();

    emailLogin.value = "";
    passwordLogin.value = "";

    mostrarMensaje("Sesión cerrada correctamente.");
});

// =====================================
// COMPROBAR SI YA EXISTE UNA SESIÓN
// =====================================

async function iniciarSistema() {

    mostrarLogin();

    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        mostrarMensaje("No se pudo comprobar la sesión.");
        return;
    }

    if (data.session) {
        await verificarAcceso(data.session);
    }
}

iniciarSistema();
