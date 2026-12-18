(() => {
  const config = window.AGOSTINHO_CONFIG || {};
  const authScreen = document.getElementById("authScreen");
  const appShell = document.getElementById("appShell");
  const loginForm = document.getElementById("loginForm");
  const loginButton = document.getElementById("loginButton");
  const loginMessage = document.getElementById("loginMessage");
  const logoutButton = document.getElementById("logoutButton");
  const setupForm = document.getElementById("setupForm");
  const setupButton = document.getElementById("setupButton");
  const setupMessage = document.getElementById("setupMessage");
  document.getElementById("showSetupButton").addEventListener("click", () => {
    loginForm.hidden = true;
    document.getElementById("showSetupButton").hidden = true;
    setupForm.hidden = false;
    message(setupMessage, "");
  });
  document.getElementById("backToLoginButton").addEventListener("click", () => {
    setupForm.hidden = true;
    loginForm.hidden = false;
    document.getElementById("showSetupButton").hidden = false;
  });
  setupForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!client) return message(setupMessage, "Conexão indisponível. Atualize a página.", "error");
    const fullName = document.getElementById("setupFullName").value.trim();
    const username = document.getElementById("setupUsername").value.trim().toLowerCase();
    const password = document.getElementById("setupPassword").value;
    const confirmation = document.getElementById("setupPasswordConfirm").value;
    const setupCode = document.getElementById("setupCode").value.trim();
    if (password !== confirmation) return message(setupMessage, "As senhas não coincidem.", "error");
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) return message(setupMessage, "Use de 3 a 40 caracteres no usuário (letras, números, ponto, hífen ou sublinhado).", "error");
    if (password.length < 10) return message(setupMessage, "A senha precisa ter pelo menos 10 caracteres.", "error");
    setupButton.disabled = true;
    setupButton.textContent = "Criando conta...";
    message(setupMessage, "Configurando seu acesso de administrador...");
    try {
      const response = await fetch(config.supabaseUrl + "/functions/v1/bootstrap-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": config.supabasePublishableKey },
        body: JSON.stringify({ username, password, fullName, setupCode })
      });
      const result = await response.json();
      if (!response.ok) {
        message(setupMessage, result.error || "Não foi possível criar a conta.", "error");
        return;
      }
      const { data, error } = await client.auth.signInWithPassword({ email: username + "@agostinho.local", password });
      if (error || !data.user) {
        message(setupMessage, "Conta criada. Volte ao login e entre com seu usuário e senha.", "success");
        setupForm.hidden = true;
        loginForm.hidden = false;
        document.getElementById("showSetupButton").hidden = true;
        document.getElementById("loginUsername").value = username;
        return;
      }
      const allowed = await verifyMembership(data.user);
      if (allowed) {
        setupForm.reset();
        message(setupMessage, "Conta criada e acesso liberado.", "success");
      }
    } catch (_) {
      message(setupMessage, "Falha de conexão ao criar a conta. Tente novamente.", "error");
    } finally {
      setupButton.disabled = false;
      setupButton.innerHTML = 'Criar conta e entrar <span>→</span>';
    }
  });
  const supabaseLib = window.supabase;
  const client = config.supabaseUrl && config.supabasePublishableKey && supabaseLib
    ? supabaseLib.createClient(config.supabaseUrl, config.supabasePublishableKey)
    : null;

  const pages = [...document.querySelectorAll(".page")];
  const navLinks = [...document.querySelectorAll(".nav-link[data-page]")];
  const sidebar = document.getElementById("sidebar");
  const mobileMenu = document.getElementById("mobileMenu");
  const breadcrumb = document.getElementById("breadcrumbCurrent");
  const titles = { inicio:"Visão geral", clientes:"Clientes", orcamentos:"Orçamentos", calculadora:"Calculadora", carga:"Cubagem e carga", configuracoes:"Configurações" };
  let currentUser = null;
  let clients = [];

  function message(element, text, kind = "") {
    if (!element) return;
    element.textContent = text;
    element.className = "form-message" + (kind ? " " + kind : "");
  }
  function showPage(name) {
    const target = document.getElementById("page-" + name);
    if (!target) return;
    pages.forEach(page => page.classList.toggle("active", page === target));
    navLinks.forEach(link => link.classList.toggle("active", link.dataset.page === name));
    breadcrumb.textContent = titles[name] || "Visão geral";
    sidebar.classList.remove("open");
    mobileMenu.setAttribute("aria-expanded", "false");
    if (name === "clientes") loadClients();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  navLinks.forEach(link => link.addEventListener("click", () => showPage(link.dataset.page)));
  document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.go)));
  mobileMenu.addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("open");
    mobileMenu.setAttribute("aria-expanded", String(isOpen));
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      sidebar.classList.remove("open");
      mobileMenu.setAttribute("aria-expanded", "false");
    }
  });

  function setSignedIn(user) {
    currentUser = user;
    authScreen.hidden = !!user;
    appShell.hidden = !user;
    // O nome e o perfil são definidos por verifyMembership usando company_members.
    // Não sobrescrever aqui o nome completo nem a função já carregados do banco.
  }

  async function verifyMembership(user) {
    const { data, error } = await client.from("company_members")
      .select("user_id, full_name, role, is_active")
      .eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!data || !data.is_active) {
      await client.auth.signOut();
      setSignedIn(null);
      message(loginMessage, "Sua conta ainda não foi autorizada pela administração da empresa.", "error");
      return false;
    }
    const display = data.full_name || (user.email || "Usuário").split("@")[0];
    document.getElementById("userDisplay").textContent = display;
    document.getElementById("userRole").textContent = data.role === "owner" ? "Administrador" : data.role === "admin" ? "Gestor" : "Operador";
    document.getElementById("topAvatar").textContent = display.trim().slice(0, 2).toUpperCase();
    setSignedIn(user);
    return true;
  }

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!client) return message(loginMessage, "Não foi possível iniciar a conexão. Confira a configuração.", "error");
    loginButton.disabled = true;
    loginButton.textContent = "Entrando...";
    message(loginMessage, "Verificando acesso...");
    const username = document.getElementById("loginUsername").value.trim().toLowerCase();
    const password = document.getElementById("loginPassword").value;
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      message(loginMessage, "Use um usuário de 3 a 40 caracteres: letras, números, ponto, hífen ou sublinhado.", "error");
      loginButton.disabled = false;
      loginButton.innerHTML = 'Entrar no sistema <span>→</span>';
      return;
    }
    try {
      // Convenção atual: o usuário "nome" corresponde ao e-mail interno "nome@agostinho.local".
      const email = username + "@agostinho.local";
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        message(loginMessage, "Não foi possível entrar. Confira usuário e senha.", "error");
        return;
      }
      const allowed = await verifyMembership(data.user);
      if (allowed) message(loginMessage, "");
    } catch (_) {
      await client.auth.signOut();
      setSignedIn(null);
      message(loginMessage, "Falha ao validar o acesso. Confira sua conexão e tente novamente.", "error");
    } finally {
      loginButton.disabled = false;
      loginButton.innerHTML = 'Entrar no sistema <span>→</span>';
    }
  });

  logoutButton.addEventListener("click", async () => {
    await client.auth.signOut();
    clients = [];
    setSignedIn(null);
    message(loginMessage, "Você saiu do sistema.");
  });

  const clientFormCard = document.getElementById("clientFormCard");
  const clientForm = document.getElementById("clientForm");
  const clientsBody = document.getElementById("clientsTableBody");
  const clientsMessage = document.getElementById("clientsMessage");
  const clientFormMessage = document.getElementById("clientFormMessage");
  const clientSearch = document.getElementById("clientSearch");

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  }
  function renderClients() {
    const term = clientSearch.value.trim().toLocaleLowerCase("pt-BR");
    const filtered = clients.filter(item => [item.name,item.phone,item.document_number,item.email].some(value => String(value || "").toLocaleLowerCase("pt-BR").includes(term)));
    document.getElementById("clientCount").textContent = clients.length + (clients.length === 1 ? " cliente cadastrado" : " clientes cadastrados");
    if (!filtered.length) {
      clientsBody.innerHTML = '<tr><td colspan="5" class="empty-cell">' + (clients.length ? "Nenhum cliente corresponde à busca." : "Nenhum cliente cadastrado ainda.") + '</td></tr>';
      return;
    }
    clientsBody.innerHTML = filtered.map(item => '<tr><td><strong>' + escapeHtml(item.name) + '</strong></td><td>' + escapeHtml(item.phone || "—") + '</td><td>' + escapeHtml(item.document_number || "—") + '</td><td>' + escapeHtml(item.email || "—") + '</td><td class="row-actions"><button type="button" class="table-action" data-edit="' + item.id + '">Editar</button><button type="button" class="table-action danger" data-delete="' + item.id + '">Excluir</button></td></tr>').join("");
  }
  async function loadClients() {
    if (!client || !currentUser) return;
    message(clientsMessage, "Atualizando cadastro...");
    const { data, error } = await client.from("clients").select("id,name,document_number,phone,email,notes,created_at").order("name");
    if (error) {
      clientsBody.innerHTML = '<tr><td colspan="5" class="empty-cell">Não foi possível carregar os clientes.</td></tr>';
      message(clientsMessage, "Erro ao consultar o cadastro. Confira a autorização da conta.", "error");
      return;
    }
    clients = data || [];
    message(clientsMessage, "");
    renderClients();
  }
  function openClientForm(item = null) {
    clientForm.reset();
    document.getElementById("clientId").value = item?.id || "";
    document.getElementById("clientName").value = item?.name || "";
    document.getElementById("clientDocument").value = item?.document_number || "";
    document.getElementById("clientPhone").value = item?.phone || "";
    document.getElementById("clientEmail").value = item?.email || "";
    document.getElementById("clientNotes").value = item?.notes || "";
    document.getElementById("clientFormTitle").textContent = item ? "Editar cliente" : "Novo cliente";
    document.getElementById("saveClientButton").textContent = item ? "Salvar alterações" : "Salvar cliente";
    message(clientFormMessage, "");
    clientFormCard.hidden = false;
    clientFormCard.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  document.getElementById("newClientButton").addEventListener("click", () => openClientForm());
  document.getElementById("cancelClientButton").addEventListener("click", () => { clientFormCard.hidden = true; });
  clientSearch.addEventListener("input", renderClients);
  clientsBody.addEventListener("click", async event => {
    const editId = event.target.dataset.edit;
    const deleteId = event.target.dataset.delete;
    if (editId) {
      const item = clients.find(row => row.id === editId);
      if (item) openClientForm(item);
    }
    if (deleteId) {
      const item = clients.find(row => row.id === deleteId);
      if (!item || !window.confirm('Excluir o cadastro de "' + item.name + '"?')) return;
      const { error } = await client.from("clients").delete().eq("id", deleteId);
      if (error) return message(clientsMessage, "Não foi possível excluir. Verifique se há orçamentos vinculados.", "error");
      message(clientsMessage, "Cliente excluído.", "success");
      await loadClients();
    }
  });
  clientForm.addEventListener("submit", async event => {
    event.preventDefault();
    const saveButton = document.getElementById("saveClientButton");
    saveButton.disabled = true;
    const id = document.getElementById("clientId").value;
    const payload = {
      name: document.getElementById("clientName").value.trim(),
      document_number: document.getElementById("clientDocument").value.trim() || null,
      phone: document.getElementById("clientPhone").value.trim() || null,
      email: document.getElementById("clientEmail").value.trim() || null,
      notes: document.getElementById("clientNotes").value.trim() || null,
      updated_at: new Date().toISOString()
    };
    const request = id
      ? client.from("clients").update(payload).eq("id", id)
      : client.from("clients").insert(payload);
    const { error } = await request;
    saveButton.disabled = false;
    if (error) return message(clientFormMessage, "Não foi possível salvar o cliente. Tente novamente.", "error");
    clientFormCard.hidden = true;
    message(clientsMessage, id ? "Cadastro atualizado." : "Cliente cadastrado.", "success");
    await loadClients();
  });

  const now = new Date();
  document.getElementById("todayLabel").textContent = new Intl.DateTimeFormat("pt-BR", { weekday:"long", day:"2-digit", month:"long" }).format(now);
  document.getElementById("yearLabel").textContent = now.getFullYear();

  if (!client) {
    message(loginMessage, "A conexão com o Supabase não foi carregada. Atualize a página.", "error");
    return;
  }
  client.auth.getSession().then(async ({ data, error }) => {
    if (error || !data.session?.user) return setSignedIn(null);
    try { await verifyMembership(data.session.user); }
    catch (_) { await client.auth.signOut(); setSignedIn(null); }
  });
  client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") setSignedIn(null);
  });
})();